/**
 * A Payment save that settles after the seller has left Record payment (GH-1981), and the row a
 * save from the Customer's card records: the app's real route table under StrictMode, with
 * `fetch` faked and the POST held until the test answers it. Every case starts with Customers
 * behind the card, so a second back navigation would change the location.
 */

import { type Mutation, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { RouterProvider, type RouterProviderProps, createBrowserRouter, createMemoryRouter } from 'react-router'
import { afterEach, describe, expect, test, vi } from 'vitest'
import panelFixture from '../../api/fixtures/panel.json'
import type { Account } from '../../api/payments'
import { choosePaymentMethod } from '../../components/selectorTestKit'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { takeJustRecorded } from '../../justRecorded'
import { consumePaymentReturn, peekPaymentReturn } from '../../paymentReturn'
import { router as appRouter } from '../../router'
import { CUSTOMER, CUSTOMER_PAYMENT, CUSTOMERS, HOME, pathTo } from '../../routes'
import { withPaymentMethods } from '../../test-payment-methods'
import { renderWithViewport } from '../../test-viewport'
import { debtorsOf } from '../../test/debtors'
import { DEBTORS_PATH, withoutDebtorsQuery } from '../../test/debtorsRead'
import { aProduct } from '../../test/products'

const ME = { email: 'a@b.com', business_name: 'Business', today: '2026-10-03', money: { symbol: '$', decimals: 0 } }
const OWING = { id: 1, name: 'Ana Pérez', phone: '+5491122334455', phone_display: '+54 9 11 2233-4455', vip: false, balance: 11000, owing_since: '2026-09-14', standing: 'owes' }
const ACCOUNT = {
  balance: 11000,
  owing_since: '2026-09-14',
  standing: 'owes',
  age_days: 10,
  still_owing: [],
  rows: [{ kind: 'sale', date: '2026-09-14', running_balance: 11000, standing: 'owes', number: 1, sale: { id: 10, total: 11000, how_paid: 'owing', payment_method: null } }],
} satisfies Account
const DEBTORS = debtorsOf({
  total_owed: 11000,
  sales_owing_count: 1,
  debtors: [{ customer: { id: 1, name: 'Ana Pérez', phone: null }, balance: 11000, owing_since: '2026-09-14', standing: 'owes', age_days: 10, bucket: 'days_8_30', customer_type_id: null, still_owing: null }],
})
const RECORDED = {
  payment: { id: 5, paid_on: '2026-10-03', amount: 5000, payment_method: { id: 1, name: 'Cash', icon: 'banknote' } },
  applied_to: [{ sale_id: 10, sale_date: '2026-09-14', amount: 5000 }],
  after: { balance: 6000, owing_since: '2026-09-14', standing: 'owes' },
}
const CARD = pathTo(CUSTOMER, { id: 1 })
const PAYMENT = pathTo(CUSTOMER_PAYMENT, { id: 1 })
const ACCOUNT_READ = 'GET /customers/1/account'

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** The POST's answer, held until the test gives it; `reads` lists every other request made. */
function fakeApi() {
  const reads: string[] = []
  let answer: (response: Response) => void = () => undefined
  const post = new Promise<Response>((resolve) => {
    answer = resolve
  })
  const table: Record<string, () => Response> = {
    'GET /auth/me': () => json(200, ME),
    'GET /pricing-settings': () => json(200, { is_bulk_pricing: true, is_vip_customers: true }),
    'GET /customers': () => json(200, [OWING]),
    'GET /customers/1': () => json(200, OWING),
    [ACCOUNT_READ]: () => json(200, ACCOUNT),
    [`GET ${DEBTORS_PATH}`]: () => json(200, DEBTORS),
    'GET /panel': () => json(200, panelFixture),
    'POST /customers/1/payments/preview': () => json(200, RECORDED),
    'GET /first-run': () => json(200, { kind: 'none', checklist: [], import_notice: false, nothing_qualifies: false }),
    'GET /varieties': () => json(200, [{ ...aProduct(), current_price: { id: 1 } }]),
    'GET /pinned-catalog/status': () => json(200, { status: null }),
    'GET /onboarding-progress': () => json(200, { offered: false }),
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(withPaymentMethods((url: string, init?: RequestInit) => {
      const request = `${init?.method ?? 'GET'} ${withoutDebtorsQuery(url)}`
      if (request === 'POST /customers/1/payments') return post
      reads.push(request)
      const known = table[request]
      return Promise.resolve(known === undefined ? json(404, {}) : known())
    })),
  )
  return { reads, answer: (status: number, body: unknown) => answer(json(status, body)) }
}

function renderRouter(router: RouterProviderProps['router']): QueryClient {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const { unmount } = renderWithViewport('phone', () =>
    render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <SheetRouterProvider router={router}>
            <RouterProvider router={router} />
          </SheetRouterProvider>
        </QueryClientProvider>
      </StrictMode>,
    ),
  )
  return { queryClient, unmount }
}

