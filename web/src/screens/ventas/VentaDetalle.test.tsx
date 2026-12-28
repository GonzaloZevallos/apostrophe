/**
 * `VentaDetalle` at the screen seam (CODING_STANDARDS §10): Testing Library,
 * `fetch` faked. Everything shown comes from the API's own answer (docs/adr/0011;
 * plan, invariants), never a preview; Deshacer only shows up right after a save,
 * through `feedback.ts`'s closed set, and clears itself from history state once
 * read (plan, invariants).
 *
 * The sale `GET /sales/{id}` answers with is `fixtures/sale-detail.json` itself
 * (plan, "Fixtures": the front's `fetch` fakes import the same files the backend
 * checks its real answers against), with per-test overrides only where a test's
 * own point needs a field the fixture's one example does not carry (a note, a
 * VIP customer, no customer at all).
 */

import { CUSTOMER, SALE as SALE_ROUTE, SALES, pathTo } from '../../routes'
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { createMemoryRouter, Outlet, RouterProvider, useLocation } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import SALE from '../../api/fixtures/sale-detail.json'
import { keys } from '../../api/keys'
import type { Me } from '../../api/me'
import Notice from '../../components/Notice'
import { readFeedback, saleJustSaved } from '../../components/feedback'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { flashLayoutRoute } from '../../test/flashLayoutRoute'
import VentaDetalle from './VentaDetalle'
import { formatWeekdayDay } from '../../format/dates'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { FROM_ACCOUNT } from '../../sales/accountEntry'
import Shell from '../../shell/Shell'
import { SHOWN_EN } from '../../test/shownLanguage'
import { PHONE_COUNTRIES } from '../stubFetchWithSettings'

/** Stands in for the real `Ventas` screen, just enough to show what `VentaDetalle`
 * navigated back with (plan, invariants: history state is only ever read through
 * `feedback.ts`), without pulling the whole list screen into this test. */
function VentasProbe() {
  const location = useLocation()
  const feedback = readFeedback(location.state)
  return (
    <span>
      lista de ventas
      {feedback !== null && <Notice {...feedback} />}
    </span>
  )
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** `DELETE /sales/{id}`'s own answer (ADR-0009): the grams the sale gave back. */
const DELETED = { returned: [{ product_id: 2, quantity: 3.5 }] }

function renderDetalle(initialState?: unknown) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  // A data router, with its handle given to the sheet stack: Assign customer's sheet is a
  // history entry (ADR-0027) and its depth is read from the router's own state.
  const router = createMemoryRouter(
    [
      flashLayoutRoute([
        { path: SALES, element: <VentasProbe /> },
        { path: SALE_ROUTE, element: <VentaDetalle /> },
      ]),
    ],
    { initialEntries: [{ pathname: pathTo(SALE_ROUTE, { id: 10 }), state: initialState }] },
  )
  // StrictMode, as `main.tsx` runs the app: every effect is set up, cleaned up and set up again.
  render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>
          <SheetRouterProvider router={router}>
            <RouterProvider router={router} />
          </SheetRouterProvider>
        </MoneyFormatProvider>
      </QueryClientProvider>
    </StrictMode>,
  )
  return { router, queryClient }
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  vi.unstubAllGlobals()
  onlineManager.setOnline(true)
  Reflect.deleteProperty(navigator, 'share')
  Reflect.deleteProperty(navigator, 'clipboard')
  Reflect.deleteProperty(window, 'isSecureContext')
})

test('shows each line with its quantity with its unit and price with no unit, shipping, the note and the Total, all from the API', async () => {
  // The fixture's one example owes and carries no note: this test's own point is that every one of
  // these fields renders, so it overrides just those, keeping everything else as the real answer's shape.
  vi.mocked(fetch).mockResolvedValue(
    jsonResponse(200, { ...SALE, note: 'Entregar a la tarde', payment_state: 'paid', still_owed: 0 }),
  )
  renderDetalle()

  expect(await screen.findByRole('heading', { level: 1, name: 'Sale #2' })).toBeInTheDocument()
  const detail = screen.getByRole('region', { name: 'Detail' })
  const line = within(detail).getByRole('listitem')
  expect(line).toHaveTextContent('3,5 g ×')
  expect(line).toHaveTextContent('Flor A')
  expect(line).toHaveTextContent('· $ 3.000')
  expect(line).toHaveTextContent('$ 10.500')
  expect(detail.textContent).not.toMatch(/per gram/)
  expect(within(detail).getByText('$ 500')).toBeInTheDocument()
  expect(within(detail).getByText('$ 11.000')).toBeInTheDocument()
  expect(within(detail).getByText('Entregar a la tarde')).toBeInTheDocument()
  // The old summary line and the big total are gone.
  expect(screen.queryByText(/·.*Ana Pérez/)).not.toBeInTheDocument()
  expect(screen.getAllByText('$ 11.000')).toHaveLength(1)
})

