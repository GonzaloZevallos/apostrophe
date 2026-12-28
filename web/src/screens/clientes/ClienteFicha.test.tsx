/**
 * `ClienteFicha` at the screen seam: a `gone` answer shows `GoneScreen` with
 * "Back to Customers", never a 403 or a hint of what the id actually is
 * (ADR-0004). "Nueva venta a <name>" (customers.md, "On screen (Clientes)")
 * opens the sale form with this customer chosen through `newSaleFor`, the state's
 * only writer (plan, invariants) — never the customer's name, which rides only in
 * the link's own visible text.
 *
 * The balance, "Record payment" and the account are the payments domain's own
 * answer (payments.md, "En pantalla"): this test fakes `GET /customers/:id` and
 * `GET /customers/:id/account` and checks the screen only ever shows what those
 * answers carry, branching on `standing` and a row's `kind` — never a sign on a
 * number.
 */

import { choosePaymentMethod } from '../../components/selectorTestKit'
import { CUSTOMER, CUSTOMER_EDIT, CUSTOMER_PAYMENT, CUSTOMERS, HOME, SALE, SALE_NEW, pathTo } from '../../routes'
import { keys } from '../../api/keys'
import { consumePaymentReturn, setPaymentReturn } from '../../paymentReturn'
import { inAppState } from '../../components/inAppState'
import { useGoneNotice } from '../../components/goneExit'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { stubViewport } from '../../test-viewport'
import { StrictMode } from 'react'
import { LIMITS, SAMPLES } from '../../copy/limits'
import { expectIconAndTextRule } from '../../test/iconAndTextRule'
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Outlet, useLocation, type InitialEntry } from 'react-router'
import { RouterProvider, createMemoryRouter } from 'react-router'
import FlashProvider from '../../flash/FlashProvider'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import accountFixture from '../../api/fixtures/account.json'
import paymentFixture from '../../api/fixtures/payment.json'
import paymentPreviewFixture from '../../api/fixtures/payment-preview.json'
import type { Me } from '../../api/me'
import type { Account } from '../../api/payments'
import { SHOWN_EN } from '../../test/shownLanguage'
import { ERROR_GENERICO_MENSAJE } from '../../components/ErrorGenerico'
import { readNewSaleState } from '../../components/feedback'
import { isInApp } from '../../components/useBackOr'
import { COMMON_TEXT, SIN_CONEXION_MENSAJE } from '../../copy/common'
import { CUSTOMERS_TEXT } from '../../copy/customers'
import ClienteFicha from './ClienteFicha'
import CustomerCardBehind from './CustomerCardBehind'
import GatedLayout from '../../shell/GatedLayout'
import { accountRowKey } from './accountRows'
import CobroRoute from './CobroRoute'
import Shell from '../../shell/Shell'
import { stubFetchWithSettings } from '../stubFetchWithSettings'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'


const ME: Me = { email: 'a@b.com', business_name: 'Business', today: '2026-10-03', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }

function Context() {
  return <MoneyFormatProvider format={ME.money}><Outlet context={ME} /></MoneyFormatProvider>
}

function NuevaVentaStub() {
  const location = useLocation()
  const customerId = readNewSaleState(location.state)
  const from = (location.state as { from?: string } | null)?.from
  return (
    <>
      <span>Nueva venta para {customerId ?? 'nadie'}</span>
      <span>{`en-app ${String(isInApp(location.state))} desde ${String(from)}`}</span>
    </>
  )
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function Flash() {
  return (
    <FlashProvider>
      <Context />
    </FlashProvider>
  )
}

function renderFicha(id: string, entries?: InitialEntry[]) {
  return renderFichaWithClient(id, entries).router
}

function renderFichaWithClient(id: string, entries: InitialEntry[] = [pathTo(CUSTOMER, { id })]) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(
    [
      {
        element: <Flash />,
        children: [
          { path: CUSTOMER, element: <ClienteFicha /> },
          { path: CUSTOMER_PAYMENT, element: <CobroRoute /> },
          { path: CUSTOMERS, element: <span>la lista</span> },
          { path: SALE_NEW, element: <NuevaVentaStub /> },
          { path: SALE, element: <span>the Sale</span> },
        ],
      },
    ],
    { initialEntries: entries },
  )
  render(
    <QueryClientProvider client={queryClient}>
      <SheetRouterProvider router={router}>
        <RouterProvider router={router} />
      </SheetRouterProvider>
    </QueryClientProvider>,
  )
  return { router, queryClient }
}

const SETTLED_CUSTOMER = {
  id: 3,
  name: 'Fer',
  phone: '+5491158423310',
  phone_display: '+54 9 11 5842-3310',
  vip: true,
  balance: 0,
  owing_since: null,
  standing: 'settled',
}

const EMPTY_ACCOUNT = { balance: 0, owing_since: null, standing: 'settled', age_days: null, still_owing: [], rows: [] } satisfies Account

function dispatchFetch(
  responses: Record<string, () => Response | Promise<Response>>,
): (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> {
  return (input, init) => {
    const url = typeof input === 'string' ? input : input.toString()
    const method = init?.method ?? 'GET'
    const key = `${method} ${url}`
    const makeResponse = responses[key]
    return Promise.resolve(makeResponse === undefined ? jsonResponse(404, {}) : makeResponse())
  }
}

let api: ReturnType<typeof stubFetchWithSettings>

beforeEach(() => {
  api = stubFetchWithSettings()
})

afterEach(() => {
  vi.unstubAllGlobals()
  consumePaymentReturn()
  focusManager.setFocused(undefined)
})

test('a customer that is gone shows the gone screen, with a way back to the list', async () => {
  api.mockResolvedValue(
    jsonResponse(404, { detail: 'no such customer', code: 'customer.not_found' }),
  )
  renderFicha('999')

  expect(await screen.findByText('That is gone.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Back to Customers' })).toHaveAttribute(
    'href',
    CUSTOMERS,
  )
  expect(screen.queryByText(/999/)).not.toBeInTheDocument()
})

test('a settled customer shows their phone and VIP, no balance and no Registrar cobro', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/3': () => jsonResponse(200, SETTLED_CUSTOMER),
      'GET /customers/3/account': () => jsonResponse(200, EMPTY_ACCOUNT),
    }),
  )
  renderFicha('3')

  expect(await screen.findByText('+54 9 11 5842-3310')).toBeInTheDocument()
  expect(screen.queryByText(/telegram|whatsapp/i)).not.toBeInTheDocument()
  expect(screen.queryByText(/te debe/i)).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Record payment' })).not.toBeInTheDocument()
})

const NO_PHONE_CUSTOMER = {
  id: 4,
  name: 'Caro',
  phone: null,
  phone_display: null,
  vip: false,
  balance: 0,
  owing_since: null,
  standing: 'settled',
}

test('the card shows phone_display, never the stored phone, whatever country the number is from', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/5': () =>
        jsonResponse(200, { ...SETTLED_CUSTOMER, id: 5, phone: '+59899123456', phone_display: '+598 99 123 456' }),
      'GET /customers/5/account': () => jsonResponse(200, EMPTY_ACCOUNT),
    }),
  )
  renderFicha('5')

  expect(await screen.findByText('+598 99 123 456')).toBeInTheDocument()
  expect(screen.queryByText('+59899123456')).not.toBeInTheDocument()
})

test('a customer with no phone shows no phone element, no dash, no empty label', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/4': () => jsonResponse(200, NO_PHONE_CUSTOMER),
      'GET /customers/4/account': () => jsonResponse(200, EMPTY_ACCOUNT),
    }),
  )
  renderFicha('4')

  await screen.findByText('Caro')
  expect(screen.queryByText('Phone')).not.toBeInTheDocument()
  expect(screen.queryByText('-')).not.toBeInTheDocument()
  expect(screen.queryByText('Sin teléfono')).not.toBeInTheDocument()
  expect(screen.queryByText('No phone')).not.toBeInTheDocument()
  expect(nameRow()).toHaveTextContent(/^CACaro$/)
})

test('"New sale to <name>" sits in the card\'s pinned footer, the last thing in the card, and the card has no "+ New sale"', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/3': () => jsonResponse(200, SETTLED_CUSTOMER),
      'GET /customers/3/account': () => jsonResponse(200, EMPTY_ACCOUNT),
    }),
  )
  renderFicha('3')

  const link = await screen.findByRole('link', { name: 'New sale to Fer' })
  const footer = link.closest('.ficha-cliente__pie') as HTMLElement
  expect(footer).not.toBeNull()
  expect(footer.parentElement?.lastElementChild).toBe(footer)
  expect(within(footer).getAllByRole('link')).toHaveLength(1)
  expect(screen.queryByRole('link', { name: /^New sale$/ })).not.toBeInTheDocument()
})

test('a customer who owes nothing shows no label-over-figure block', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/3': () => jsonResponse(200, SETTLED_CUSTOMER),
      'GET /customers/3/account': () => jsonResponse(200, EMPTY_ACCOUNT),
    }),
  )
  renderFicha('3')

  await screen.findByRole('link', { name: 'New sale to Fer' })
  expect(screen.queryByText('Owes you')).not.toBeInTheDocument()
  expect(screen.queryByText('Credit')).not.toBeInTheDocument()
})

test('"Nueva venta a <name>" opens the sale form with this customer chosen, by id alone', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/3': () => jsonResponse(200, SETTLED_CUSTOMER),
      'GET /customers/3/account': () => jsonResponse(200, EMPTY_ACCOUNT),
    }),
  )
  renderFicha('3')

  const link = await screen.findByRole('link', { name: 'New sale to Fer' })
  expect(link).toHaveAttribute('href', SALE_NEW)
  await userEvent.click(link)

  expect(await screen.findByText('Nueva venta para 3')).toBeInTheDocument()
})

test('the "New sale to <name>" link is an in-app entry from this file, carrying the customer id', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/3': () => jsonResponse(200, SETTLED_CUSTOMER),
      'GET /customers/3/account': () => jsonResponse(200, EMPTY_ACCOUNT),
    }),
  )
  renderFicha('3')

  await userEvent.click(await screen.findByRole('link', { name: 'New sale to Fer' }))

  expect(await screen.findByText(`en-app true desde ${pathTo(CUSTOMER, { id: 3 })}`)).toBeInTheDocument()
  expect(screen.getByText('Nueva venta para 3')).toBeInTheDocument()
})