function renderFrom(...entries: string[]) {
  const router = createMemoryRouter(appRouter.routes, { initialEntries: entries })
  return { router, ...renderRouter(router) }
}

async function openFromCard(router: RouterProviderProps['router']): Promise<void> {
  await act(() => router.navigate(CARD))
  await userEvent.click(await screen.findByRole('link', { name: 'Record payment' }))
  await screen.findByRole('button', { name: 'Save' })
}

/** Taps Save and returns the mutation while it is still pending, so its collection cannot hide it. */
async function save(queryClient: QueryClient): Promise<Mutation> {
  await choosePaymentMethod(userEvent, 'Cash')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(queryClient.getMutationCache().getAll()).toHaveLength(1))
  const mutation = queryClient.getMutationCache().getAll()[0] as Mutation
  expect(mutation.state.status).toBe('pending')
  return mutation
}

/** The save has settled and whatever awaited it has run. */
async function consumed(mutation: Mutation): Promise<void> {
  await waitFor(() => expect(['success', 'error']).toContain(mutation.state.status))
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
}

afterEach(() => {
  consumePaymentReturn()
  takeJustRecorded()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('a save that settles after the discard', () => {
  async function discardWithSaveInFlight() {
    const api = fakeApi()
    const { router, queryClient } = renderFrom(CUSTOMERS)
    await openFromCard(router)
    const mutation = await save(queryClient)
    await act(() => router.navigate(-1))
    await userEvent.click(await screen.findByRole('button', { name: 'Yes, discard it' }))
    await waitFor(() => expect(router.state.location.pathname).toBe(CARD))
    await screen.findByRole('link', { name: 'Record payment' })
    return { api, router, mutation }
  }

  test('once the host is gone it does not navigate and leaves no hand-off, and the account is read again', async () => {
    const { api, router, mutation } = await discardWithSaveInFlight()
    const readsBefore = api.reads.filter((read) => read === ACCOUNT_READ).length

    api.answer(201, RECORDED)
    await consumed(mutation)

    expect(mutation.state.status).toBe('success')
    expect(router.state.location.pathname).toBe(CARD)
    expect(peekPaymentReturn()).toBeNull()
    expect(takeJustRecorded()).toBeNull()
    expect(screen.getByRole('link', { name: 'Record payment' })).not.toHaveFocus()
    await waitFor(() => expect(api.reads.filter((read) => read === ACCOUNT_READ).length).toBeGreaterThan(readsBefore))
  })

  test('a refusal that says the Customer is gone does not navigate', async () => {
    const { api, router, mutation } = await discardWithSaveInFlight()

    api.answer(404, { code: 'payment.customer_not_found' })
    await consumed(mutation)

    expect(mutation.state.status).toBe('error')
    expect(router.state.location.pathname).toBe(CARD)
  })

  test('while the discard is still proceeding it does not go back a second time', async () => {
    const api = fakeApi()
    window.history.replaceState(null, '', CUSTOMERS)
    const router = createBrowserRouter(appRouter.routes)
    const go = window.history.go.bind(window.history)
    try {
      const { queryClient } = renderRouter(router)
      await openFromCard(router)
      const mutation = await save(queryClient)
      await act(() => router.navigate(-1))
      // The blocker's own revert pop has run once the address is the payment's again.
      await screen.findByRole('button', { name: 'Yes, discard it' })
      await waitFor(() => expect(window.location.pathname).toBe(PAYMENT))
      const held: (number | undefined)[] = []
      vi.spyOn(window.history, 'go').mockImplementation((delta) => {
        held.push(delta)
      })

      await userEvent.click(screen.getByRole('button', { name: 'Yes, discard it' }))
      await waitFor(() => expect(held).toEqual([-1]))
      expect([...router.state.blockers.values()].map((blocker) => blocker.state)).toContain('proceeding')
      api.answer(201, RECORDED)
      await consumed(mutation)

      expect(held).toEqual([-1])
      expect(peekPaymentReturn()).toBeNull()
      expect(takeJustRecorded()).toBeNull()

      await act(async () => go(-1))
      await waitFor(() => expect(router.state.location.pathname).toBe(CARD))
    } finally {
      router.dispose()
      window.history.replaceState(null, '', HOME)
    }
  })
})

// No discard click here: only the unmount says the seller has left.
describe('a save that settles after the host is unmounted with no discard', () => {
  async function unmountWithSaveInFlight() {
    const api = fakeApi()
    const { router, queryClient, unmount } = renderFrom(CUSTOMERS)
    await openFromCard(router)
    const mutation = await save(queryClient)
    unmount()
    return { api, router, mutation }
  }

  test('a success does not navigate and writes neither the hand-off nor the entry', async () => {
    const { api, router, mutation } = await unmountWithSaveInFlight()

    api.answer(201, RECORDED)
    await consumed(mutation)

    expect(mutation.state.status).toBe('success')
    expect(router.state.location.pathname).toBe(PAYMENT)
    expect(peekPaymentReturn()).toBeNull()
    expect(takeJustRecorded()).toBeNull()
  })

  test('a refusal that says the Customer is gone does not navigate', async () => {
    const { api, router, mutation } = await unmountWithSaveInFlight()

    api.answer(404, { code: 'payment.customer_not_found' })
    await consumed(mutation)

    expect(mutation.state.status).toBe('error')
    expect(router.state.location.pathname).toBe(PAYMENT)
  })
})

test('a save that succeeds while the discard question is still showing leaves as today', async () => {
  const api = fakeApi()
  const { router, queryClient } = renderFrom(CUSTOMERS)
  await openFromCard(router)
  const mutation = await save(queryClient)
  await act(() => router.navigate(-1))
  await screen.findByRole('button', { name: 'Yes, discard it' })

  api.answer(201, RECORDED)
  await consumed(mutation)

  await waitFor(() => expect(router.state.location.pathname).toBe(CARD))
  expect(screen.queryByRole('button', { name: 'Yes, discard it' })).toBeNull()
  expect(takeJustRecorded()).toEqual({ customerId: 1, kind: 'payment', id: 5 })
})

describe('the just-recorded entry', () => {
  test('a save opened from the card records the new Payment', async () => {
    const api = fakeApi()
    const { router, queryClient } = renderFrom(CUSTOMERS)
    await openFromCard(router)
    const mutation = await save(queryClient)

    api.answer(201, RECORDED)
    await consumed(mutation)

    await waitFor(() => expect(router.state.location.pathname).toBe(CARD))
    expect(takeJustRecorded()).toEqual({ customerId: 1, kind: 'payment', id: 5 })
  })

  test.each([
    ['Customers', CUSTOMERS],
    ['Home', HOME],
  ])('a save opened from %s records nothing', async (_name, origin) => {
    const api = fakeApi()
    const { router, queryClient } = renderFrom(origin)
    await userEvent.click((await screen.findAllByRole('link', { name: 'Collect from Ana Pérez' }))[0]!)
    await screen.findByRole('button', { name: 'Save' })
    const mutation = await save(queryClient)

    api.answer(201, RECORDED)
    await consumed(mutation)

    await waitFor(() => expect(router.state.location.pathname).toBe(origin))
    expect(takeJustRecorded()).toBeNull()
  })

  test('a save from a direct link records nothing', async () => {
    const api = fakeApi()
    const { router, queryClient } = renderFrom(CUSTOMERS, PAYMENT)
    await screen.findByRole('button', { name: 'Save' })
    const mutation = await save(queryClient)

    api.answer(201, RECORDED)
    await consumed(mutation)

    await waitFor(() => expect(router.state.location.pathname).toBe(CUSTOMERS))
    expect(takeJustRecorded()).toBeNull()
  })

  test('a refused save records nothing and keeps the form', async () => {
    const api = fakeApi()
    const { router, queryClient } = renderFrom(CUSTOMERS)
    await openFromCard(router)
    const mutation = await save(queryClient)

    api.answer(422, { code: 'payment.above_balance' })
    await consumed(mutation)

    expect(router.state.location.pathname).toBe(PAYMENT)
    expect(takeJustRecorded()).toBeNull()
  })

  test('Close records nothing', async () => {
    fakeApi()
    const { router } = renderFrom(CUSTOMERS)
    await openFromCard(router)

    await userEvent.click(screen.getByRole('button', { name: 'Close' }))

    await waitFor(() => expect(router.state.location.pathname).toBe(CARD))
    expect(takeJustRecorded()).toBeNull()
  })
})