test('reads in order: Sale #N, what is owed, its sentence, the customer, the lines, the Total', async () => {
  vi.mocked(fetch).mockResolvedValue(jsonResponse(200, SALE))
  renderDetalle()

  const title = await screen.findByRole('heading', { level: 1, name: 'Sale #2' })
  const nodes = [
    title,
    screen.getAllByText('$ 11.000')[0] as HTMLElement,
    screen.getByText('owed · nothing covered yet'),
    screen.getByText('Ana Pérez'),
    screen.getByText('Flor A'),
    screen.getByText('Total'),
  ]
  nodes.slice(1).forEach((node, index) => {
    const previous = nodes[index] as HTMLElement
    expect(previous.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})

test('a paid sale with a method shows "Paid · <method>" on the detail', async () => {
  vi.mocked(fetch).mockResolvedValue(
    jsonResponse(200, {
      ...SALE,
      payment_state: 'paid',
      still_owed: 0,
      payment_method: { id: 3, name: 'Transferencia', icon: 'banco' },
    }),
  )
  renderDetalle()

  expect(
    await screen.findByText((_, element) => element?.textContent === 'Paid · Transferencia' && element.children.length === 1),
  ).toBeInTheDocument()
})

test('shows the skeleton while the sale is pending, then the sale in its place', async () => {
  let resolveSale: (response: Response) => void = () => {
    throw new Error('fetch was never called')
  }
  const pending = new Promise<Response>((resolve) => {
    resolveSale = resolve
  })
  // The first call is held; every later call gets its own Response, since a body reads once.
  vi.mocked(fetch).mockImplementationOnce(() => pending)
  vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse(200, SALE)))
  renderDetalle()

  expect(await screen.findByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
  expect(screen.queryByText('Sale #2')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Void' })).not.toBeInTheDocument()
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch).toHaveBeenCalledWith('/sales/10', expect.objectContaining({ method: 'GET' }))

  resolveSale(jsonResponse(200, SALE))

  expect(await screen.findByText('Sale #2')).toBeInTheDocument()
  expect(screen.getAllByText('$ 11.000').length).toBeGreaterThan(0)
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
})

test('while the detail loads the title is empty and nothing reads like a Sale number', async () => {
  vi.mocked(fetch).mockReturnValue(new Promise<Response>(() => undefined))
  renderDetalle()

  expect(await screen.findByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
  const main = screen.getByRole('main')
  const body = main.firstElementChild as HTMLElement
  expect(main).toHaveAttribute('aria-busy', 'true')
  expect(body).not.toHaveAttribute('aria-busy')
  expect(body.querySelector('.encabezado__titulo')).toBeEmptyDOMElement()
  expect(main.textContent ?? '').not.toMatch(/#|[0-9]|Sale/)
})

test('the title is the Sale number as a heading naming its group, never a link', async () => {
  vi.mocked(fetch).mockResolvedValue(jsonResponse(200, { ...SALE, number: 77 }))
  renderDetalle()

  const title = await screen.findByRole('heading', { level: 1, name: 'Sale #77' })
  expect(title.closest('button, a')).toBeNull()
  expect(screen.getByRole('group', { name: 'Sale #77' })).toContainElement(title)
  expect(screen.getByText(formatWeekdayDay('2026-09-14', 'en'))).toBeInTheDocument()
  expect(screen.queryByText('Sale #10')).not.toBeInTheDocument() // the id (10) is never shown as the number.
})

test('a sale with no customer shows "No customer" and an Assign customer button', async () => {
  vi.mocked(fetch).mockResolvedValue(
    jsonResponse(200, { ...SALE, customer: null, payment_state: null, still_owed: null }),
  )
  renderDetalle()

  expect(await screen.findByText('No customer')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Assign customer' })).toBeEnabled()
})

test.each([
  ['paid', 0, 'Paid'],
  ['unpaid', 11000, 'owed · nothing covered yet'],
] as const)('the payment block reads %s as "%s"', async (paymentState, stillOwed, words) => {
  vi.mocked(fetch).mockResolvedValue(
    jsonResponse(200, { ...SALE, payment_state: paymentState, still_owed: stillOwed }),
  )
  renderDetalle()

  expect(await screen.findByText(words)).toBeInTheDocument()
})

test('a gone sale shows the plain gone-detail state, never the generic retry', async () => {
  vi.mocked(fetch).mockResolvedValue(jsonResponse(404, { code: 'sale.not_found' }))
  renderDetalle()

  expect(await screen.findByText('That is gone.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Back to Sales' })).toHaveAttribute('href', SALES)
})

test('Void shows on every sale: a settled one, one with no customer and one with a customer owing', async () => {
  for (const sale of [{ ...SALE, payment_state: 'paid' }, { ...SALE, customer: null }, SALE]) {
    vi.mocked(fetch).mockResolvedValue(jsonResponse(200, sale))
    renderDetalle()
    await screen.findByText('Sale #2')
    expect(screen.getByRole('button', { name: 'Void' })).toBeVisible()
    cleanup()
  }
})

test('Void asks "Antes de borrar" naming the date, the amount and the grams returning to stock, then deletes on "Yes, void" and returns to Ventas with the plain toast', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(200, SALE))
  vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(200, SALE))
  vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(200, DELETED))
  renderDetalle()
  await screen.findByText('Sale #2')

  await userEvent.click(screen.getByRole('button', { name: 'Void' }))
  expect(
    await screen.findByText('Delete the sale of $ 11.000 from 14/09? 3,5 g go back to stock.'),
  ).toBeInTheDocument()
  expect(screen.getByText("This can't be undone.")).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'No, keep it' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Yes, delete it' })).not.toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Yes, void' }))

  await waitFor(() =>
    expect(fetch).toHaveBeenCalledWith('/sales/10', expect.objectContaining({ method: 'DELETE' })),
  )
  expect(await screen.findByText('lista de ventas')).toBeInTheDocument()
  expect(await screen.findByText('Sale deleted')).toBeInTheDocument()
})

test('"No, keep it" closes the void confirmation and keeps the sale', async () => {
  // A body reads once, and the Void read is a second GET.
  vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse(200, SALE)))
  renderDetalle()
  await screen.findByText('Sale #2')

  await userEvent.click(screen.getByRole('button', { name: 'Void' }))
  await userEvent.click(await screen.findByRole('button', { name: 'No, keep it' }))

  expect(
    screen.queryByText('Delete the sale of $ 11.000 from 14/09? 3,5 g go back to stock.'),
  ).not.toBeInTheDocument()
  expect(fetch).toHaveBeenCalledTimes(2)
})

test('right after a save, Deshacer deletes the sale with no confirmation and shows that its stock goes back', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(200, SALE))
  vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(200, DELETED))
  renderDetalle(saleJustSaved())
  await screen.findByText('Sale #2')

  expect(screen.getByText('Sale saved')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Undo' }))

  await waitFor(() =>
    expect(fetch).toHaveBeenCalledWith('/sales/10', expect.objectContaining({ method: 'DELETE' })),
  )
  expect(await screen.findByText('lista de ventas')).toBeInTheDocument()
  expect(
    screen.getByText('Sale deleted · its stock goes back'),
  ).toBeInTheDocument()
})

test('Deshacer on a sale with lines in kilogram, unit and gram shows the same notice, naming no measure', async () => {
  const line = SALE.lines[0] as (typeof SALE.lines)[number]
  const mixed = {
    ...SALE,
    lines: [
      { ...line, product_id: 1, product_name: 'Flor K', unit: 'kilogram' },
      { ...line, product_id: 2, product_name: 'Flor U', unit: 'unit' },
      { ...line, product_id: 3, product_name: 'Flor G', unit: 'gram' },
    ],
  }
  vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(200, mixed))
  vi.mocked(fetch).mockResolvedValueOnce(
    jsonResponse(200, {
      returned: [
        { product_id: 1, quantity: 2 },
        { product_id: 2, quantity: 4 },
        { product_id: 3, quantity: 3.5 },
      ],
    }),
  )
  renderDetalle(saleJustSaved())
  await screen.findByText('Sale #2')

  await userEvent.click(screen.getByRole('button', { name: 'Undo' }))

  expect(await screen.findByText('lista de ventas')).toBeInTheDocument()
  expect(screen.getByText('Sale deleted · its stock goes back')).toBeInTheDocument()
})