test('on a computer the customer\'s card under the real shell keeps "Nueva venta a <name>" and the rail has "+ Nueva venta"', async () => {
  stubViewport('computer')
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/3': () => jsonResponse(200, SETTLED_CUSTOMER),
      'GET /customers/3/account': () => jsonResponse(200, EMPTY_ACCOUNT),
    }),
  )
  const router = createMemoryRouter(
    [
      {
        element: <Flash />,
        children: [
          {
            element: <Shell />,
            children: [{ path: CUSTOMER, handle: { screen: 'customer' }, element: <ClienteFicha /> }],
          },
        ],
      },
    ],
    { initialEntries: [pathTo(CUSTOMER, { id: 3 })] },
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )

  expect(await screen.findByRole('link', { name: 'New sale to Fer' })).toHaveAttribute('href', SALE_NEW)
  const [rail] = screen.getAllByRole('navigation', { name: 'Navigation' })
  expect(within(rail as HTMLElement).getByRole('link', { name: 'New sale' })).toHaveAttribute('href', SALE_NEW)
})

const OWING_CUSTOMER = {
  id: 1,
  name: 'Ana',
  phone: '+5491122334455',
  phone_display: '+54 9 11 2233-4455',
  vip: false,
  balance: 11000,
  owing_since: '2026-09-14',
  standing: 'owes',
}

const OWING_ACCOUNT = {
  balance: 11000,
  owing_since: '2026-09-14',
  standing: 'owes',
  age_days: 10,
  still_owing: [],
  rows: [
    {
      kind: 'sale',
      date: '2026-09-14',
      running_balance: 11000,
      standing: 'owes',
      number: 3,
      sale: { id: 10, total: 11000, how_paid: 'owing', payment_method: null },
    },
  ],
} satisfies Account

test('a customer who owes shows "Te debe" since the oldest debt, Registrar cobro, and the account row', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': () => jsonResponse(200, OWING_ACCOUNT),
    }),
  )
  renderFicha('1')

  // The block is a small label over a large figure: two texts now, not one joined line.
  const label = await screen.findByText('Owes you')
  const block = label.parentElement as HTMLElement
  const figure = within(block).getByText('$ 11.000')
  expect(label.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(figure).toHaveClass('monto-deuda')
  expect(label).not.toHaveClass('monto-deuda')
  expect(within(block).getByText('since 14/09')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Record payment' })).toBeInTheDocument()
  expect(await screen.findByText('Left owing')).toBeInTheDocument()
})

const CREDIT_CUSTOMER = {
  id: 2,
  name: 'Lu',
  phone: '+5491100000000',
  phone_display: '+54 9 11 0000-0000',
  vip: false,
  balance: -2000,
  owing_since: null,
  standing: 'credit',
}

test('a customer in credit shows "Credit", never "Te debe", and no Registrar cobro', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/2': () => jsonResponse(200, CREDIT_CUSTOMER),
      'GET /customers/2/account': () => jsonResponse(200, { ...EMPTY_ACCOUNT, balance: -2000, standing: 'credit' } satisfies Account),
    }),
  )
  renderFicha('2')

  const label = await screen.findByText('Credit', { selector: '.ficha-deuda__rotulo' })
  const figure = within(label.parentElement as HTMLElement).getByText('$ 2.000')
  expect(label.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(figure).toHaveClass('monto-credito')
  expect(figure).not.toHaveClass('monto-deuda')
  expect(screen.queryByText(/te debe/i)).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Record payment' })).not.toBeInTheDocument()
})

test('the account is a ledger: Sale #N, one row per Payment, "In your favor" from the standing only', async () => {
  // `account.json` is the shared fixture: a sale left owing, a partial payment and a
  // payment that takes the balance below zero.
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/2': () => jsonResponse(200, CREDIT_CUSTOMER),
      'GET /customers/2/account': () => jsonResponse(200, accountFixture),
    }),
  )
  renderFicha('2')

  await screen.findByText('Left owing')
  expect(screen.getByRole('heading', { name: 'Account · running balance' })).toBeInTheDocument()
  expect(screen.getByText('Sale #3')).toBeInTheDocument()
  expect(screen.getByText('Payment · Cash')).toBeInTheDocument()
  expect(screen.getByText('Payment · Transfer')).toBeInTheDocument()
  // One row per payment, with its full amount, and no trace of which sale it covered.
  expect(screen.getByText('$ 5.000')).toBeInTheDocument()
  expect(screen.getByText('$ 8.000')).toBeInTheDocument()
  expect(screen.queryByText(/On account of/)).not.toBeInTheDocument()
  // The running balance after every row; the one below zero reads by its standing.
  expect(screen.getAllByText('balance $ 11.000')).toHaveLength(1)
  expect(screen.getByText('balance $ 6.000')).toBeInTheDocument()
  const inFavor = screen.getByText('In your favor $ 2.000')
  expect(inFavor).toHaveClass('monto-credito')
  expect(inFavor).not.toHaveClass('monto-deuda')
  expect(screen.getByText('balance $ 6.000')).toHaveClass('monto-deuda')
  expect(screen.getAllByRole('button', { name: 'Delete payment' })).toHaveLength(2)
})

/** The account's rows as drawn, top to bottom: everything in the Account region under its heading. */
function shownAccountRows(): HTMLElement[] {
  const [, ...rows] = screen.getByRole('region', { name: 'Account · running balance' }).children
  return rows as HTMLElement[]
}

// Two rows in the API's order: the last one's `running_balance` is the customer's balance.
const OWING_TWICE_ACCOUNT = {
  balance: 8000,
  owing_since: '2026-09-14',
  standing: 'owes',
  age_days: 10,
  still_owing: [],
  rows: [
    ...OWING_ACCOUNT.rows,
    {
      kind: 'payment',
      date: '2026-09-20',
      running_balance: 8000,
      standing: 'owes',
      is_partial: true,
      payment: { id: 5, paid_on: '2026-09-20', amount: 3000, payment_method: { id: 1, name: 'Cash', icon: 'banknote' } },
    },
  ],
} satisfies Account

test.each([
  ['in credit', CREDIT_CUSTOMER, accountFixture, 'Credit', '$ 2.000', 'In your favor $ 2.000'],
  ['owing', { ...OWING_CUSTOMER, balance: 8000 }, OWING_TWICE_ACCOUNT, 'Owes you', '$ 8.000', 'balance $ 8.000'],
])('a customer %s reads the Balance again as the running balance of the first row', async (_case, customer, account, label, balance, running) => {
  api.mockImplementation(
    dispatchFetch({
      [`GET /customers/${customer.id}`]: () => jsonResponse(200, customer),
      [`GET /customers/${customer.id}/account`]: () => jsonResponse(200, account),
    }),
  )
  renderFicha(String(customer.id))

  await screen.findByText('Left owing')
  const block = screen.getByText(label).parentElement as HTMLElement
  expect(within(block).getByText(balance)).toBeInTheDocument()
  expect(within(shownAccountRows()[0] as HTMLElement).getByText(running)).toBeInTheDocument()
})

test('an account row for a sale sold by the kilo shows no quantity: the account read carries no lines', async () => {
  // The Sale #3 row comes from a Sale with a kilogram line, but `GET /customers/:id/account` sends
  // only its number, total and running balance, so the row has no quantity to write in any Unit.
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/2': () => jsonResponse(200, CREDIT_CUSTOMER),
      'GET /customers/2/account': () => jsonResponse(200, accountFixture),
    }),
  )
  renderFicha('2')

  await screen.findByText('Sale #3')
  expect(screen.queryByText(/\bkg\b/)).not.toBeInTheDocument()
  expect(screen.queryByText(/×/)).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Account · running balance' })).toBeInTheDocument()
})

test('Delete payment asks before deleting, then shows "Payment deleted" and refreshes the account', async () => {
  let deleted = false
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, deleted ? SETTLED_CUSTOMER : OWING_CUSTOMER),
      'GET /customers/1/account': () =>
        jsonResponse(
          200,
          deleted
            ? EMPTY_ACCOUNT
            : {
                balance: 6000,
                owing_since: '2026-09-14',
                standing: 'owes',
                age_days: 10,
                still_owing: [],
                rows: [
                  {
                    kind: 'payment',
                    date: '2026-09-20',
                    running_balance: 6000,
                    standing: 'owes',
                    is_partial: true,
                    payment: { id: 5, paid_on: '2026-09-20', amount: 5000, payment_method: { id: 1, name: 'Cash', icon: 'banknote' } },
                  },
                ],
              } satisfies Account,
        ),
      'DELETE /payments/5': () => {
        deleted = true
        return new Response(null, { status: 204 })
      },
    }),
  )
  renderFicha('1')

  const borrar = await screen.findByRole('button', { name: 'Delete payment' })
  await userEvent.click(borrar)

  expect(
    screen.getByText('Delete the payment of $ 5.000 (Cash) from 20/09?'),
  ).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Yes, delete it' }))

  await waitFor(() =>
    expect(api).toHaveBeenCalledWith('/payments/5', expect.objectContaining({ method: 'DELETE' })),
  )
  expect(await screen.findByText('Payment deleted')).toBeInTheDocument()
})

const CREDIT_ONLY_CUSTOMER = {
  ...SETTLED_CUSTOMER,
  id: 1,
  name: 'Ana',
  balance: -44000,
  standing: 'credit',
}

const CREDIT_ONLY_ACCOUNT = {
  balance: -44000,
  owing_since: null,
  standing: 'credit',
  age_days: null,
  still_owing: [],
  rows: [
    {
      kind: 'payment',
      date: '2026-10-06',
      running_balance: -44000,
      standing: 'credit',
      is_partial: false,
      payment: { id: 7, paid_on: '2026-10-06', amount: 44000, payment_method: { id: 1, name: 'Cash', icon: 'banknote' } },
    },
  ],
} satisfies Account

test('a payment that takes the balance below zero offers Delete payment, and deleting it brings the balance back to nothing', async () => {
  let deleted = false
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, deleted ? SETTLED_CUSTOMER : CREDIT_ONLY_CUSTOMER),
      'GET /customers/1/account': () => jsonResponse(200, deleted ? EMPTY_ACCOUNT : CREDIT_ONLY_ACCOUNT),
      'DELETE /payments/7': () => {
        deleted = true
        return new Response(null, { status: 204 })
      },
    }),
  )
  renderFicha('1')

  const borrar = await screen.findByRole('button', { name: 'Delete payment' })
  expect(screen.getAllByRole('button', { name: 'Delete payment' })).toHaveLength(1)
  await userEvent.click(borrar)

  expect(
    screen.getByText('Delete the payment of $ 44.000 (Cash) from 06/10?'),
  ).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Yes, delete it' }))

  expect(await screen.findByText('Payment deleted')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByText(/In your favor/)).not.toBeInTheDocument())
  expect(screen.queryByText(/Owes you/)).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Delete payment' })).not.toBeInTheDocument()
})

