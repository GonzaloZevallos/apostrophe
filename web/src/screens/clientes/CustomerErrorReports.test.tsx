/**
 * The errors the customer screens catch, recorded (`docs/product/error-records.md`): an
 * unexpected one sends one report and shows what the screen shows for any failure. `fetch`
 * resolving nothing for a write makes `api/client.ts` throw a real `TypeError`: a rejected
 * `fetch` would be a `NetworkError`, which is expected and not recorded.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest'
import accountFixture from '../../api/fixtures/account.json'
import { keys } from '../../api/keys'
import { choosePaymentMethod } from '../../components/selectorTestKit'
import { SheetRouterProvider, SheetStackProvider } from '../../components/useSheetStack'
import { COMMON_TEXT } from '../../copy/common'
import { CUSTOMERS_TEXT } from '../../copy/customers'
import FlashProvider from '../../flash/FlashProvider'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { queryClient } from '../../queryClient'
import { CUSTOMER, CUSTOMER_NEW, CUSTOMER_PAYMENT, pathTo } from '../../routes'
import { withPaymentMethods } from '../../test-payment-methods'
import { stubViewport } from '../../test-viewport'
import ClienteFicha from './ClienteFicha'
import CobroRoute from './CobroRoute'
import CustomerFormCore from './CustomerFormCore'
import { useCustomerFormState } from './useCustomerFormState'

const GENERIC_ERROR = 'Something went wrong. Try again.'
const ME = { email: 'a@b.com', business_name: 'Business', today: '2026-10-03', money: { symbol: '$', decimals: 0 } }
const CUSTOMER_OWING = {
  id: 1,
  name: 'Ana Pérez',
  phone: null,
  phone_display: null,
  vip: false,
  balance: 11000,
  owing_since: '2026-09-14',
  standing: 'owes',
}
const PREVIEW = { applied_to: [], after: { balance: 0, owing_since: null, standing: 'settled' } }

// The stack of an error thrown under test names files that are not the app's, so it would be
// ignored as foreign (see `errorReports/report.test.ts`).
const stackTraceLimit = Error.stackTraceLimit
Error.stackTraceLimit = 0
afterAll(() => {
  Error.stackTraceLimit = stackTraceLimit
})

// The sender knows there is a Session by `me` in the app's own cache, not the screen's client.
beforeEach(() => {
  stubViewport('computer')
  queryClient.setQueryData(keys.me(), ME)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  queryClient.clear()
})

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

const answersNothing = (): Promise<Response> => Promise.resolve(undefined as unknown as Response)

/** Answers the reads and the Payment preview; every write gets `write`. */
function stubApi(write: () => Promise<Response>): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      withPaymentMethods(async (url: string, init?: RequestInit) => {
        if (url === '/error-reports') return new Response(null, { status: 204 })
        if (url === '/customers/1/payments/preview') return jsonResponse(200, PREVIEW)
        if ((init?.method ?? 'GET') !== 'GET') return write()
        if (url === '/customers/1') return jsonResponse(200, CUSTOMER_OWING)
        if (url === '/customers/1/account') return jsonResponse(200, accountFixture)
        if (url === '/pricing-settings') return jsonResponse(200, { is_bulk_pricing: false, is_vip_customers: false })
        return jsonResponse(200, [])
      }),
    ),
  )
}

/** The kinds of the reports sent so far. */
function reportedKinds(): unknown[] {
  return vi
    .mocked(fetch)
    .mock.calls.filter(([url]) => url === '/error-reports')
    .map(([, init]) => (JSON.parse(String(init?.body)) as { kind: unknown }).kind)
}

function privateClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

function NewCustomer() {
  const state = useCustomerFormState({ name: '', phone: '', typeId: '' })
  return (
    <SheetStackProvider>
      <CustomerFormCore
        mode="nuevo"
        customerId=""
        state={state}
        onSaved={() => undefined}
        onGone={() => undefined}
        onClose={() => undefined}
        computer={false}
        computerClass="pantalla"
        computerDialog={false}
      />
    </SheetStackProvider>
  )
}

function renderAt(path: string, client: QueryClient): void {
  const router = createMemoryRouter(
    [
      {
        element: (
          <FlashProvider>
            <MoneyFormatProvider format={ME.money}>
              <Outlet context={ME} />
            </MoneyFormatProvider>
          </FlashProvider>
        ),
        children: [
          { path: CUSTOMER, element: <ClienteFicha /> },
          { path: CUSTOMER_PAYMENT, element: <CobroRoute /> },
          { path: CUSTOMER_NEW, element: <NewCustomer /> },
        ],
      },
    ],
    { initialEntries: [path] },
  )
  render(
    <QueryClientProvider client={client}>
      <SheetRouterProvider router={router}>
        <RouterProvider router={router} />
      </SheetRouterProvider>
    </QueryClientProvider>,
  )
}

async function deleteFirstPayment(): Promise<void> {
  const [first] = await screen.findAllByRole('button', { name: CUSTOMERS_TEXT.deletePayment })
  await userEvent.click(first as HTMLElement)
  await userEvent.click(screen.getByRole('button', { name: COMMON_TEXT.yesDelete }))
}

test('recording a Payment that fails unexpectedly sends one report and shows the generic refusal', async () => {
  stubApi(answersNothing)
  renderAt(pathTo(CUSTOMER_PAYMENT, { id: 1 }), privateClient())

  await screen.findByRole('button', { name: 'Save' })
  await choosePaymentMethod(userEvent, 'Cash')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Check the details and try again.')
  expect(reportedKinds()).toEqual(['TypeError'])
})

test('deleting a Payment that fails unexpectedly sends one report and shows the generic error', async () => {
  stubApi(answersNothing)
  renderAt(pathTo(CUSTOMER, { id: 1 }), privateClient())

  await deleteFirstPayment()

  expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC_ERROR)
  expect(reportedKinds()).toEqual(['TypeError'])
})

// The app's own mutation cache reports the same error first: the screen's catch must not add one.
test("deleting a Payment whose request throws, under the app's own client, still sends one report", async () => {
  stubApi(answersNothing)
  renderAt(pathTo(CUSTOMER, { id: 1 }), queryClient)

  await deleteFirstPayment()

  expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC_ERROR)
  expect(reportedKinds()).toEqual(['TypeError'])
})

test('a throw after the Payment is deleted sends one report and shows the generic error', async () => {
  stubApi(() => Promise.resolve(new Response(null, { status: 204 })))
  renderAt(pathTo(CUSTOMER, { id: 1 }), queryClient)
  await screen.findAllByRole('button', { name: CUSTOMERS_TEXT.deletePayment })
  vi.spyOn(queryClient, 'invalidateQueries').mockImplementation(() => {
    throw new TypeError('the reload broke')
  })

  await deleteFirstPayment()

  expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC_ERROR)
  expect(reportedKinds()).toEqual(['TypeError'])
})

test('saving a Customer that fails unexpectedly sends one report and shows the generic error', async () => {
  stubApi(answersNothing)
  renderAt(CUSTOMER_NEW, privateClient())

  await userEvent.type(await screen.findByRole('textbox', { name: 'Name' }), 'Nico')
  const save = screen.getByRole('button', { name: 'Save' })
  await waitFor(() => expect(save).toBeEnabled())
  await userEvent.click(save)

  expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC_ERROR)
  expect(reportedKinds()).toEqual(['TypeError'])
})