test('opening the detail without the just-saved marker never shows Deshacer', async () => {
  vi.mocked(fetch).mockResolvedValue(jsonResponse(200, SALE))
  renderDetalle()
  await screen.findByText('Sale #2')

  expect(screen.queryByText('Sale saved')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
})

test('a sale already gone when deleted shows the gone notice and returns to Ventas', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(200, SALE))
  vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(200, SALE))
  vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(404, { code: 'sale.not_found' }))
  renderDetalle()
  await screen.findByText('Sale #2')

  await userEvent.click(screen.getByRole('button', { name: 'Void' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Yes, void' }))

  expect(await screen.findByText('That is gone. The list is up to date.')).toBeInTheDocument()
})

test('a sale with a customer already never shows Assign customer', async () => {
  vi.mocked(fetch).mockResolvedValue(jsonResponse(200, SALE))
  renderDetalle()
  await screen.findByText('Sale #2')

  expect(screen.queryByRole('button', { name: 'Assign customer' })).not.toBeInTheDocument()
})

const NICO_SEARCH_RESULT = { id: 5, name: 'Nico', phone: '1111', phone_display: '1111', vip: true }
const NICO = { id: 5, name: 'Nico', vip: true }

/** Dispatches on method and path instead of call order: the sheet's own search
 * fires on every mount and keystroke, interleaved with whatever this screen's own
 * mutation fires, so a plain FIFO queue of `mockResolvedValueOnce` cannot tell
 * them apart reliably. */
function dispatchFetch(
  responses: Record<string, () => Response | Promise<Response>>,
): (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> {
  return (input, init) => {
    const url = typeof input === 'string' ? input : input.toString()
    const method = init?.method ?? 'GET'
    const key = `${method} ${url}`
    const makeResponse = responses[key]
    return Promise.resolve(makeResponse === undefined ? jsonResponse(200, []) : makeResponse())
  }
}

test('Assign customer opens the "Pick a customer" sheet without "No customer"; choosing a customer assigns it and shows the toast', async () => {
  let assigned = false
  vi.mocked(fetch).mockImplementation(
    dispatchFetch({
      'GET /sales/10': () =>
        jsonResponse(200, assigned ? { ...SALE, customer: NICO } : { ...SALE, customer: null }),
      'GET /customers?q=Nico': () => jsonResponse(200, [NICO_SEARCH_RESULT]),
      'PUT /sales/10/customer': () => {
        assigned = true
        return jsonResponse(200, { ...SALE, customer: NICO })
      },
    }),
  )
  renderDetalle()
  await screen.findByText('No customer')

  await userEvent.click(screen.getByRole('button', { name: 'Assign customer' }))
  expect(screen.getByText('Pick a customer')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'No customer' })).not.toBeInTheDocument()

  fireEvent.change(screen.getByPlaceholderText('Phone or name'), { target: { value: 'Nico' } })
  await userEvent.click(await screen.findByText('Nico'))

  await waitFor(() =>
    expect(fetch).toHaveBeenCalledWith(
      '/sales/10/customer',
      expect.objectContaining({ method: 'PUT' }),
    ),
  )
  expect(await screen.findByText('Customer assigned')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Assign customer' })).not.toBeInTheDocument()
})

test('"Pick a customer" has a search field whose Clear empties it, keeps the sheet open with focus in it and assigns nobody', async () => {
  vi.mocked(fetch).mockImplementation(
    dispatchFetch({
      'GET /sales/10': () => jsonResponse(200, { ...SALE, customer: null }),
      'GET /customers?q=Nico': () => jsonResponse(200, [NICO_SEARCH_RESULT]),
    }),
  )
  renderDetalle()
  await screen.findByText('No customer')
  await userEvent.click(screen.getByRole('button', { name: 'Assign customer' }))

  const field = screen.getByRole('searchbox', { name: 'Search' })
  expect(field).toHaveAttribute('placeholder', 'Phone or name')
  expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument()
  await userEvent.type(field, 'Nico')
  await screen.findByText('Nico')

  await userEvent.click(screen.getByRole('button', { name: 'Clear' }))

  expect(field).toHaveValue('')
  expect(field).toHaveFocus()
  expect(screen.getByText('Pick a customer')).toBeInTheDocument()
  // The empty search's own list (this fake answers none) replaces the matches.
  await waitFor(() => expect(screen.queryByText('Nico')).not.toBeInTheDocument())
  expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument()
  expect(vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === 'PUT')).toEqual([])
})

test('assigning a customer shows the customer the second GET answers, never the PUT answer written into the cache', async () => {
  // The PUT's `SaleOut` carries no `bill` and no line cost: the screen must wait for the
  // detail read back from `GET /sales/{id}` (ADR-0053) and show nothing of the PUT answer.
  let resolveSecondGet: (response: Response) => void = () => {
    throw new Error('the second GET never started')
  }
  let gets = 0
  const noCustomer = { ...SALE, customer: null, bill: { ...SALE.bill, balance: null } }
  vi.mocked(fetch).mockImplementation((input, init) => {
    const url = typeof input === 'string' ? input : input.toString()
    const method = init?.method ?? 'GET'
    if (method === 'GET' && url === '/sales/10') {
      gets += 1
      if (gets === 1) return Promise.resolve(jsonResponse(200, noCustomer))
      return new Promise<Response>((resolve) => {
        resolveSecondGet = resolve
      })
    }
    if (method === 'GET' && url === '/customers?q=Nico') {
      return Promise.resolve(jsonResponse(200, [NICO_SEARCH_RESULT]))
    }
    if (method === 'PUT' && url === '/sales/10/customer') {
      const { bill: _bill, ...saleOut } = SALE
      return Promise.resolve(
        jsonResponse(200, {
          ...saleOut,
          customer: { id: 5, name: 'From The PUT', vip: false, type_name: null },
        }),
      )
    }
    return Promise.resolve(jsonResponse(200, []))
  })
  renderDetalle()
  await screen.findByText('No customer')

  await userEvent.click(screen.getByRole('button', { name: 'Assign customer' }))
  fireEvent.change(screen.getByPlaceholderText('Phone or name'), { target: { value: 'Nico' } })
  await userEvent.click(await screen.findByText('Nico'))

  await waitFor(() => expect(gets).toBe(2))
  expect(screen.queryByText(/From The PUT/)).not.toBeInTheDocument()
  expect(screen.getByText('No customer')).toBeInTheDocument()
  // The bill is being read again: Assign waits.
  expect(screen.getByRole('button', { name: 'Assign customer' })).toBeDisabled()

  resolveSecondGet(
    jsonResponse(200, { ...SALE, customer: NICO, bill: { ...SALE.bill, balance: 4000 } }),
  )

  expect(await screen.findByText('Nico')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Assign customer' })).not.toBeInTheDocument()
  expect(gets).toBe(2)
})

test('assigning a customer to a sale someone already assigned shows the fixed message and refreshes the detail', async () => {
  let assignedAlready = false
  vi.mocked(fetch).mockImplementation(
    dispatchFetch({
      'GET /sales/10': () =>
        jsonResponse(200, assignedAlready ? SALE : { ...SALE, customer: null }),
      'GET /customers?q=Nico': () => jsonResponse(200, [NICO_SEARCH_RESULT]),
      'PUT /sales/10/customer': () => {
        assignedAlready = true
        return jsonResponse(409, { code: 'sale.customer_already_assigned' })
      },
    }),
  )
  renderDetalle()
  await screen.findByText('No customer')

  await userEvent.click(screen.getByRole('button', { name: 'Assign customer' }))
  fireEvent.change(screen.getByPlaceholderText('Phone or name'), { target: { value: 'Nico' } })
  await userEvent.click(await screen.findByText('Nico'))

  expect(await screen.findByText('This sale already has a customer.')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Assign customer' })).not.toBeInTheDocument())
})

test('assigning to a sale a partner deleted meanwhile shows the gone notice on Ventas', async () => {
  vi.mocked(fetch).mockImplementation(
    dispatchFetch({
      'GET /sales/10': () => jsonResponse(200, { ...SALE, customer: null }),
      'GET /customers?q=Nico': () => jsonResponse(200, [NICO_SEARCH_RESULT]),
      'PUT /sales/10/customer': () => jsonResponse(404, { code: 'sale.not_found' }),
    }),
  )
  renderDetalle()
  await screen.findByText('No customer')

  await userEvent.click(screen.getByRole('button', { name: 'Assign customer' }))
  fireEvent.change(screen.getByPlaceholderText('Phone or name'), { target: { value: 'Nico' } })
  await userEvent.click(await screen.findByText('Nico'))

  expect(await screen.findByText('That is gone. The list is up to date.')).toBeInTheDocument()
})

test('assigning a customer a partner deleted meanwhile shows the gone notice on Ventas', async () => {
  vi.mocked(fetch).mockImplementation(
    dispatchFetch({
      'GET /sales/10': () => jsonResponse(200, { ...SALE, customer: null }),
      'GET /customers?q=Nico': () => jsonResponse(200, [NICO_SEARCH_RESULT]),
      'PUT /sales/10/customer': () => jsonResponse(404, { code: 'sale.customer_not_found' }),
    }),
  )
  renderDetalle()
  await screen.findByText('No customer')

  await userEvent.click(screen.getByRole('button', { name: 'Assign customer' }))
  fireEvent.change(screen.getByPlaceholderText('Phone or name'), { target: { value: 'Nico' } })
  await userEvent.click(await screen.findByText('Nico'))

  expect(await screen.findByText('That is gone. The list is up to date.')).toBeInTheDocument()
})

test('a sale keeps its recorded "VIP" and "bulk" badges while both pricing switches are off', async () => {
  const line = SALE.lines[0]
  const recorded = {
    ...SALE,
    customer: { id: 5, name: 'Ana Pérez', vip: true },
    lines: [
      { ...line, product_id: 2, product_name: 'Flor A', pricing_rule: 'vip' },
      { ...line, product_id: 3, product_name: 'Flor B', pricing_rule: 'bulk' },
    ],
  }
  vi.mocked(fetch).mockImplementation((input) =>
    Promise.resolve(
      input === '/pricing-settings'
        ? jsonResponse(200, { is_bulk_pricing: false, is_vip_customers: false })
        : jsonResponse(200, recorded),
    ),
  )
  renderDetalle()

  expect(await screen.findByText('Sale #2')).toBeInTheDocument()
  expect(screen.getByText('VIP')).toBeInTheDocument()
  expect(screen.getByText('bulk')).toBeInTheDocument()
})

test('a recorded type line shows the type name copied when it was saved', async () => {
  const line = SALE.lines[0]
  const recorded = {
    ...SALE,
    customer: { id: 5, name: 'Ana Pérez', vip: false },
    lines: [{ ...line, pricing_rule: 'type', customer_type_name: 'Mayoristas' }],
  }
  vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse(200, recorded)))
  renderDetalle()

  expect(await screen.findByText('Sale #2')).toBeInTheDocument()
  expect(screen.getByText('Mayoristas')).toBeInTheDocument()
})