// Payment 6 is the last of the API's three rows, so reversed it is the first: its position
// changes (Payment 5 is the middle one and would keep its own).
test('Delete payment deletes the Payment in the tapped row, wherever that row is shown', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/2': () => jsonResponse(200, CREDIT_CUSTOMER),
      'GET /customers/2/account': () => jsonResponse(200, accountFixture),
      'DELETE /payments/6': () => new Response(null, { status: 204 }),
    }),
  )
  renderFicha('2')

  await screen.findByText('Left owing')
  const tapped = shownAccountRows().find((row) => within(row).queryByText('$ 8.000') !== null) as HTMLElement
  await userEvent.click(within(tapped).getByRole('button', { name: 'Delete payment' }))

  expect(screen.getByText('Delete the payment of $ 8.000 (Transfer) from 25/09?')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Yes, delete it' }))

  await waitFor(() => expect(api).toHaveBeenCalledWith('/payments/6', expect.objectContaining({ method: 'DELETE' })))
  expect(api).not.toHaveBeenCalledWith('/payments/5', expect.anything())
})

test('Delete payment on a payment already gone closes the dialog and shows the gone notice', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, CREDIT_ONLY_CUSTOMER),
      'GET /customers/1/account': () => jsonResponse(200, CREDIT_ONLY_ACCOUNT),
      'DELETE /payments/7': () => jsonResponse(404, { code: 'payment.not_found' }),
    }),
  )
  renderFicha('1')

  await userEvent.click(await screen.findByRole('button', { name: 'Delete payment' }))
  await userEvent.click(screen.getByRole('button', { name: 'Yes, delete it' }))

  expect(await screen.findByText('That is gone. The list is up to date.')).toBeInTheDocument()
  expect(screen.queryByText('Delete the payment of $ 44.000 (Cash) from 06/10?')).not.toBeInTheDocument()
  expect(screen.queryByText('Payment deleted')).not.toBeInTheDocument()
})

test('a payment covering a sale and more is one row with one Delete payment', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, CREDIT_ONLY_CUSTOMER),
      'GET /customers/1/account': () =>
        jsonResponse(200, {
          balance: -3000,
          owing_since: null,
          standing: 'credit',
          age_days: null,
          still_owing: [],
          rows: [
            {
              kind: 'sale',
              date: '2026-10-01',
              running_balance: 5000,
              standing: 'owes',
              number: 7,
              sale: { id: 10, total: 5000, how_paid: 'owing', payment_method: null },
            },
            {
              kind: 'payment',
              date: '2026-10-05',
              running_balance: -3000,
              standing: 'credit',
              is_partial: false,
              payment: { id: 8, paid_on: '2026-10-05', amount: 8000, payment_method: { id: 1, name: 'Cash', icon: 'banknote' } },
            },
          ],
        } satisfies Account),
    }),
  )
  renderFicha('1')

  await screen.findByRole('button', { name: 'Delete payment' })
  expect(screen.getAllByRole('button', { name: 'Delete payment' })).toHaveLength(1)
  expect(screen.getAllByText('Payment · Cash')).toHaveLength(1)
  expect(screen.getByText('$ 8.000')).toBeInTheDocument()
  expect(screen.getByText('In your favor $ 3.000')).toBeInTheDocument()
  expect(screen.queryByText(/On account of/)).not.toBeInTheDocument()
})

test('a sale paid on the spot offers no Delete payment', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, SETTLED_CUSTOMER),
      'GET /customers/1/account': () =>
        jsonResponse(200, {
          balance: 0,
          owing_since: null,
          standing: 'settled',
          age_days: null,
          still_owing: [],
          rows: [
            {
              kind: 'sale',
              date: '2026-10-01',
              running_balance: 0,
              standing: 'settled',
              number: 1,
              sale: { id: 10, total: 5000, how_paid: 'paid', payment_method: { id: 1, name: 'Cash', icon: 'banknote' } },
            },
          ],
        } satisfies Account),
    }),
  )
  renderFicha('1')

  expect(await screen.findByText('Paid · Cash')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Delete payment' })).not.toBeInTheDocument()
})

/** The `n`th row of a long ledger, with the text the card writes for it: Sales with their own
 * number, Payments with their own amount, every figure below the thousands separator. */
function ledgerEntry(n: number): { row: Account['rows'][number]; text: string } {
  const common = { date: '2026-09-01', running_balance: n, standing: 'owes' as const }
  if (n % 2 === 1) {
    return {
      row: { ...common, kind: 'sale', number: n, sale: { id: n, total: n, how_paid: 'owing', payment_method: null } },
      text: `01/09Sale #${n}Left owing$ ${n}balance $ ${n}`,
    }
  }
  return {
    row: {
      ...common,
      kind: 'payment',
      is_partial: true,
      payment: { id: n, paid_on: '2026-09-01', amount: n, payment_method: { id: 1, name: 'Cash', icon: 'banknote' } },
    },
    text: `01/09Payment · Cash$ ${n}balance $ ${n}`,
  }
}

test('a long history shows every row, the ledger\'s last one first and its first one last', async () => {
  const count = 300
  const rows = Array.from({ length: count }, (_, i) => ledgerEntry(i + 1).row)
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': () => jsonResponse(200, { ...OWING_ACCOUNT, rows } satisfies Account),
    }),
  )
  renderFicha('1')

  await screen.findByText('Sale #1')
  const newestFirst = Array.from({ length: count }, (_, i) => ledgerEntry(count - i).text)
  expect(shownAccountRows().map((row) => row.textContent)).toEqual(newestFirst)
})

test('registering a payment shows "Payment saved · still owing $ X" when something remains', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': () => jsonResponse(200, OWING_ACCOUNT),
      'POST /customers/1/payments': () => jsonResponse(201, paymentFixture),
    }),
  )
  renderFicha('1')

  await userEvent.click(await screen.findByRole('link', { name: 'Record payment' }))
  const sheet = (await screen.findByRole('button', { name: 'Save' })).closest('form')
  expect(sheet).not.toBeNull()
  await userEvent.clear(within(sheet as HTMLElement).getByLabelText('Amount'))
  await userEvent.type(within(sheet as HTMLElement).getByLabelText('Amount'), '5000')
  await choosePaymentMethod(userEvent, 'Cash')
  await userEvent.click(within(sheet as HTMLElement).getByRole('button', { name: 'Save' }))

  // `payment.json`'s own `after.balance` (plan, invariants: "used by the front's
  // fetch fakes").
  expect(await screen.findByText('Payment saved · still owing $ 6.000')).toBeInTheDocument()
})

test('"All" fills the amount with the balance, and the debounced preview shows the splits and what is left', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': () => jsonResponse(200, OWING_ACCOUNT),
      'POST /customers/1/payments/preview': () =>
        jsonResponse(200, {
          applied_to: [{ sale_id: 10, sale_date: '2026-09-14', amount: 11000 }],
          after: { balance: 0, owing_since: null, standing: 'settled' },
        }),
    }),
  )
  renderFicha('1')

  await userEvent.click(await screen.findByRole('link', { name: 'Record payment' }))
  const sheet = (await screen.findByRole('button', { name: 'Save' })).closest('form')
  expect(sheet).not.toBeNull()
  const within_ = within(sheet as HTMLElement)

  await userEvent.click(within_.getByRole('button', { name: 'All: $ 11.000' }))
  expect(within_.getByLabelText('Amount')).toHaveValue('$ 11.000')

  expect(await within_.findByText('Taken from the oldest debt')).toBeInTheDocument()
  expect(await within_.findByText('$ 11.000 to the sale of 14/09')).toBeInTheDocument()
  expect(within_.queryByText(/They still owe/)).not.toBeInTheDocument()
})

test('a partial amount\'s preview shows "They still owe $ X", from the preview\'s own after.balance', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': () => jsonResponse(200, OWING_ACCOUNT),
      // `payment-preview.json` (plan, invariants: "used by the front's fetch
      // fakes"): a 5000 split off the 14/09 sale, 6000 left owing.
      'POST /customers/1/payments/preview': () => jsonResponse(200, paymentPreviewFixture),
    }),
  )
  renderFicha('1')

  await userEvent.click(await screen.findByRole('link', { name: 'Record payment' }))
  const sheet = (await screen.findByRole('button', { name: 'Save' })).closest('form')
  expect(sheet).not.toBeNull()
  const within_ = within(sheet as HTMLElement)

  await userEvent.clear(within_.getByLabelText('Amount'))
  await userEvent.type(within_.getByLabelText('Amount'), '5000')

  expect(await within_.findByText('$ 5.000 to the sale of 14/09')).toBeInTheDocument()
  expect(await within_.findByText('They still owe $ 6.000')).toBeInTheDocument()
})

test('registering a payment that settles everything shows the plain "Payment saved" toast', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': () => jsonResponse(200, OWING_ACCOUNT),
      'POST /customers/1/payments': () =>
        jsonResponse(201, {
          payment: { id: 5, paid_on: '2026-10-03', amount: 11000, payment_method: { id: 1, name: 'Cash', icon: 'banknote' } },
          applied_to: [{ sale_id: 10, sale_date: '2026-09-14', amount: 11000 }],
          after: { balance: 0, owing_since: null, standing: 'settled' },
        }),
    }),
  )
  renderFicha('1')

  await userEvent.click(await screen.findByRole('link', { name: 'Record payment' }))
  const sheet = (await screen.findByRole('button', { name: 'Save' })).closest('form')
  expect(sheet).not.toBeNull()
  await userEvent.click(within(sheet as HTMLElement).getByRole('button', { name: 'All: $ 11.000' }))
  await choosePaymentMethod(userEvent, 'Cash')
  await userEvent.click(within(sheet as HTMLElement).getByRole('button', { name: 'Save' }))

  expect(await screen.findByText('Payment saved')).toBeInTheDocument()
  expect(screen.queryByText(/still owing/)).not.toBeInTheDocument()
})

test('a payment deleted by a partner meanwhile shows the gone notice, never the generic retry', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': () =>
        jsonResponse(200, {
          balance: 6000,
          owing_since: '2026-09-14',
          standing: 'owes',
          age_days: 10,
          still_owing: [],
          rows: [
            {
              kind: 'payment',
              date: '2026-09-20',
              running_balance: 6000,
              standing: 'owes',
              is_partial: true,
              payment: { id: 5, paid_on: '2026-09-20', amount: 5000, payment_method: { id: 1, name: 'Cash', icon: 'banknote' } },
            },
          ],
        } satisfies Account),
      'DELETE /payments/5': () => jsonResponse(404, { code: 'payment.not_found' }),
    }),
  )
  renderFicha('1')

  const borrar = await screen.findByRole('button', { name: 'Delete payment' })
  await userEvent.click(borrar)
  await userEvent.click(screen.getByRole('button', { name: 'Yes, delete it' }))

  expect(await screen.findByText('That is gone. The list is up to date.')).toBeInTheDocument()
  expect(screen.queryByText('Payment deleted')).not.toBeInTheDocument()
})

