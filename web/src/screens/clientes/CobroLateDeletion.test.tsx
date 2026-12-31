/**
 * Record payment open while the answer of a Void sent from the Customer's Account arrives late
 * (GH-2281): the app's real route table under StrictMode, with `fetch` faked and the DELETE held
 * until the test answers it. The Customer owes on the voided Sale, so the answer lowers the Balance.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, test, vi } from 'vitest'
import SALE from '../../api/fixtures/sale-detail.json'
import { choosePaymentMethod } from '../../components/selectorTestKit'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { consumePaymentReturn } from '../../paymentReturn'
import { router as appRouter } from '../../router'
import { CUSTOMER, pathTo, SALE as SALE_ROUTE } from '../../routes'
import { FROM_ACCOUNT } from '../../sales/accountEntry'
import { withPaymentMethods } from '../../test-payment-methods'
import { renderWithViewport } from '../../test-viewport'

vi.mock('../../shell/ScrollSync', () => ({ default: () => null }))

const ME = { email: 'a@b.com', business_name: 'Business', today: '2026-10-03', money: { symbol: '$', decimals: 0 } }
const CARD = pathTo(CUSTOMER, { id: 1 })
const SALE_10 = pathTo(SALE_ROUTE, { id: 10 })
const OVER = 'The amount is more than they owe you.'
const BLOCK = 'Taken from the oldest debt'

/** What the Customer owes: an older Sale, if any, and Sale 10, the one the test voids. */
interface Debts {
  older: number
  voided: number
}

const ENDINGS = {
  deleted: { status: 200, body: { returned: [] } },
  gone: { status: 404, body: { code: 'sale.not_found' } },
}
type Ending = keyof typeof ENDINGS

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** A server that drops Sale 10's debt when the held DELETE is answered. */
function fakeApi({ older, voided }: Debts) {
  let owed = voided
  let answer: (response: Response) => void = () => undefined
  const deletion = new Promise<Response>((resolve) => {
    answer = resolve
  })
  const balance = () => older + owed
  const customer = () => ({
    id: 1,
    name: 'Ana Pérez',
    phone: null,
    phone_display: null,
    vip: false,
    balance: balance(),
    owing_since: balance() > 0 ? '2026-09-01' : null,
    standing: balance() > 0 ? 'owes' : 'settled',
  })
  const account = () => ({
    balance: balance(),
    owing_since: customer().owing_since,
    standing: customer().standing,
    age_days: 10,
    still_owing: [],
    rows: [],
  })
  const preview = (amount: number) => {
    if (amount > balance()) return json(422, { code: 'payment.above_balance' })
    const splits = [
      { sale_id: 9, sale_date: '2026-09-01', amount: Math.min(amount, older) },
      { sale_id: 10, sale_date: '2026-09-14', amount: Math.min(amount - older, owed) },
    ].filter((split) => split.amount > 0)
    return json(200, { applied_to: splits, after: { balance: balance() - amount, owing_since: null, standing: balance() > amount ? 'owes' : 'settled' } })
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(withPaymentMethods(async (url: string, init?: RequestInit) => {
      const request = `${init?.method ?? 'GET'} ${url}`
      if (request === 'DELETE /sales/10') return deletion
      if (request === 'GET /auth/me') return json(200, ME)
      if (request === 'GET /sales/10') return json(200, SALE)
      if (request === 'GET /customers/1') return json(200, customer())
      if (request === 'GET /customers/1/account') return json(200, account())
      if (request === 'POST /customers/1/payments/preview') return preview(JSON.parse(String(init?.body)).amount)
      if (request === 'POST /customers/1/payments') return json(422, { code: 'payment.above_balance' })
      return json(404, {})
    })),
  )
  return {
    /** Answers the held DELETE and lets everything that follows from it run. */
    async answer(ending: Ending): Promise<void> {
      owed = 0
      await act(async () => {
        answer(json(ENDINGS[ending].status, ENDINGS[ending].body))
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
    },
  }
}

/** Voids Sale 10 from the Customer's card, leaves before the answer and opens Record payment. */
async function openPaymentWithVoidInFlight(debts: Debts) {
  const api = fakeApi(debts)
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(appRouter.routes, { initialEntries: [CARD] })
  renderWithViewport('phone', () =>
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
  await screen.findByRole('link', { name: 'Record payment' })
  await act(() => router.navigate(SALE_10, { state: { ...FROM_ACCOUNT, from: CARD } }))
  await userEvent.click(await screen.findByRole('button', { name: 'Void' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Yes, void' }))
  await act(() => router.navigate(-1))
  await userEvent.click(await screen.findByRole('link', { name: 'Record payment' }))
  await screen.findByText(BLOCK)
  return { api, router }
}

const amountField = () => screen.getByLabelText('Amount')

afterEach(() => {
  consumePaymentReturn()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('a late answer that lowers the Balance under the amount in the form', () => {
  test.each<Ending>(['deleted', 'gone'])('"%s": the voided Sale leaves the preview, the over-balance line shows once and "All:" sets the new Balance', async (ending) => {
    const { api } = await openPaymentWithVoidInFlight({ older: 4000, voided: 11000 })
    expect(amountField()).toHaveValue('$ 15.000')
    expect(screen.getByText(/to the sale of 14\/09/)).toBeInTheDocument()

    await api.answer(ending)

    expect(await screen.findByText(OVER)).toBeInTheDocument()
    expect(screen.queryByText(BLOCK)).not.toBeInTheDocument()
    expect(screen.queryByText(/to the sale of/)).not.toBeInTheDocument()

    await userEvent.click(await screen.findByRole('button', { name: 'All: $ 4.000' }))
    expect(amountField()).toHaveValue('$ 4.000')
    expect(await screen.findByText(/to the sale of 01\/09/)).toBeInTheDocument()
    expect(screen.queryByText(/to the sale of 14\/09/)).not.toBeInTheDocument()
    expect(screen.queryByText(OVER)).not.toBeInTheDocument()

    await userEvent.clear(amountField())
    await userEvent.type(amountField(), '15000')
    expect(await screen.findByText(OVER)).toBeInTheDocument()
    await choosePaymentMethod(userEvent, 'Cash')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(fetch).toHaveBeenCalledWith('/customers/1/payments', expect.objectContaining({ method: 'POST' })))
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
    expect(screen.getAllByText(OVER)).toHaveLength(1)
  })

  test('a Customer left owing nothing is offered no "All:"', async () => {
    const { api } = await openPaymentWithVoidInFlight({ older: 0, voided: 11000 })
    expect(screen.getByRole('button', { name: 'All: $ 11.000' })).toBeInTheDocument()

    await api.answer('deleted')

    expect(await screen.findByText(OVER)).toBeInTheDocument()
    expect(screen.queryByText(BLOCK)).not.toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('button', { name: /^All:/ })).not.toBeInTheDocument())
  })

  test('an untouched form closes without asking to discard', async () => {
    const { api, router } = await openPaymentWithVoidInFlight({ older: 4000, voided: 11000 })

    await api.answer('deleted')
    await screen.findByRole('button', { name: 'All: $ 4.000' })
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('button', { name: 'Yes, discard it' })).not.toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe(CARD))
  })
})