/** The no-break space the app puts between a figure and its Unit. */
const NBSP = '\u00A0'

/** The fixture's sale, as the confirmation opens its question (the money formatter also puts a no-break space after the symbol). */
const ASKS = `Delete the sale of $${NBSP}11.000 from 14/09?`

/** Opens the Void confirmation of the fixture's sale, answered with `total_quantity_by_unit` replaced by `figures`
 * (or without the field at all when `figures` is `undefined`), and returns the sentence it asks. */
async function openVoidConfirmation(figures: unknown): Promise<string> {
  const { total_quantity_by_unit: _kept, ...withoutField } = SALE
  const body = figures === undefined ? withoutField : { ...SALE, total_quantity_by_unit: figures }
  vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse(200, body)))
  renderDetalle()
  await screen.findByText('Sale #2')
  await userEvent.click(screen.getByRole('button', { name: 'Void' }))
  const dialog = await screen.findByRole('alertdialog')
  const sentence = within(dialog).getByText(/^Delete the sale of/)
  return sentence.textContent ?? ''
}

test("the Void confirmation names the payment of the Sale read at the tap, not the page's", async () => {
  const paid = (amount: number, method: string) =>
    jsonResponse(200, { ...SALE, void_effect: { on_the_spot: { amount, method }, balance_after: null } })
  vi.mocked(fetch).mockResolvedValueOnce(paid(1000, 'Cash'))
  vi.mocked(fetch).mockResolvedValueOnce(paid(4000, 'Transferencia'))
  renderDetalle()
  await screen.findByText('Sale #2')

  await userEvent.click(screen.getByRole('button', { name: 'Void' }))
  const dialog = await screen.findByRole('alertdialog')

  expect(within(dialog).getByText(`Its payment of $${NBSP}4.000 (Transferencia) is deleted too.`, { normalizer: (text) => text })).toBeVisible()
  expect(within(dialog).queryByText(/\(Cash\)/)).not.toBeInTheDocument()
})

test.each([
  ['kilograms', [{ unit: 'kilogram', quantity: 1.5 }], `1,5${NBSP}kg`],
  ['units', [{ unit: 'unit', quantity: 5 }], `5${NBSP}u`],
  ['grams', [{ unit: 'gram', quantity: 2 }], `2${NBSP}g`],
  [
    'two Units, in server order',
    [
      { unit: 'unit', quantity: 3 },
      { unit: 'kilogram', quantity: 1.5 },
    ],
    `3${NBSP}u · 1,5${NBSP}kg`,
  ],
  [
    'a zero entry next to a real one',
    [
      { unit: 'kilogram', quantity: 0 },
      { unit: 'gram', quantity: 2 },
    ],
    `2${NBSP}g`,
  ],
])('the Void confirmation names what goes back to stock in %s', async (_name, figures, expected) => {
  const sentence = await openVoidConfirmation(figures)

  expect(sentence).toBe(`${ASKS} ${expected} go back to stock.`)
  expect(screen.getByRole('button', { name: 'Yes, void' })).toBeEnabled()
})