const ACCOUNT_WITH_ONE_PAYMENT = {
  balance: 6000,
  owing_since: '2026-09-14',
  standing: 'owes',
  age_days: 10,
  still_owing: [],
  rows: [
    {
      kind: 'payment',
      date: '2026-09-20',
      running_balance: 6000,
      standing: 'owes',
      is_partial: true,
      payment: { id: 5, paid_on: '2026-09-20', amount: 5000, payment_method: { id: 1, name: 'Cash', icon: 'banknote' } },
    },
  ],
} satisfies Account

test('Delete payment when the connection drops shows "Sin conexión", never the generic retry or the gone notice', async () => {
  const base = dispatchFetch({
    'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
    'GET /customers/1/account': () => jsonResponse(200, ACCOUNT_WITH_ONE_PAYMENT),
  })
  // Same mechanism `client.test.ts` uses to turn a dropped connection into a
  // `NetworkError`: the fetch mock rejects, never resolves with a response.
  api.mockImplementation((input, init) => {
    const method = init?.method ?? 'GET'
    if (method === 'DELETE') return Promise.reject(new TypeError('Failed to fetch'))
    return base(input, init)
  })
  renderFicha('1')

  const borrar = await screen.findByRole('button', { name: 'Delete payment' })
  await userEvent.click(borrar)
  await userEvent.click(screen.getByRole('button', { name: 'Yes, delete it' }))

  expect(await screen.findByText(SIN_CONEXION_MENSAJE)).toBeInTheDocument()
  expect(screen.queryByText(ERROR_GENERICO_MENSAJE)).not.toBeInTheDocument()
  expect(screen.queryByText('That is gone. The list is up to date.')).not.toBeInTheDocument()
  expect(screen.queryByText('Payment deleted')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Delete payment' })).toBeInTheDocument()
})

test('Delete payment refused for a reason other than "gone" shows the generic retry, never "Sin conexión" or the gone notice', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': () => jsonResponse(200, ACCOUNT_WITH_ONE_PAYMENT),
      'DELETE /payments/5': () =>
        jsonResponse(409, { detail: 'ya se cobró al momento', code: 'payment.on_the_spot' }),
    }),
  )
  renderFicha('1')

  const borrar = await screen.findByRole('button', { name: 'Delete payment' })
  await userEvent.click(borrar)
  await userEvent.click(screen.getByRole('button', { name: 'Yes, delete it' }))

  expect(await screen.findByText(ERROR_GENERICO_MENSAJE)).toBeInTheDocument()
  expect(screen.queryByText(SIN_CONEXION_MENSAJE)).not.toBeInTheDocument()
  expect(screen.queryByText('That is gone. The list is up to date.')).not.toBeInTheDocument()
  expect(screen.queryByText('Payment deleted')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Delete payment' })).toBeInTheDocument()
})

test('a payment above the balance shows the fixed refusal inline and keeps what was typed', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': () => jsonResponse(200, OWING_ACCOUNT),
      'POST /customers/1/payments': () => jsonResponse(422, { code: 'payment.above_balance' }),
    }),
  )
  renderFicha('1')

  await userEvent.click(await screen.findByRole('link', { name: 'Record payment' }))
  const sheet = (await screen.findByRole('button', { name: 'Save' })).closest('form')
  expect(sheet).not.toBeNull()
  await userEvent.clear(within(sheet as HTMLElement).getByLabelText('Amount'))
  await userEvent.type(within(sheet as HTMLElement).getByLabelText('Amount'), '999000')
  await choosePaymentMethod(userEvent, 'Cash')
  await userEvent.click(within(sheet as HTMLElement).getByRole('button', { name: 'Save' }))

  expect(await screen.findByText('The amount is more than they owe you.')).toBeInTheDocument()
  expect(within(sheet as HTMLElement).getByLabelText('Amount')).toHaveValue('$ 999.000')
})

const OWING_FETCHES = {
  'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
  'GET /customers/1/account': () => jsonResponse(200, OWING_ACCOUNT),
}

test('the payment route opens the sheet by itself, from a typed address, and Cerrar leaves to Clientes, its parent', async () => {
  api.mockImplementation(dispatchFetch(OWING_FETCHES))
  const router = renderFicha('1', [pathTo(CUSTOMER_PAYMENT, { id: 1 })])

  expect(await screen.findByRole('button', { name: 'Save' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Close' }))

  await waitFor(() => expect(router.state.location.pathname).toBe(CUSTOMERS))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument())
})

test('an untouched sheet leaves at once on history back', async () => {
  api.mockImplementation(dispatchFetch(OWING_FETCHES))
  const router = renderFicha('1')
  await userEvent.click(await screen.findByRole('link', { name: 'Record payment' }))
  await screen.findByRole('button', { name: 'Save' })

  await act(() => router.navigate(-1))

  await waitFor(() => expect(router.state.location.pathname).toBe(pathTo(CUSTOMER, { id: 1 })))
  expect(screen.queryByText('Discard the payment?')).not.toBeInTheDocument()
})

test('"Record payment" on the card opens the form as an in-app entry over the card', async () => {
  api.mockImplementation(dispatchFetch(OWING_FETCHES))
  const router = renderFicha('1')

  await userEvent.click(await screen.findByRole('link', { name: 'Record payment' }))

  await waitFor(() => expect(router.state.location.pathname).toBe(pathTo(CUSTOMER_PAYMENT, { id: 1 })))
  expect(router.state.location.state).toEqual(inAppState({ pathname: pathTo(CUSTOMER, { id: 1 }) }, { underneath: 'card' }))
})

test('a touched sheet asks before history back leaves, "No" keeps what was typed and "Sí" leaves to Clientes, its parent', async () => {
  api.mockImplementation(dispatchFetch(OWING_FETCHES))
  const router = renderFicha('1', [pathTo(CUSTOMER, { id: 1 }), pathTo(CUSTOMER_PAYMENT, { id: 1 })])
  await choosePaymentMethod(userEvent, 'Cash')
  await act(() => router.navigate(-1))

  expect(await screen.findByText('Discard the payment?')).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(pathTo(CUSTOMER_PAYMENT, { id: 1 }))
  await userEvent.click(screen.getByRole('button', { name: 'No, keep entering' }))
  // React takes the dialog off the screen after the click, not inside it: wait for it
  // before reading anything else (`waitFor`, not `waitForElementToBeRemoved`, which
  // throws when the element is already gone).
  await waitFor(() => expect(screen.queryByText('Discard the payment?')).not.toBeInTheDocument())
  // A regression check that "No" did not navigate, not a sync point.
  await waitFor(() => expect(router.state.location.pathname).toBe(pathTo(CUSTOMER_PAYMENT, { id: 1 })))
  expect(await screen.findByRole('button', { name: /^Payment method/ })).toHaveTextContent('Cash')

  await userEvent.click(await screen.findByRole('button', { name: 'Close' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Yes, discard it' }))
  await waitFor(() => expect(router.state.location.pathname).toBe(CUSTOMERS))
})

test('after a save the sheet is not in history: back from the card goes to what was before it', async () => {
  api.mockImplementation(
    dispatchFetch({
      ...OWING_FETCHES,
      'POST /customers/1/payments': () => jsonResponse(201, paymentFixture),
    }),
  )
  const router = renderFicha('1', [CUSTOMERS, pathTo(CUSTOMER, { id: 1 })])
  await router.navigate(CUSTOMERS)
  await router.navigate(pathTo(CUSTOMER, { id: 1 }), { state: inAppState({ pathname: CUSTOMERS }) })
  await userEvent.click(await screen.findByRole('link', { name: 'Record payment' }))
  await choosePaymentMethod(userEvent, 'Cash')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))

  await waitFor(() => expect(router.state.location.pathname).toBe(pathTo(CUSTOMER, { id: 1 })))
  expect(await screen.findByText('Payment saved · still owing $ 6.000')).toBeInTheDocument()
  await router.navigate(-1)
  await waitFor(() => expect(router.state.location.pathname).toBe(CUSTOMERS))
})

// The gone exit of "Record payment" (navigation.md, "Salir porque el registro ya no existe es el
// mismo movimiento que "Close""): its registered parent is Clientes.
type HistoryEntry = string | { pathname: string; state: unknown }

function ListWithNotice() {
  const goneShown = useGoneNotice()
  return (
    <div>
      <span>la lista</span>
      {goneShown && <span>{'That is gone. The list is up to date.'}</span>}
    </div>
  )
}

function fakeGonePayment() {
  api.mockImplementation(
    dispatchFetch({
      ...OWING_FETCHES,
      'POST /customers/1/payments': () =>
        jsonResponse(404, { detail: 'no such customer', code: 'payment.customer_not_found' }),
    }),
  )
}

/** The real data router under StrictMode, with the router handle the gone notice follows. */
function renderGone(entries: HistoryEntry[]) {
  const router = createMemoryRouter(
    [
      {
        element: <Flash />,
        children: [
          { path: CUSTOMER, element: <ClienteFicha /> },
          { path: CUSTOMER_PAYMENT, element: <CobroRoute /> },
          { path: CUSTOMERS, element: <ListWithNotice /> },
          { path: HOME, element: <span>Inicio</span> },
        ],
      },
    ],
    { initialEntries: entries, initialIndex: entries.length - 1 },
  )
  const app = (
    <StrictMode>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <SheetRouterProvider router={router}>
          <RouterProvider router={router} />
        </SheetRouterProvider>
      </QueryClientProvider>
    </StrictMode>
  )
  const view = render(app)
  return { router, view, app }
}

async function saveTheGonePayment() {
  await choosePaymentMethod(userEvent, 'Cash')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
}

const PAYMENT = pathTo(CUSTOMER_PAYMENT, { id: 1 })

test('a gone cobro opened from Clientes goes back to it: Clientes is in history once, with the notice once', async () => {
  fakeGonePayment()
  const { router } = renderGone([HOME, CUSTOMERS, { pathname: PAYMENT, state: inAppState({ pathname: CUSTOMERS }) }])

  await saveTheGonePayment()

  expect(await screen.findByText('la lista')).toBeInTheDocument()
  expect(router.state.historyAction).toBe('POP')
  expect(screen.getAllByText('That is gone. The list is up to date.')).toHaveLength(1)
  await act(() => router.navigate(-1))
  await waitFor(() => expect(router.state.location.pathname).toBe(HOME))
  await waitFor(() => expect(screen.queryByText('That is gone. The list is up to date.')).not.toBeInTheDocument())
})

test("a gone cobro opened from Inicio's teaser replaces the sheet with Clientes and leaves Inicio alone", async () => {
  fakeGonePayment()
  const { router } = renderGone([HOME, { pathname: PAYMENT, state: inAppState({ pathname: HOME }) }])

  await saveTheGonePayment()

  expect(await screen.findByText('la lista')).toBeInTheDocument()
  expect(router.state.historyAction).toBe('REPLACE')
  expect(screen.getAllByText('That is gone. The list is up to date.')).toHaveLength(1)
  await act(() => router.navigate(-1))
  await waitFor(() => expect(router.state.location.pathname).toBe(HOME))
  await waitFor(() => expect(screen.queryByText('That is gone. The list is up to date.')).not.toBeInTheDocument())
})

test('a gone cobro on a direct link replaces the sheet with Clientes and shows the notice', async () => {
  fakeGonePayment()
  const { router } = renderGone([PAYMENT])

  await saveTheGonePayment()

  expect(await screen.findByText('la lista')).toBeInTheDocument()
  expect(router.state.historyAction).toBe('REPLACE')
  expect(screen.getAllByText('That is gone. The list is up to date.')).toHaveLength(1)
})

test('after a reload of the sheet, the gone exit still goes back once', async () => {
  fakeGonePayment()
  const { router, view, app } = renderGone([HOME, CUSTOMERS, { pathname: PAYMENT, state: inAppState({ pathname: CUSTOMERS }) }])
  await screen.findByRole('button', { name: /^Payment method/ })
  view.unmount()
  render(app)

  await saveTheGonePayment()

  expect(await screen.findByText('la lista')).toBeInTheDocument()
  expect(router.state.historyAction).toBe('POP')
  expect(screen.getAllByText('That is gone. The list is up to date.')).toHaveLength(1)
})

test('a resize across 900 px between opening and leaving does not change where the exit goes', async () => {
  fakeGonePayment()
  stubViewport('phone')
  const { router } = renderGone([HOME, CUSTOMERS, { pathname: PAYMENT, state: inAppState({ pathname: CUSTOMERS }) }])
  await choosePaymentMethod(userEvent, 'Cash')
  stubViewport('computer')

  await userEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText('la lista')).toBeInTheDocument()
  expect(router.state.historyAction).toBe('POP')
})

test.each([
  ['a query string', `${CUSTOMERS}?q=fer`],
  ['a trailing slash', `${CUSTOMERS}/`],
])('a from with %s still counts as the parent: the exit goes back', async (_name, from) => {
  fakeGonePayment()
  const { router } = renderGone([HOME, CUSTOMERS, { pathname: PAYMENT, state: inAppState({ pathname: from }) }])

  await saveTheGonePayment()

  expect(await screen.findByText('la lista')).toBeInTheDocument()
  expect(router.state.historyAction).toBe('POP')
  expect(screen.getAllByText('That is gone. The list is up to date.')).toHaveLength(1)
})

const RULE = { limits: LIMITS, samples: { name: SAMPLES.name } }

test('the card and its form follow the icon and text rule: Delete payment is icon-only, the rest keep their words', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': () =>
        jsonResponse(200, {
          balance: 6000,
          owing_since: '2026-09-14',
          standing: 'owes',
          age_days: 10,
          still_owing: [],
          rows: [
            {
              kind: 'payment',
              date: '2026-09-20',
              running_balance: 6000,
              standing: 'owes',
              is_partial: true,
              payment: { id: 5, paid_on: '2026-09-20', amount: 5000, payment_method: { id: 1, name: 'Cash', icon: 'banknote' } },
            },
          ],
        } satisfies Account),
    }),
  )
  renderFicha('1')

  const borrar = await screen.findByRole('button', { name: 'Delete payment' })
  expect(borrar).toHaveClass('boton-icono')
  expect(borrar).toHaveTextContent('')
  expect(borrar.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  const registrar = screen.getByRole('link', { name: 'Record payment' })
  expect(registrar.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  const nueva = screen.getByRole('link', { name: /^New sale to / })
  expect(nueva.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  expectIconAndTextRule(document.body, RULE)

  await userEvent.click(registrar)
  await screen.findByRole('button', { name: 'Save' })
  await waitFor(() => expect(screen.getByRole('button', { name: /^Payment method/ })).toBeEnabled())
  expectIconAndTextRule(document.body, RULE)
})

// After a save the card focuses its control (PM option a): the hand-off the save left is
// applied once the customer has rendered, then taken.

function fakeCustomer(customer: unknown): void {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, customer),
      'GET /customers/1/account': () => jsonResponse(200, OWING_ACCOUNT),
    }),
  )
}

test('after a save the card focuses "Record payment" and leaves the scroll to ScrollSync', async () => {
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
  setPaymentReturn(1)
  fakeCustomer(OWING_CUSTOMER)
  renderFicha('1')

  const record = await screen.findByRole('link', { name: 'Record payment' })

  await waitFor(() => expect(record).toHaveFocus())
  expect(scrollTo).not.toHaveBeenCalled()
})

test('when the balance is paid and the control is gone the card focuses its heading', async () => {
  setPaymentReturn(1)
  fakeCustomer({ ...OWING_CUSTOMER, balance: 0, owing_since: null, standing: 'settled' })
  renderFicha('1')

  const heading = await screen.findByText(OWING_CUSTOMER.name)

  await waitFor(() => expect(heading).toHaveFocus())
  expect(screen.queryByRole('link', { name: 'Record payment' })).not.toBeInTheDocument()
})

test('a hand-off for another customer leaves the card alone', async () => {
  setPaymentReturn(2)
  fakeCustomer(OWING_CUSTOMER)
  renderFicha('1')

  const record = await screen.findByRole('link', { name: 'Record payment' })
  await new Promise((resolve) => setTimeout(resolve, 50))

  expect(record).not.toHaveFocus()
})

test('with no hand-off the card moves nothing and focuses nothing', async () => {
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
  fakeCustomer(OWING_CUSTOMER)
  renderFicha('1')

  const record = await screen.findByRole('link', { name: 'Record payment' })
  await new Promise((resolve) => setTimeout(resolve, 50))

  expect(record).not.toHaveFocus()
  expect(scrollTo).not.toHaveBeenCalled()
})

test('the card takes focus back only once its account has answered', async () => {
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
  setPaymentReturn(1)
  let answer: (response: Response) => void = () => undefined
  const held = new Promise<Response>((resolve) => {
    answer = resolve
  })
  const customer = dispatchFetch({ 'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER) })
  api.mockImplementation((input, init) => {
    const url = typeof input === 'string' ? input : input.toString()
    return url === '/customers/1/account' ? held : customer(input, init)
  })
  renderFicha('1')

  const record = await screen.findByRole('link', { name: 'Record payment' })
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(scrollTo).not.toHaveBeenCalled()
  expect(record).not.toHaveFocus()

  answer(jsonResponse(200, OWING_ACCOUNT))

  await waitFor(() => expect(record).toHaveFocus())
  expect(scrollTo).not.toHaveBeenCalled()
})

// The card's own top row (`CustomerCardTopRow`) sits under the shell's single back: it is
// there in every state but gone, so the content does not move when the customer arrives, and
// only a loaded card has the 'Edit' link in it.

// The row and the name row have no role or text of their own, so they are found by their classes.
function topRow(): HTMLElement {
  const row = document.querySelector<HTMLElement>('.ficha-cliente__superior')
  if (row === null) throw new Error('the card draws no top row')
  return row
}

function nameRow(): HTMLElement {
  const row = document.querySelector<HTMLElement>('.ficha-cliente__encabezado')
  if (row === null) throw new Error('the card draws no name row')
  return row
}

function expectEmptyCardFrame(): void {
  expect(topRow()).toBeEmptyDOMElement()
  expect(nameRow()).toBeEmptyDOMElement()
  expect(document.querySelector('[data-place]')).toBeNull()
  expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument()
}

test('while loading the card draws its top row and an empty name row, with no Edit link', async () => {
  api.mockImplementation(() => new Promise<Response>(() => undefined))
  renderFicha('3')

  expect(await screen.findByRole('progressbar')).toBeInTheDocument()
  expectEmptyCardFrame()
})

test('after a network failure the card keeps its top row and an empty name row, with no Edit link', async () => {
  api.mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')))
  renderFicha('3')

  expect(await screen.findByText(SIN_CONEXION_MENSAJE)).toBeInTheDocument()
  expectEmptyCardFrame()
})

test('after a generic failure the card keeps its top row and an empty name row, with no Edit link', async () => {
  api.mockResolvedValue(jsonResponse(500, {}))
  renderFicha('3')

  expect(await screen.findByText(ERROR_GENERICO_MENSAJE)).toBeInTheDocument()
  expectEmptyCardFrame()
})

test('a gone customer draws neither the top row nor the name row', async () => {
  api.mockResolvedValue(jsonResponse(404, { detail: 'no such customer', code: 'customer.not_found' }))
  renderFicha('999')

  expect(await screen.findByText('That is gone.')).toBeInTheDocument()
  expect(document.querySelector('.ficha-cliente__superior')).toBeNull()
  expect(document.querySelector('.ficha-cliente__encabezado')).toBeNull()
})

test('a loaded card has one Edit link in its top row, to the edit screen, and nothing to press in the name row', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/3': () => jsonResponse(200, SETTLED_CUSTOMER),
      'GET /customers/3/account': () => jsonResponse(200, EMPTY_ACCOUNT),
    }),
  )
  renderFicha('3')

  const edit = await screen.findByRole('link', { name: 'Edit' })
  expect(screen.getAllByRole('link', { name: 'Edit' })).toHaveLength(1)
  expect(topRow()).toContainElement(edit)
  expect(edit).toHaveAttribute('href', pathTo(CUSTOMER_EDIT, { id: 3 }))
  expect(edit.querySelector('svg')).toBeNull()
  expect(nameRow()).toHaveTextContent('Fer')
  expect(within(nameRow()).queryByRole('button')).not.toBeInTheDocument()
  expect(within(nameRow()).queryByRole('link')).not.toBeInTheDocument()
})