test.each([
  ['an empty list', []],
  ['only zeros', [{ unit: 'gram', quantity: 0 }]],
  ['an unreadable figure', [{ unit: 'kilogram', quantity: 1.234 }]],
  ['a string quantity', [{ unit: 'gram', quantity: '2' }]],
  ['the field missing', undefined],
  ['an unknown Unit', [{ unit: 'furlong', quantity: 2 }]],
  ['an unknown Unit next to a readable one', [{ unit: 'gram', quantity: 2 }, { unit: 'constructor', quantity: 1 }]],
  ['a null entry', [null]],
  ['a field that is not a list', { unit: 'gram', quantity: 2 }],
])('the Void confirmation falls back to "Its stock goes back." with %s, and Yes, void stays enabled', async (_name, figures) => {
  const sentence = await openVoidConfirmation(figures)

  expect(sentence).toBe(`${ASKS} Its stock goes back.`)
  expect(screen.getByRole('button', { name: 'Yes, void' })).toBeEnabled()
  expect(screen.getByText("This can't be undone.")).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

// Opened from a Customer's Account. The shell is rendered too: it draws the back arrow that shows
// what the screen declared. The state is written here, as the Account's row links will write it.

const ME: Me = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-03', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }
const CARD = pathTo(CUSTOMER, { id: SALE.customer.id })
const CARD_KEYS = [keys.customer(String(SALE.customer.id)), keys.customerAccount(String(SALE.customer.id))]
const ACCOUNT = { ...FROM_ACCOUNT, from: CARD }
const loaded = (): Promise<Response> => Promise.resolve(jsonResponse(200, SALE))
const goneAnswer = (): Promise<Response> => Promise.resolve(jsonResponse(404, { code: 'sale.not_found' }))
const serverError = (): Promise<Response> => Promise.resolve(jsonResponse(500, {}))
const offline = (): Promise<Response> => Promise.reject(new TypeError('Failed to fetch'))

/** The sale in the shell, with the Customer card's two reads already in the cache. */
function renderInShell(state: unknown, answer: () => Promise<Response>) {
  const read = vi.fn(answer)
  vi.mocked(fetch).mockImplementation((input) => {
    const url = typeof input === 'string' ? input : input.toString()
    return url.endsWith('/sales/10') ? read() : Promise.resolve(jsonResponse(404, {}))
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  for (const key of CARD_KEYS) client.setQueryData(key, { saved: true })
  const router = createMemoryRouter(
    [
      flashLayoutRoute([
        {
          element: <Outlet context={ME} />,
          children: [
            {
              element: <Shell />,
              children: [
                { path: SALES, handle: { screen: 'sales' }, element: <VentasProbe /> },
                { path: SALE_ROUTE, handle: { screen: 'sale' }, element: <VentaDetalle /> },
              ],
            },
          ],
        },
      ]),
    ],
    { initialEntries: [{ pathname: pathTo(SALE_ROUTE, { id: 10 }), state }] },
  )
  render(
    <QueryClientProvider client={client}>
      <MoneyFormatProvider format={ME.money}>
        <SheetRouterProvider router={router}>
          <RouterProvider router={router} />
        </SheetRouterProvider>
      </MoneyFormatProvider>
    </QueryClientProvider>,
  )
  /** Reads the sale again and waits for that read to settle and be drawn. */
  const reread = async (next: () => Promise<Response>): Promise<void> => {
    read.mockImplementation(next)
    await act(() => client.refetchQueries({ queryKey: keys.sale('10') }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: `Sale #${SALE.number}` })).not.toBeInTheDocument())
  }
  const saved = (): boolean[] => CARD_KEYS.map((key) => client.getQueryState(key) !== undefined)
  const status = (): string | undefined => client.getQueryState(keys.sale('10'))?.status
  return { reread, saved, status, router }
}

const arrows = (): string[] => screen.queryAllByRole('button', { name: /^‹ / }).map((back) => back.textContent ?? '')
const saleTitle = () => screen.findByRole('heading', { name: `Sale #${SALE.number}` })

test('a sale opened from the Account reads Sales while loading, then the Customer’s name exactly as saved', async () => {
  let answer: (response: Response) => void = () => undefined
  renderInShell(ACCOUNT, () => new Promise((resolve) => (answer = resolve)))
  expect(arrows()).toEqual(['‹ Sales'])

  await act(async () => answer(jsonResponse(200, { ...SALE, customer: { ...SALE.customer, name: '  Ana  Pérez ' } })))

  await saleTitle()
  expect(arrows()).toEqual(['‹   Ana  Pérez '])
})

test.each([
  ['with no Customer', null],
  ['whose Customer name is blank', { ...SALE.customer, name: '   ' }],
])('a sale %s opened from the Account reads Sales', async (_case, customer) => {
  renderInShell(ACCOUNT, () => Promise.resolve(jsonResponse(200, { ...SALE, customer })))

  await saleTitle()
  expect(arrows()).toEqual(['‹ Sales'])
})

test.each([
  ['no state', undefined],
  ['another marker', { enteredFrom: 'settings', from: CARD }],
  ['a path that is no Customer card', { ...FROM_ACCOUNT, from: SALES }],
])('a loaded sale with %s reads Sales', async (_case, state) => {
  renderInShell(state, loaded)

  await saleTitle()
  expect(arrows()).toEqual(['‹ Sales'])
})

test.each([
  ['offline', offline],
  ['with a server error', serverError],
])('a sale opened from the Account whose first read fails %s reads Sales and keeps both queries', async (_case, answer) => {
  const { saved, status } = renderInShell(ACCOUNT, answer)

  await waitFor(() => expect(status()).toBe('error'))
  expect(arrows()).toEqual(['‹ Sales'])
  expect(saved()).toEqual([true, true])
})

test('gone on the first read, opened from the Account: Sales, and the Customer card’s queries are removed', async () => {
  const { saved } = renderInShell(ACCOUNT, goneAnswer)

  expect(await screen.findByRole('link', { name: 'Back to Sales' })).toBeInTheDocument()
  expect(arrows()).toEqual(['‹ Sales'])
  expect(saved()).toEqual([false, false])
})

test('a later read failing offline keeps the name', async () => {
  const { reread, saved } = renderInShell(ACCOUNT, loaded)
  await saleTitle()

  await reread(offline)

  expect(arrows()).toEqual(['‹ Ana Pérez'])
  expect(saved()).toEqual([true, true])
})

test('a later read failing with a 500 keeps the name and both queries', async () => {
  const { reread, saved } = renderInShell(ACCOUNT, loaded)
  await saleTitle()

  await reread(serverError)

  expect(arrows()).toEqual(['‹ Ana Pérez'])
  expect(saved()).toEqual([true, true])
})

test('a later read finding the sale gone drops the name and removes both queries', async () => {
  const { reread, saved } = renderInShell(ACCOUNT, loaded)
  await saleTitle()
  expect(arrows()).toEqual(['‹ Ana Pérez'])

  await reread(goneAnswer)

  expect(arrows()).toEqual(['‹ Sales'])
  expect(saved()).toEqual([false, false])
})

test('a gone sale opened from elsewhere leaves both queries', async () => {
  const { saved } = renderInShell(undefined, goneAnswer)

  expect(await screen.findByRole('link', { name: 'Back to Sales' })).toBeInTheDocument()
  expect(saved()).toEqual([true, true])
})

/** Holds the next request until the returned function answers it. */
function holdNext(): (response: Response) => Promise<void> {
  let release: (response: Response) => void = () => undefined
  vi.mocked(fetch).mockImplementationOnce(() => new Promise<Response>((resolve) => (release = resolve)))
  return (response) =>
    act(async () => {
      release(response)
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
}

/** The page loaded with `sale`; every later request is the test's to queue. */
async function openSale(sale: unknown = SALE, state?: unknown): Promise<ReturnType<typeof renderDetalle>> {
  vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(200, sale))
  const rendered = renderDetalle(state)
  await screen.findByText('Sale #2')
  return rendered
}

const voidButton = () => screen.getByRole('button', { name: 'Void' })
const tap = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const question = () => screen.queryByRole('alertdialog')

test('the question shows the figures read at the tap, and the page behind keeps its own', async () => {
  await openSale()
  const read = { ...SALE, total: 12000, date: '2026-09-20', total_quantity_by_unit: [{ unit: 'gram', quantity: 7 }] }
  vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(200, read))

  await tap('Void')

  expect(await screen.findByText('Delete the sale of $ 12.000 from 20/09? 7 g go back to stock.')).toBeInTheDocument()
  expect(within(screen.getByRole('region', { name: 'Detail' })).getByText('$ 11.000')).toBeInTheDocument()
})

test('while reading, Void is busy and never disabled, and closing the question gives it back the focus', async () => {
  await openSale()
  const answer = holdNext()

  await tap('Void')
  expect(voidButton()).toHaveAttribute('aria-busy', 'true')
  expect(voidButton()).toBeEnabled()
  await tap('Void')
  expect(fetch).toHaveBeenCalledTimes(2)
  screen.getByRole('button', { name: 'Copy' }).focus()
  await answer(jsonResponse(200, SALE))

  expect(voidButton()).not.toHaveAttribute('aria-busy')
  await tap('No, keep it')
  expect(voidButton()).toHaveFocus()
})

test.each([
  ['offline', () => Promise.reject(new TypeError('Failed to fetch')), "You're offline"],
  ['with a server error', serverError, 'Something went wrong. Try again.'],
])('a read failing %s keeps the page, with its notice after Void until the next tap', async (_case, failing, words) => {
  await openSale()
  vi.mocked(fetch).mockImplementationOnce(failing)

  await tap('Void')

  const notice = await screen.findByText(words)
  expect(voidButton().compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Sale #2' })).toBeInTheDocument()
  expect(question()).not.toBeInTheDocument()

  holdNext()
  await tap('Void')
  expect(screen.queryByText(words)).not.toBeInTheDocument()
})

test('Undo drops the pending question even when it fails, and the next tap reads again', async () => {
  await openSale(SALE, saleJustSaved())
  const answer = holdNext()
  vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(500, {}))

  await tap('Void')
  await tap('Undo')
  expect(await screen.findByRole('alert')).toBeInTheDocument()
  await answer(jsonResponse(200, SALE))
  expect(question()).not.toBeInTheDocument()

  vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(200, SALE))
  await tap('Void')
  expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('a tap while Undo is deleting reads nothing', async () => {
  await openSale(SALE, saleJustSaved())
  holdNext()

  await tap('Undo')
  await tap('Void')

  expect(voidButton()).toHaveAttribute('aria-busy', 'true')
  expect(fetch).toHaveBeenCalledTimes(2)
})

test.each(['while the sheet is open', 'after the sheet closed without choosing'])(
  'Assign customer drops the pending question, answered %s',
  async (when) => {
    await openSale({ ...SALE, customer: null })
    const answer = holdNext()
    vi.mocked(fetch).mockImplementation(() => Promise.resolve(jsonResponse(200, [])))

    await tap('Void')
    await tap('Assign customer')
    if (when !== 'while the sheet is open') await tap('Close')
    await answer(jsonResponse(200, SALE))

    expect(question()).not.toBeInTheDocument()
    expect(voidButton()).not.toHaveAttribute('aria-busy')
  },
)

test('Copy does not drop the pending question', async () => {
  await openSale()
  const answer = holdNext()

  await tap('Void')
  await tap('Copy')
  await answer(jsonResponse(200, SALE))

  expect(question()).toBeInTheDocument()
})

test('a read finding the sale gone, opened from the Account, replaces the page with Sales and removes both queries', async () => {
  const { saved, router } = renderInShell(ACCOUNT, vi.fn(goneAnswer).mockImplementationOnce(loaded))
  await saleTitle()

  await tap('Void')

  expect(await screen.findByText('That is gone. The list is up to date.')).toBeInTheDocument()
  expect(screen.getByText('lista de ventas')).toBeInTheDocument()
  expect(saved()).toEqual([false, false])

  // Back does not return to the gone Sale's page.
  await act(() => router.navigate(-1))
  expect(screen.getByText('lista de ventas')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: `Sale #${SALE.number}` })).not.toBeInTheDocument()
})

/** Goes to Sale 11 and waits for its loaded heading, so that nothing below is absent only because
 * the page is still loading. */
async function goToSale11(router: ReturnType<typeof renderDetalle>['router']): Promise<void> {
  vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(200, { ...SALE, id: 11, number: 3 }))
  await act(() => router.navigate(pathTo(SALE_ROUTE, { id: 11 })))
  await screen.findByRole('heading', { level: 1, name: 'Sale #3' })
}