test('the card draws no back link of its own', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/3': () => jsonResponse(200, SETTLED_CUSTOMER),
      'GET /customers/3/account': () => jsonResponse(200, EMPTY_ACCOUNT),
    }),
  )
  renderFicha('3')

  await screen.findByRole('link', { name: 'Edit' })
  expect(screen.queryByRole('link', { name: /Customers/ })).not.toBeInTheDocument()
})

// The header (`CustomerCardHeader`): the name, the Customer type's name as plain text beside it,
// the phone under them. It reads only the Customer record, never the account.

const TYPES = [{ id: 7, name: 'Wholesale', icon: 'star', is_vip: false }]
const TYPED_CUSTOMER = { ...SETTLED_CUSTOMER, customer_type_id: 7 }

type TypesAnswer = 'held' | 'fail' | readonly unknown[]

/** Fakes the settings and the Customer types read (held, failing or answered), and records
 * what was asked of both. `account` is held when `holdAccount` is set. */
function stubHeader(customer: unknown, switchOn: boolean, types: TypesAnswer, holdAccount = false): string[] {
  const asked: string[] = []
  api = stubFetchWithSettings(switchOn, true, Array.isArray(types) ? types : [])
  api.mockImplementation((input) => {
    const url = typeof input === 'string' ? input : input.toString()
    if (url === '/customers/3/account') {
      return holdAccount ? new Promise<Response>(() => undefined) : Promise.resolve(jsonResponse(200, EMPTY_ACCOUNT))
    }
    return Promise.resolve(url === '/customers/3' ? jsonResponse(200, customer) : jsonResponse(404, {}))
  })
  const inner = fetch
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    if (input === '/pricing-settings' || input === '/api/customer-types') asked.push(input)
    if (input === '/api/customer-types' && types === 'held') return new Promise<Response>(() => undefined)
    if (input === '/api/customer-types' && types === 'fail') return Promise.resolve(jsonResponse(500, { detail: 'boom' }))
    return inner(input, init)
  })
  return asked
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 50))
}

test('the header shows the name, then the type name beside it as plain text, and the phone', async () => {
  stubHeader(TYPED_CUSTOMER, true, TYPES)
  renderFicha('3')

  const type = await screen.findByText('Wholesale')
  expect(type.textContent).toBe('Wholesale')
  expect(type.children).toHaveLength(0)
  expect(screen.getAllByText('Wholesale')).toHaveLength(1)
  expect(nameRow()).toHaveTextContent(/^FEFerWholesale\+54 9 11 5842-3310$/)
})

test('with Customer types off the header shows no type and asks for no Customer types', async () => {
  const asked = stubHeader(TYPED_CUSTOMER, false, TYPES)
  renderFicha('3')

  await screen.findByText('+54 9 11 5842-3310')
  await waitFor(() => expect(asked).toContain('/pricing-settings'))
  await settle()
  expect(screen.queryByText('Wholesale')).not.toBeInTheDocument()
  expect(asked).not.toContain('/api/customer-types')
})

test('a Customer with no type asks for no Customer types even with the switch on', async () => {
  const asked = stubHeader({ ...TYPED_CUSTOMER, customer_type_id: null }, true, TYPES)
  renderFicha('3')

  await screen.findByText('+54 9 11 5842-3310')
  await waitFor(() => expect(asked).toContain('/pricing-settings'))
  await settle()
  expect(screen.queryByText('Wholesale')).not.toBeInTheDocument()
  expect(asked).not.toContain('/api/customer-types')
})

test('while the types are still loading the header shows no type and no placeholder', async () => {
  const asked = stubHeader(TYPED_CUSTOMER, true, 'held')
  renderFicha('3')

  await screen.findByText('+54 9 11 5842-3310')
  await waitFor(() => expect(asked).toContain('/api/customer-types'))
  expect(nameRow()).toHaveTextContent(/^FEFer\+54 9 11 5842-3310$/)
})

test('when the types read fails the header shows no type and no error text', async () => {
  const asked = stubHeader(TYPED_CUSTOMER, true, 'fail')
  renderFicha('3')

  await screen.findByText('+54 9 11 5842-3310')
  await waitFor(() => expect(asked).toContain('/api/customer-types'))
  await settle()
  expect(nameRow()).toHaveTextContent(/^FEFer\+54 9 11 5842-3310$/)
  expect(screen.queryByText(ERROR_GENERICO_MENSAJE)).not.toBeInTheDocument()
})

test('a type id that matches no type shows no type', async () => {
  const asked = stubHeader({ ...TYPED_CUSTOMER, customer_type_id: 99 }, true, TYPES)
  renderFicha('3')

  await screen.findByText('+54 9 11 5842-3310')
  await waitFor(() => expect(asked).toContain('/api/customer-types'))
  await settle()
  expect(screen.queryByText('Wholesale')).not.toBeInTheDocument()
  expect(nameRow()).toHaveTextContent(/^FEFer\+54 9 11 5842-3310$/)
})

test('the name and the phone show while the account read is still held', async () => {
  stubHeader(TYPED_CUSTOMER, true, TYPES, true)
  renderFicha('3')

  expect(await screen.findByText('+54 9 11 5842-3310')).toBeInTheDocument()
  expect(nameRow()).toHaveTextContent('Fer')
  expect(screen.queryByRole('link', { name: 'Record payment' })).not.toBeInTheDocument()
})

test('a loaded header is not a link or a button, hides its avatar, and holds the one return-to-place target', async () => {
  stubHeader(TYPED_CUSTOMER, true, TYPES)
  renderFicha('3')

  await screen.findByText('Wholesale')
  const target = nameRow().querySelectorAll('[data-place="card-heading"]')
  expect(target).toHaveLength(1)
  expect(target[0]).toHaveTextContent(/^Fer$/)
  expect(target[0]).toHaveAttribute('tabindex', '-1')
  expect(nameRow().querySelectorAll('[aria-hidden="true"]')).toHaveLength(1)
  expect(nameRow().querySelector('[aria-hidden="true"]')).toHaveTextContent('FE')
})

function networkFailure(): Promise<Response> {
  return Promise.reject(new TypeError('Failed to fetch'))
}

function accountRegion(): HTMLElement {
  return screen.getByRole('region', { name: CUSTOMERS_TEXT.accountHeading })
}

function expectBalanceAndNewSale(): void {
  expect(screen.getByText('$ 11.000')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'New sale to Ana' })).toBeInTheDocument()
}

test('an account read that fails with no network says so under the Account heading, and the balance and New sale stay', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': networkFailure,
    }),
  )
  renderFicha('1')

  expect(await screen.findByText(SIN_CONEXION_MENSAJE)).toBeInTheDocument()
  expect(within(accountRegion()).getByText(SIN_CONEXION_MENSAJE)).toBeInTheDocument()
  expect(screen.queryByText(ERROR_GENERICO_MENSAJE)).not.toBeInTheDocument()
  expectBalanceAndNewSale()
})

test('an account read that answers 500 shows the generic error under the Account heading, and the balance and New sale stay', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': () => jsonResponse(500, {}),
    }),
  )
  renderFicha('1')

  await screen.findByRole('link', { name: 'New sale to Ana' })
  expect(await within(accountRegion()).findByText(ERROR_GENERICO_MENSAJE)).toBeInTheDocument()
  expect(screen.queryByText(SIN_CONEXION_MENSAJE)).not.toBeInTheDocument()
  expectBalanceAndNewSale()
})

/** The app reads again when its window is focused: the customer and the account, both. */
function readAgain(): void {
  act(() => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
  })
}

/** `GET /customers/1` answers Ana every time; the account answers with whatever `answer.account` holds then. */
function stubAccount(first: () => Response | Promise<Response>): { account: () => Response | Promise<Response> } {
  const answer = { account: first }
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': () => answer.account(),
    }),
  )
  return answer
}

function expectNoAccountNotice(): void {
  expect(screen.queryByText(SIN_CONEXION_MENSAJE)).not.toBeInTheDocument()
  expect(screen.queryByText(ERROR_GENERICO_MENSAJE)).not.toBeInTheDocument()
}

test('a cached empty account says nothing until a read of it fails, and the notice leaves when rows arrive', async () => {
  let emptyReads = 0
  const answer = stubAccount(() => {
    emptyReads += 1
    return jsonResponse(200, EMPTY_ACCOUNT)
  })
  renderFicha('1')

  await screen.findByRole('link', { name: 'New sale to Ana' })
  await waitFor(() => expect(emptyReads).toBe(1))
  await act(async () => undefined)
  expectNoAccountNotice()

  answer.account = () => jsonResponse(500, {})
  readAgain()
  expect(await within(accountRegion()).findByText(ERROR_GENERICO_MENSAJE)).toBeInTheDocument()

  let release: ((response: Response) => void) | undefined
  answer.account = () => new Promise<Response>((resolve) => (release = resolve))
  readAgain()
  await waitFor(() => expect(release).toBeDefined())
  await act(async () => release?.(jsonResponse(200, OWING_ACCOUNT)))

  expect(await within(accountRegion()).findByText('Left owing')).toBeInTheDocument()
  expectNoAccountNotice()
})

test('a first account read that failed is replaced by the rows when a later read succeeds', async () => {
  const answer = stubAccount(networkFailure)
  renderFicha('1')
  expect(await screen.findByText(SIN_CONEXION_MENSAJE)).toBeInTheDocument()

  answer.account = () => jsonResponse(200, OWING_ACCOUNT)
  readAgain()

  expect(await within(accountRegion()).findByText('Left owing')).toBeInTheDocument()
  expectNoAccountNotice()
})

// The card's markers: which Account row is which (`data-account-row`, the shared key) and
// whether the card has settled (`data-account-settled`, on its root).

function accountRow(key: string): HTMLElement {
  const row = document.querySelector<HTMLElement>(`[data-account-row="${key}"]`)
  if (row === null) throw new Error(`the card draws no account row ${key}`)
  return row
}

test('each account row carries the key of its Sale or Payment', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': () => jsonResponse(200, accountFixture),
    }),
  )
  renderFicha('1')

  await screen.findByText('Sale #3')
  expect(accountRow(accountRowKey({ kind: 'sale', id: 10 }))).toHaveTextContent('Sale #3')
  expect(accountRow(accountRowKey({ kind: 'payment', id: 5 }))).toHaveTextContent('Payment · Cash')
  expect(accountRow(accountRowKey({ kind: 'payment', id: 6 }))).toHaveTextContent('Payment · Transfer')
})

function heldResponse(): { response: Promise<Response>; answer: (response: Response) => void } {
  let answer: (response: Response) => void = () => undefined
  const response = new Promise<Response>((resolve) => {
    answer = resolve
  })
  return { response, answer: (value) => answer(value) }
}