test('the "Sale saved" bar and its Undo stay on their own Sale', async () => {
  const { router } = await openSale(SALE, saleJustSaved())
  expect(screen.getByText('Sale saved')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()

  await goToSale11(router)

  expect(screen.queryByText('Sale saved')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
})

/** The browser APIs behind Share and Copy, on a secure page. */
function stubShareAndCopy() {
  const share = vi.fn(() => Promise.resolve())
  const writeText = vi.fn(() => Promise.resolve())
  Object.defineProperty(navigator, 'share', { value: share, configurable: true })
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true })
  return { share, writeText }
}

/** Share and Copy really act when tapped. */
async function expectShareAndCopyWork({ share, writeText }: ReturnType<typeof stubShareAndCopy>): Promise<void> {
  await tap('Share')
  expect(share).toHaveBeenCalledWith({ text: expect.stringContaining('Sale #2') })
  await tap('Copy')
  expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Sale #2'))
  expect(await screen.findByText('Bill copied')).toBeInTheDocument()
}

const NO_CUSTOMER = { ...SALE, customer: null }
const assignButton = () => screen.getByRole('button', { name: 'Assign customer' })
const undoButton = () => screen.getByRole('button', { name: 'Undo' })

function expectFaded(): void {
  expect(voidButton()).toHaveAttribute('aria-busy', 'true')
  expect(voidButton()).toHaveAttribute('aria-disabled', 'true')
  // Never the native `disabled`, so Void keeps the focus.
  expect(voidButton()).toBeEnabled()
  expect(undoButton()).toBeDisabled()
  expect(assignButton()).toBeDisabled()
}

function expectWorking(): void {
  expect(voidButton()).not.toHaveAttribute('aria-busy')
  expect(voidButton()).not.toHaveAttribute('aria-disabled')
  expect(voidButton()).toBeEnabled()
  expect(undoButton()).toBeEnabled()
  expect(assignButton()).toBeEnabled()
}

// The two held deletions finish inside the 5-second Undo window, which keeps counting meanwhile.

test('while Undo deletes, Void, Undo and Assign customer are off, Share and Copy work, and a failure gives all three back', async () => {
  const browser = stubShareAndCopy()
  await openSale(NO_CUSTOMER, saleJustSaved())
  const answer = holdNext()

  await tap('Undo')

  expectFaded()
  await expectShareAndCopyWork(browser)

  await answer(jsonResponse(500, {}))

  expect(screen.getByRole('alert')).toBeInTheDocument()
  expectWorking()
})

test('while "Yes, void" deletes, the same three are off, and a failure gives them back with the focus on Void', async () => {
  await openSale(NO_CUSTOMER, saleJustSaved())
  const read = holdNext()
  await tap('Void')
  // The read before the question: busy only.
  expect(voidButton()).toHaveAttribute('aria-busy', 'true')
  expect(voidButton()).not.toHaveAttribute('aria-disabled')
  await read(jsonResponse(200, NO_CUSTOMER))
  const answer = holdNext()

  await tap('Yes, void')

  expect(question()).not.toBeInTheDocument()
  expectFaded()

  await answer(jsonResponse(500, {}))

  expect(question()).not.toBeInTheDocument()
  expect(screen.getByRole('alert')).toBeInTheDocument()
  expectWorking()
  expect(voidButton()).toHaveFocus()
})

test('a deletion running on Sale 10 neither fades Sale 11 nor shows it the failure', async () => {
  const { router } = await openSale(SALE, saleJustSaved())
  const answer = holdNext()
  await tap('Undo')

  await goToSale11(router)

  expect(voidButton()).not.toHaveAttribute('aria-busy')
  expect(voidButton()).not.toHaveAttribute('aria-disabled')

  await answer(jsonResponse(500, {}))

  expect(screen.getByRole('heading', { level: 1, name: 'Sale #3' })).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

// An assignment belongs to the Sale and the history entry it was made on. The router goes from
// Sale 10 to Sale 11 on the same route, as the app does.

const SALE_11 = { ...NO_CUSTOMER, id: 11, number: 3 }
const GONE_WORDS = 'That is gone. The list is up to date.'
const REFUSED_WORDS = 'This sale already has a customer.'

const refusedAnswer = () => jsonResponse(409, { code: 'sale.customer_already_assigned' })
const goneSaleAnswer = () => jsonResponse(404, { code: 'sale.not_found' })

/** A request the test ends when it chooses: with an answer, or as a dropped connection. */
function heldRequest() {
  let resolve: (response: Response) => void = () => undefined
  let reject: (error: Error) => void = () => undefined
  const promise = new Promise<Response>((onAnswer, onFailure) => {
    resolve = onAnswer
    reject = onFailure
  })
  return {
    promise,
    answer: (response: Response) => act(async () => resolve(response)),
    fail: () => act(async () => reject(new TypeError('Failed to fetch'))),
  }
}

type Held = ReturnType<typeof heldRequest>

function fakeTwoSales(overrides: Record<string, () => Response | Promise<Response>> = {}): void {
  vi.mocked(fetch).mockImplementation(
    dispatchFetch({
      'GET /sales/10': () => jsonResponse(200, NO_CUSTOMER),
      'GET /sales/11': () => jsonResponse(200, SALE_11),
      'GET /customers?q=Nico': () => jsonResponse(200, [NICO_SEARCH_RESULT]),
      ...overrides,
    }),
  )
}

/** The PUTs sent, spelled as `dispatchFetch`'s routes are. */
const puts = () =>
  vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === 'PUT').map(([url]) => `PUT ${String(url)}`)

async function openSale10() {
  const app = renderDetalle()
  await screen.findByRole('heading', { name: 'Sale #2' })
  return app
}

async function searchNico(): Promise<void> {
  await tap('Assign customer')
  fireEvent.change(screen.getByPlaceholderText('Phone or name'), { target: { value: 'Nico' } })
  await screen.findByText('Nico')
}

async function chooseNico(): Promise<void> {
  await userEvent.click(screen.getByText('Nico'))
  await waitFor(() => expect(screen.queryByText('Pick a customer')).not.toBeInTheDocument())
}

/** Chooses Nico on the page shown, and waits for the PUT to be on its way. */
async function assignNico(): Promise<void> {
  await searchNico()
  await chooseNico()
  await waitFor(() => expect(puts().length).toBeGreaterThan(0))
}

type App = Awaited<ReturnType<typeof openSale10>>

/** As `goToSale11`, over `fakeTwoSales`: it queues no answer of its own. */
async function moveToSale11({ router }: App): Promise<void> {
  await act(() => router.navigate(pathTo(SALE_ROUTE, { id: 11 })))
  await screen.findByRole('heading', { name: 'Sale #3' })
}

async function goBackToSale10({ router }: App): Promise<void> {
  await act(() => router.navigate(-1))
  await screen.findByRole('heading', { name: 'Sale #2' })
}

/** Every request of an assignment has ended, and what follows its answer has run. */
async function assignmentEnded({ queryClient }: App): Promise<void> {
  await waitFor(() => expect(queryClient.isMutating()).toBe(0))
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
}

function expectNoAssignNotice(): void {
  expect(screen.queryByText('Customer assigned')).not.toBeInTheDocument()
  expect(screen.queryByText("You're offline")).not.toBeInTheDocument()
  expect(screen.queryByText(GONE_WORDS)).not.toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
}

function expectStayedOnSale11({ router }: App): void {
  expect(router.state.location.pathname).toBe(pathTo(SALE_ROUTE, { id: 11 }))
  expect(screen.getByRole('heading', { name: 'Sale #3' })).toBeInTheDocument()
  expectNoAssignNotice()
}

const invalidated = ({ queryClient }: App, id: string) => queryClient.getQueryState(keys.sale(id))?.isInvalidated

test('a choice made offline on Sale 10 is sent to Sale 10 when the connection returns on Sale 11', async () => {
  fakeTwoSales()
  const app = await openSale10()
  await searchNico()
  act(() => onlineManager.setOnline(false))
  await chooseNico()
  expect(puts()).toEqual([])

  await act(() => app.router.navigate(pathTo(SALE_ROUTE, { id: 11 })))
  act(() => onlineManager.setOnline(true))

  await assignmentEnded(app)
  expect(puts()).toEqual(['PUT /sales/10/customer'])
})

test.each([
  ['offline', (put: Held) => put.fail(), { sale10: false, sale11: false }],
  ['refused', (put: Held) => put.answer(refusedAnswer()), { sale10: true, sale11: false }],
  ['gone', (put: Held) => put.answer(goneSaleAnswer()), { sale10: true, sale11: true }],
])('Sale 10’s assignment answered %s on Sale 11 shows nothing there, nor back on Sale 10', async (_case, settle, stale) => {
  const put = heldRequest()
  fakeTwoSales({ 'PUT /sales/10/customer': () => put.promise })
  const app = await openSale10()
  await assignNico()
  await moveToSale11(app)

  await settle(put)
  await assignmentEnded(app)

  expectStayedOnSale11(app)
  expect(invalidated(app, '10')).toBe(stale.sale10)
  expect(invalidated(app, '11')).toBe(stale.sale11)
  await goBackToSale10(app)
  expectNoAssignNotice()
})

test('Sale 10’s assignment succeeding on Sale 11 shows nothing and leaves nothing busy, there or back on Sale 10', async () => {
  stubShareAndCopy()
  const put = heldRequest()
  fakeTwoSales({ 'PUT /sales/10/customer': () => put.promise })
  const app = await openSale10()
  await assignNico()
  await moveToSale11(app)

  await put.answer(jsonResponse(200, { ...SALE, customer: NICO }))
  await assignmentEnded(app)

  expectStayedOnSale11(app)
  expect(invalidated(app, '10')).toBe(true)
  expect(screen.getByRole('button', { name: 'Share' })).toBeEnabled()
  expect(assignButton()).toBeEnabled()

  // The fake still answers Sale 10 with no Customer, so a notice or a wait left behind would show.
  await goBackToSale10(app)
  expectNoAssignNotice()
  expect(screen.getByRole('button', { name: 'Share' })).toBeEnabled()
  expect(assignButton()).toBeEnabled()
})

test('a success arriving on another history entry of the same Sale shows nothing and leaves nothing busy', async () => {
  stubShareAndCopy()
  const put = heldRequest()
  fakeTwoSales({ 'PUT /sales/10/customer': () => put.promise })
  const app = await openSale10()
  await assignNico()
  // Same Sale, so the screen stays mounted: only the history entry changes.
  await act(() => app.router.navigate(pathTo(SALE_ROUTE, { id: 10 })))

  await put.answer(jsonResponse(200, { ...SALE, customer: NICO }))
  await assignmentEnded(app)

  // The fake still answers Sale 10 with no Customer, so a notice or a wait left behind would show.
  expectNoAssignNotice()
  expect(screen.getByRole('button', { name: 'Share' })).toBeEnabled()
  expect(assignButton()).toBeEnabled()
})

test('leaving for Sale 11 before Sale 10’s new detail arrives does not leave Sale 11 busy', async () => {
  stubShareAndCopy()
  const reread = heldRequest()
  let gets = 0
  fakeTwoSales({
    'GET /sales/10': () => (++gets === 1 ? jsonResponse(200, NO_CUSTOMER) : reread.promise),
    'PUT /sales/10/customer': () => jsonResponse(200, { ...SALE, customer: NICO }),
  })
  const app = await openSale10()
  await assignNico()
  await waitFor(() => expect(gets).toBe(2))
  expect(screen.getByRole('button', { name: 'Share' })).toBeDisabled()

  await moveToSale11(app)

  expect(screen.getByRole('button', { name: 'Share' })).toBeEnabled()
  expect(assignButton()).toBeEnabled()
})

test.each([
  ['a refusal', () => Promise.resolve(refusedAnswer()), REFUSED_WORDS],
  ['an offline notice', () => Promise.reject(new TypeError('Failed to fetch')), "You're offline"],
])('%s shown on Sale 10 is not drawn on Sale 11', async (_case, answer, words) => {
  fakeTwoSales({ 'PUT /sales/10/customer': answer })
  const app = await openSale10()
  await assignNico()
  expect(await screen.findByText(words)).toBeInTheDocument()

  await moveToSale11(app)

  expectNoAssignNotice()
  expect(screen.queryByText(words)).not.toBeInTheDocument()
})

test('"Customer assigned" showing on Sale 10 does not follow the seller to Sale 11', async () => {
  let assigned = false
  fakeTwoSales({
    'GET /sales/10': () => jsonResponse(200, assigned ? { ...SALE, customer: NICO } : NO_CUSTOMER),
    'PUT /sales/10/customer': () => {
      assigned = true
      return jsonResponse(200, { ...SALE, customer: NICO })
    },
  })
  const app = await openSale10()
  await assignNico()
  expect(await screen.findByText('Customer assigned')).toBeInTheDocument()

  await moveToSale11(app)

  expect(screen.queryByText('Customer assigned')).not.toBeInTheDocument()
})

const NEW_NICO = { ...NICO_SEARCH_RESULT, id: 6 }

/** On Sale 10, submits "New customer" and leaves the sheets and the Sale while `POST /customers` is held. */
async function createThenLeave(app: App): Promise<void> {
  await tap('Assign customer')
  await tap('New customer')
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Nico')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Create customer' })).toBeEnabled())
  await tap('Create customer')
  await act(() => app.router.navigate(-2))
  await moveToSale11(app)
}