test('the card says it has settled only once both the Customer and the account have answered', async () => {
  const customer = heldResponse()
  const account = heldResponse()
  api.mockImplementation((input) => {
    const url = typeof input === 'string' ? input : input.toString()
    return url === '/customers/1/account' ? account.response : customer.response
  })
  renderFicha('1')

  // The Customer read is in flight.
  expect(await screen.findByRole('progressbar')).toBeInTheDocument()
  expect(screen.getByRole('main')).not.toHaveAttribute('data-account-settled')

  // The Customer has answered and the account read is in flight.
  customer.answer(jsonResponse(200, OWING_CUSTOMER))
  await screen.findByRole('link', { name: 'Record payment' })
  await settle()
  expect(screen.getByRole('main')).not.toHaveAttribute('data-account-settled')

  account.answer(jsonResponse(200, OWING_ACCOUNT))
  await waitFor(() => expect(screen.getByRole('main')).toHaveAttribute('data-account-settled', ''))
})

test('the card has not settled while the Customer is being read again, though its account has answered', async () => {
  const again = heldResponse()
  let customerReads = 0
  api.mockImplementation((input, init) => {
    const url = typeof input === 'string' ? input : input.toString()
    if (url === '/customers/1/account') return Promise.resolve(jsonResponse(200, OWING_ACCOUNT))
    if (url !== '/customers/1' || (init?.method ?? 'GET') !== 'GET') return Promise.resolve(jsonResponse(404, {}))
    customerReads += 1
    return customerReads === 1 ? Promise.resolve(jsonResponse(200, OWING_CUSTOMER)) : again.response
  })
  const { queryClient } = renderFichaWithClient('1')

  await waitFor(() => expect(screen.getByRole('main')).toHaveAttribute('data-account-settled', ''))

  act(() => {
    void queryClient.invalidateQueries({ queryKey: keys.customer('1'), exact: true })
  })
  await waitFor(() => expect(screen.getByRole('main')).not.toHaveAttribute('data-account-settled'))

  again.answer(jsonResponse(200, OWING_CUSTOMER))
  await waitFor(() => expect(screen.getByRole('main')).toHaveAttribute('data-account-settled', ''))
})

test('a failed account read counts as answered', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': () => jsonResponse(500, {}),
    }),
  )
  renderFicha('1')

  await waitFor(() => expect(screen.getByRole('main')).toHaveAttribute('data-account-settled', ''))
})

// A Sale row opens its Sale (GH-2061): one row of each kind of Sale, and a Payment.
const EVERY_KIND_ACCOUNT = {
  balance: 11000,
  owing_since: '2026-09-14',
  standing: 'owes',
  age_days: 10,
  still_owing: [],
  rows: [
    {
      kind: 'sale',
      date: '2026-09-10',
      running_balance: 0,
      standing: 'settled',
      number: 1,
      sale: { id: 8, total: 4000, how_paid: 'paid', payment_method: { id: 1, name: 'Cash', icon: 'banknote' } },
    },
    {
      kind: 'sale',
      date: '2026-09-12',
      running_balance: 0,
      standing: 'settled',
      number: 2,
      sale: { id: 9, total: 0, how_paid: 'none', payment_method: null },
    },
    ...OWING_ACCOUNT.rows,
    {
      kind: 'payment',
      date: '2026-09-20',
      running_balance: 8000,
      standing: 'owes',
      is_partial: true,
      payment: { id: 5, paid_on: '2026-09-20', amount: 3000, payment_method: { id: 1, name: 'Cash', icon: 'banknote' } },
    },
  ],
} satisfies Account

async function renderEveryKind() {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': () => jsonResponse(200, EVERY_KIND_ACCOUNT),
    }),
  )
  const router = renderFicha('1')
  await screen.findByText('Sale #3')
  return router
}

test('each Sale row, paid, left owing or with nothing to pay, links to its own Sale, named by its own text', async () => {
  await renderEveryKind()

  const links = within(accountRegion()).getAllByRole('link')
  const expected: [number, RegExp][] = [
    [10, /^14\/09\s*Sale #3\s*Left owing\s*\$ 11\.000\s*balance \$ 11\.000$/],
    [9, /^12\/09\s*Sale #2\s*Nothing to pay\s*\$ 0\s*balance \$ 0$/],
    [8, /^10\/09\s*Sale #1\s*Paid · Cash\s*\$ 4\.000\s*balance \$ 0$/],
  ]
  expect(links).toHaveLength(expected.length)
  expected.forEach(([id, name], index) => {
    expect(links[index]).toHaveAttribute('href', pathTo(SALE, { id }))
    expect(links[index]).toHaveAccessibleName(name)
    expect(links[index]).not.toHaveAttribute('aria-label')
  })
})

test('a Payment row has no link, and no link holds a button', async () => {
  await renderEveryKind()

  const payment = accountRow(accountRowKey({ kind: 'payment', id: 5 }))
  expect(within(payment).queryByRole('link')).not.toBeInTheDocument()
  expect(within(payment).getByRole('button', { name: 'Delete payment' })).toBeInTheDocument()
  for (const link of within(accountRegion()).getAllByRole('link')) {
    expect(within(link).queryByRole('button')).not.toBeInTheDocument()
  }
})

test('tapping a Sale row opens the Sale with the Account marker and no name in history state', async () => {
  const router = await renderEveryKind()

  await userEvent.click(within(accountRegion()).getByRole('link', { name: /Sale #3/ }))

  expect(router.state.location.pathname).toBe(pathTo(SALE, { id: 10 }))
  expect(router.state.location.state).toEqual(inAppState({ pathname: pathTo(CUSTOMER, { id: 1 }) }, { enteredFrom: 'customer' }))
})

function accountLoading(): HTMLElement | null {
  return within(accountRegion()).queryByRole('progressbar', { name: 'Loading' })
}

test('the Account shows Loading while its first read is pending, and only the failed-read line once it fails', async () => {
  const account = heldResponse()
  stubAccount(() => account.response)
  renderFicha('1')

  await screen.findByRole('link', { name: 'New sale to Ana' })
  expect(accountLoading()).toBeInTheDocument()
  expectNoAccountNotice()

  await act(async () => account.answer(jsonResponse(500, {})))

  expect(await within(accountRegion()).findByText(ERROR_GENERICO_MENSAJE)).toBeInTheDocument()
  expect(accountLoading()).not.toBeInTheDocument()
})

test('the Account shows no Loading while an account it already read is read again', async () => {
  const answer = stubAccount(() => jsonResponse(200, EMPTY_ACCOUNT))
  const { queryClient } = renderFichaWithClient('1')
  await waitFor(() => expect(screen.getByRole('main')).toHaveAttribute('data-account-settled', ''))

  const again = heldResponse()
  answer.account = () => again.response
  act(() => {
    void queryClient.invalidateQueries({ queryKey: keys.customerAccount('1') })
  })
  await waitFor(() => expect(screen.getByRole('main')).not.toHaveAttribute('data-account-settled'))

  expect(accountLoading()).not.toBeInTheDocument()
  await act(async () => again.answer(jsonResponse(200, EMPTY_ACCOUNT)))
})

test('a Customer re-read that fails during the first account read leaves the failed line and no Loading', async () => {
  const account = heldResponse()
  const answer = stubBoth()
  answer.account = () => account.response
  renderFicha('1')
  await screen.findByRole('link', { name: 'New sale to Ana' })

  answer.customer = () => jsonResponse(500, {})
  readAgain()

  expect(await within(accountRegion()).findByText(ERROR_GENERICO_MENSAJE)).toBeInTheDocument()
  expect(accountLoading()).not.toBeInTheDocument()
})

test('the card behind a sheet draws the Account rows with no links', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => jsonResponse(200, OWING_CUSTOMER),
      'GET /customers/1/account': () => jsonResponse(200, EVERY_KIND_ACCOUNT),
    }),
  )
  const router = createMemoryRouter([
    { element: <Flash />, children: [{ path: HOME, element: <CustomerCardBehind customerId="1" /> }] },
  ])
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )

  expect(await screen.findByText('Sale #3')).toBeInTheDocument()
  expect(screen.getByText('Sale #1')).toBeInTheDocument()
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
})

// A failed re-read over a card already shown keeps the card and says so on the Account heading line
// (newest-first.md, "Cuando la cuenta no se puede leer"). jsdom applies no container query, so both
// generic sentences are in the DOM: messages are counted by role, never by sentence.

/** Every failure message on screen: the delete toast is a `status` too and is not one. */
function failureMessages(): HTMLElement[] {
  return [...screen.queryAllByRole('status'), ...screen.queryAllByRole('alert')].filter(
    (element) => element.textContent !== CUSTOMERS_TEXT.paymentDeleted,
  )
}

/** The one message, which is on the heading line: "Account" stays and "running balance" is gone. */
function expectMessageOnTheHeadingLine(kind: 'offline' | 'generic'): void {
  const messages = failureMessages()
  expect(messages).toHaveLength(1)
  const message = messages[0] as HTMLElement
  if (kind === 'offline') {
    expect(message).toHaveAttribute('role', 'status')
    expect(message).toHaveTextContent(new RegExp(`^${SIN_CONEXION_MENSAJE}$`))
  } else {
    expect(message).toHaveAttribute('role', 'alert')
    expect(within(message).getByText(ERROR_GENERICO_MENSAJE)).toBeInTheDocument()
  }
  const heading = screen.getByRole('heading', { name: 'Account' })
  expect(heading.parentElement).toContainElement(message)
  expect(screen.queryByRole('heading', { name: CUSTOMERS_TEXT.accountHeading })).not.toBeInTheDocument()
}

/** The Balance, the account's row and "New sale to <name>" of Ana's card. */
function expectCardKept(): void {
  expect(screen.getByText('Owes you').parentElement).toHaveTextContent('$ 11.000')
  expect(screen.getByText('Left owing')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'New sale to Ana' })).toBeInTheDocument()
}

const FAILED_READS = [
  { title: 'is dropped', fail: networkFailure, kind: 'offline' as const },
  { title: 'answers 500', fail: () => jsonResponse(500, {}), kind: 'generic' as const },
]

test.each(FAILED_READS)(
  'with rows, an account re-read that $title says so on the heading line until a read succeeds',
  async ({ fail, kind }) => {
    const answer = stubAccount(() => jsonResponse(200, OWING_ACCOUNT))
    renderFicha('1')
    await screen.findByText('Left owing')
    expect(failureMessages()).toEqual([])

    answer.account = fail
    readAgain()
    await waitFor(() => expectMessageOnTheHeadingLine(kind))
    expectCardKept()

    const next = heldResponse()
    let asked = 0
    answer.account = () => {
      asked += 1
      return next.response
    }
    readAgain()
    await waitFor(() => expect(asked).toBe(1))
    await act(async () => undefined)
    expectMessageOnTheHeadingLine(kind)

    await act(async () => next.answer(jsonResponse(200, OWING_ACCOUNT)))
    await waitFor(() => expect(failureMessages()).toEqual([]))
    expect(screen.getByRole('heading', { name: CUSTOMERS_TEXT.accountHeading })).toBeInTheDocument()
  },
)