function fakeLateCreate(post: Held, overrides: Record<string, () => Response | Promise<Response>>): void {
  fakeTwoSales({
    'GET /phone-countries': () => jsonResponse(200, PHONE_COUNTRIES),
    'POST /customers': () => post.promise,
    ...overrides,
  })
}

test.each([
  ['success', () => jsonResponse(200, { ...SALE, customer: NICO })],
  ['gone', goneSaleAnswer],
])('a Customer created after the seller left Sale 10 is assigned to Sale 10, and a %s answer stays silent', async (_case, answer) => {
  const post = heldRequest()
  fakeLateCreate(post, { 'PUT /sales/10/customer': answer })
  const app = await openSale10()
  await createThenLeave(app)

  await post.answer(jsonResponse(201, NEW_NICO))
  await waitFor(() => expect(puts()).toEqual(['PUT /sales/10/customer']))
  await assignmentEnded(app)

  expectStayedOnSale11(app)
})

test('a late choice made for Sale 10 does not clear Sale 11’s own refusal', async () => {
  const post = heldRequest()
  fakeLateCreate(post, {
    'PUT /sales/10/customer': () => jsonResponse(200, { ...SALE, customer: NICO }),
    'PUT /sales/11/customer': refusedAnswer,
  })
  const app = await openSale10()
  await createThenLeave(app)
  await assignNico()
  expect(await screen.findByText(REFUSED_WORDS)).toBeInTheDocument()

  await post.answer(jsonResponse(201, NEW_NICO))
  await waitFor(() => expect(puts()).toEqual(['PUT /sales/11/customer', 'PUT /sales/10/customer']))
  await assignmentEnded(app)

  expect(screen.getByText(REFUSED_WORDS)).toBeInTheDocument()
})

test('a gone answer arriving after the seller left the page and came back takes them nowhere', async () => {
  const put = heldRequest()
  fakeTwoSales({ 'PUT /sales/10/customer': () => put.promise })
  const app = await openSale10()
  await assignNico()
  await act(() => app.router.navigate(SALES))
  await goBackToSale10(app)

  await put.answer(goneSaleAnswer())
  await assignmentEnded(app)

  expect(app.router.state.location.pathname).toBe(pathTo(SALE_ROUTE, { id: 10 }))
  expectNoAssignNotice()
})

test('the seller who stays on the page sees "Customer assigned" when a slow answer arrives', async () => {
  const put = heldRequest()
  fakeTwoSales({ 'PUT /sales/10/customer': () => put.promise })
  const app = await openSale10()
  await assignNico()

  await put.answer(jsonResponse(200, { ...SALE, customer: NICO }))
  await assignmentEnded(app)

  expect(screen.getByText('Customer assigned')).toBeInTheDocument()
})