/** Ana's card with both reads answering whatever `answer` holds at the time. */
function stubBoth(account: () => Response = () => jsonResponse(200, OWING_ACCOUNT)) {
  const answer: Record<'customer' | 'account', () => Response | Promise<Response>> = {
    customer: () => jsonResponse(200, OWING_CUSTOMER),
    account,
  }
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/1': () => answer.customer(),
      'GET /customers/1/account': () => answer.account(),
    }),
  )
  return answer
}

test('a Payment deleted with both reloads failing leaves the old Balance, the rows, New sale and one message', async () => {
  const answer = stubBoth(() => jsonResponse(200, accountFixture))
  const base = api.getMockImplementation() as typeof fetch
  api.mockImplementation((input, init) => {
    if (init?.method !== 'DELETE') return base(input, init)
    answer.customer = networkFailure
    answer.account = networkFailure
    return Promise.resolve(new Response(null, { status: 204 }))
  })
  renderFicha('1')
  await screen.findByText('Payment · Cash')

  await userEvent.click(screen.getAllByRole('button', { name: CUSTOMERS_TEXT.deletePayment })[0] as HTMLElement)
  await userEvent.click(screen.getByRole('button', { name: COMMON_TEXT.yesDelete }))

  await waitFor(() => expectMessageOnTheHeadingLine('offline'))
  expect(screen.getByText('Owes you').parentElement).toHaveTextContent('$ 11.000')
  expect(screen.getByText('Payment · Cash')).toBeInTheDocument()
  expect(screen.getByText('Payment · Transfer')).toBeInTheDocument()
  expect(screen.getByText('Sale #3')).toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: CUSTOMERS_TEXT.deletePayment })).toHaveLength(2)
  expect(screen.getByRole('link', { name: 'New sale to Ana' })).toBeInTheDocument()
})

test.each(FAILED_READS)(
  'with rows, a Customer re-read alone that $title keeps the card and says so on the heading line',
  async ({ fail, kind }) => {
    const answer = stubBoth()
    renderFicha('1')
    await screen.findByText('Left owing')

    answer.customer = fail
    readAgain()

    await waitFor(() => expectMessageOnTheHeadingLine(kind))
    expectCardKept()
  },
)

test.each(FAILED_READS)(
  'with no rows, a Customer re-read that $title keeps the card and says so once under the heading',
  async ({ fail, kind }) => {
    const answer = stubBoth(() => jsonResponse(200, EMPTY_ACCOUNT))
    const { queryClient } = renderFichaWithClient('1')
    await waitFor(() => expect(queryClient.getQueryData(keys.customerAccount('1'))).toBeDefined())

    answer.customer = fail
    readAgain()

    await waitFor(() => expect(failureMessages()).toHaveLength(1))
    const text = kind === 'offline' ? SIN_CONEXION_MENSAJE : ERROR_GENERICO_MENSAJE
    expect(within(accountRegion()).getByText(text)).toBeInTheDocument()
    // Under the heading, not on its line.
    const headingLine = screen.getByRole('heading', { name: CUSTOMERS_TEXT.accountHeading }).parentElement
    expect(headingLine).not.toContainElement(failureMessages()[0] as HTMLElement)
    expect(within(accountRegion()).queryByText('apostrophe needs a connection.') !== null).toBe(kind === 'offline')
    expect(screen.getByRole('link', { name: 'New sale to Ana' })).toBeInTheDocument()
  },
)

test.each([
  { account: FAILED_READS[1], customer: FAILED_READS[0] },
  { account: FAILED_READS[0], customer: FAILED_READS[1] },
])('when both re-reads fail differently, the account read $account.title is the one said', async ({ account, customer }) => {
  const answer = stubBoth()
  const { queryClient } = renderFichaWithClient('1')
  await screen.findByText('Left owing')

  answer.account = account!.fail
  answer.customer = customer!.fail
  readAgain()

  await waitFor(() => {
    expect(queryClient.getQueryState(keys.customer('1'))?.error).toBeTruthy()
    expectMessageOnTheHeadingLine(account!.kind)
  })
})

test('a gone answer to a Customer re-read replaces the card already shown', async () => {
  const answer = stubBoth()
  renderFicha('1')
  await screen.findByText('Left owing')

  answer.customer = () => jsonResponse(404, { detail: 'no such customer', code: 'customer.not_found' })
  readAgain()

  expect(await screen.findByText('That is gone.')).toBeInTheDocument()
  expect(screen.queryByText('Left owing')).not.toBeInTheDocument()
})

test('a re-read that fails behind the delete dialog leaves the dialog and its focused button in place', async () => {
  const answer = stubBoth(() => jsonResponse(200, accountFixture))
  renderFicha('1')
  await screen.findByText('Payment · Cash')
  await userEvent.click(screen.getAllByRole('button', { name: CUSTOMERS_TEXT.deletePayment })[0] as HTMLElement)
  const dialog = screen.getByRole('alertdialog')
  const focused = document.activeElement
  expect(dialog).toContainElement(focused as HTMLElement)

  answer.customer = networkFailure
  answer.account = networkFailure
  readAgain()
  await waitFor(() => expect(failureMessages()).toHaveLength(1))

  expect(screen.getByRole('alertdialog')).toBe(dialog)
  expect(document.activeElement).toBe(focused)
})

/** The card under the real `GatedLayout`, whose `me` read answers whatever `answer.me` holds. */
function renderGatedFicha() {
  const answer = stubBoth()
  const me = { answer: (): Response | Promise<Response> => jsonResponse(200, ME) }
  const card = api.getMockImplementation() as typeof fetch
  api.mockImplementation((input, init) => (input === '/auth/me' ? Promise.resolve(me.answer()) : card(input, init)))
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(
    [{ element: <GatedLayout />, children: [{ path: CUSTOMER, element: <ClienteFicha /> }] }],
    { initialEntries: [pathTo(CUSTOMER, { id: 1 })] },
  )
  render(
    <QueryClientProvider client={queryClient}>
      <SheetRouterProvider router={router}>
        <RouterProvider router={router} />
      </SheetRouterProvider>
    </QueryClientProvider>,
  )
  return { answer, me, queryClient }
}

test('on return to the app with me, the Customer and the account all failing, the card stays with one message', async () => {
  const { answer, me, queryClient } = renderGatedFicha()
  await screen.findByText('Left owing')

  me.answer = networkFailure
  answer.customer = networkFailure
  answer.account = networkFailure
  readAgain()

  await waitFor(() => {
    expect(queryClient.getQueryState(keys.me())?.error).toBeTruthy()
    expectMessageOnTheHeadingLine('offline')
  })
  expectCardKept()
})

test('a failed re-read of me alone says nothing on the card', async () => {
  const { me, queryClient } = renderGatedFicha()
  await screen.findByText('Left owing')

  me.answer = () => jsonResponse(500, {})
  readAgain()
  await waitFor(() => expect(queryClient.getQueryState(keys.me())?.error).toBeTruthy())
  await act(async () => undefined)

  expect(failureMessages()).toEqual([])
  expectCardKept()
})

test('the card behind Edit customer says nothing when its reads fail', async () => {
  const answer = stubBoth()
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MoneyFormatProvider format={ME.money}>
        <CustomerCardBehind customerId="1" />
      </MoneyFormatProvider>
    </QueryClientProvider>,
  )
  await screen.findByText('Left owing')

  answer.customer = () => jsonResponse(500, {})
  answer.account = networkFailure
  readAgain()
  await waitFor(() => expect(queryClient.getQueryState(keys.customerAccount('1'))?.error).toBeTruthy())
  await waitFor(() => expect(queryClient.getQueryState(keys.customer('1'))?.error).toBeTruthy())
  await act(async () => undefined)

  expect(failureMessages()).toEqual([])
  expect(screen.getByText(CUSTOMERS_TEXT.accountHeading)).toBeInTheDocument()
  expect(screen.getByText('Left owing')).toBeInTheDocument()
})

// The marker the phone's stylesheet raises the floating notices by (`app.css`): jsdom has no layout,
// so what is checked here is which states carry it. The overlap itself is measured in a browser.
const PINNED_FOOTER_MARKER = 'pantalla--pinned-footer'

test.each([
  ['while loading', () => new Promise<Response>(() => undefined), () => screen.findByRole('progressbar')],
  ['offline', () => Promise.reject(new TypeError('Failed to fetch')), () => screen.findByText(SIN_CONEXION_MENSAJE)],
  ['on a generic error', () => jsonResponse(500, {}), () => screen.findByText(ERROR_GENERICO_MENSAJE)],
  ['once loaded', () => jsonResponse(200, SETTLED_CUSTOMER), () => screen.findByRole('link', { name: 'New sale to Fer' })],
])('the card says it has a pinned footer %s', async (_, customer, drawn) => {
  api.mockImplementation(
    dispatchFetch({ 'GET /customers/3': customer, 'GET /customers/3/account': () => jsonResponse(200, EMPTY_ACCOUNT) }),
  )
  renderFicha('3')

  await drawn()
  expect(screen.getByRole('main')).toHaveClass(PINNED_FOOTER_MARKER)
})

test('the gone screen does not say it has a pinned footer: it draws none', async () => {
  api.mockResolvedValue(jsonResponse(404, { detail: 'no such customer', code: 'customer.not_found' }))
  renderFicha('999')

  await screen.findByText('That is gone.')
  expect(screen.getByRole('main')).not.toHaveClass(PINNED_FOOTER_MARKER)
})

test('the card behind a sheet does not say it has a pinned footer: it draws none', async () => {
  api.mockImplementation(
    dispatchFetch({
      'GET /customers/3': () => jsonResponse(200, SETTLED_CUSTOMER),
      'GET /customers/3/account': () => jsonResponse(200, EMPTY_ACCOUNT),
    }),
  )
  const { container } = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MoneyFormatProvider format={ME.money}>
        <CustomerCardBehind customerId="3" />
      </MoneyFormatProvider>
    </QueryClientProvider>,
  )

  await screen.findByText('Fer')
  expect(container.firstElementChild).not.toHaveClass(PINNED_FOOTER_MARKER)
})
