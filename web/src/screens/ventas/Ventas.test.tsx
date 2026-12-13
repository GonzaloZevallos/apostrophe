/**
 * `Ventas` at the screen seam (CODING_STANDARDS §10): Testing Library, `fetch`
 * faked. Periods come only from `format/dates.ts`'s helpers over `me.today`
 * (plan, invariants), never `new Date()`; the period's total and count are the
 * sum and the count of the sales the list itself renders.
 */

import { pathTo, SALE, SALES } from '../../routes'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Me } from '../../api/me'
import { SHOWN_EN } from '../../test/shownLanguage'
import type { SaleLine } from '../../api/sales'
import Ventas from './Ventas'
import { saleWith } from './saleWith'
import { stubFetchWithSettings } from '../stubFetchWithSettings'
import { SIN_CONEXION_MENSAJE } from '../../copy/common'
import { gone } from '../../components/feedback'
import { baselineText } from '../../i18n/testing'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'


function line(name: string, quantity: number): SaleLine {
  return {
    product_id: 1,
    product_name: name,
    quantity,
    unit: 'gram',
    pricing_rule: 'list',
    customer_type_name: null,
    price_per_gram: 0,
    line_total: 0,
  }
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const ME: Me = { email: 'a@b.com', business_name: 'Business', today: '2026-10-03', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }

function Context() {
  return <MoneyFormatProvider format={ME.money}><Outlet context={ME} /></MoneyFormatProvider>
}

function renderVentas(state?: unknown) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[{ pathname: SALES, state }]}>
        <Routes>
          <Route element={<Context />}>
            <Route path={SALES} element={<Ventas />} />
            <Route path={SALE} element={<span>detalle</span>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

let api: ReturnType<typeof stubFetchWithSettings>

beforeEach(() => {
  api = stubFetchWithSettings()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

test('Hoy, the default, asks the API for today alone', async () => {
  api.mockResolvedValue(jsonResponse(200, []))
  renderVentas()

  await waitFor(() =>
    expect(api).toHaveBeenCalledWith(
      '/sales?date_from=2026-10-03&date_to=2026-10-03',
      expect.anything(),
    ),
  )
})

test('Semana asks for the Monday-to-Sunday week containing today', async () => {
  api.mockResolvedValue(jsonResponse(200, []))
  renderVentas()
  await waitFor(() => expect(api).toHaveBeenCalledTimes(1))

  await userEvent.click(screen.getByRole('button', { name: 'Week' }))

  await waitFor(() =>
    expect(api).toHaveBeenCalledWith(
      '/sales?date_from=2026-09-28&date_to=2026-10-04',
      expect.anything(),
    ),
  )
})

test('Mes asks for the current calendar month', async () => {
  api.mockResolvedValue(jsonResponse(200, []))
  renderVentas()
  await waitFor(() => expect(api).toHaveBeenCalledTimes(1))

  await userEvent.click(screen.getByRole('button', { name: 'Month' }))

  await waitFor(() =>
    expect(api).toHaveBeenCalledWith(
      '/sales?date_from=2026-10-01&date_to=2026-10-31',
      expect.anything(),
    ),
  )
})

test('Fechas opens on the current month and never lets the start run past the end', async () => {
  api.mockResolvedValue(jsonResponse(200, []))
  renderVentas()
  await waitFor(() => expect(api).toHaveBeenCalledTimes(1))

  await userEvent.click(screen.getByRole('button', { name: 'Dates' }))

  const start = await screen.findByLabelText('From')
  const end = screen.getByLabelText('To')
  expect(start).toHaveValue('2026-10-01')
  expect(end).toHaveValue('2026-10-31')
  expect(start).toHaveAttribute('max', '2026-10-31')
  // Regression: "To" must never carry a `max` lower than its own default value
  // (the month's last day, which can fall after today) — that would start the
  // field invalid and leave no way back to the range the PRD says Fechas opens on.
  expect(end).not.toHaveAttribute('max')
})

/** The level-2 heading's accessible name: the view, then the count phrase (the separator's
 * no-break space does not survive the accessible-name computation, as in `SalesSectionHeader.test`). */
function headingName(view: string, phrase?: string): string {
  return phrase === undefined ? view : `${view}· ${phrase}`
}

function heading(view: string, phrase?: string): HTMLElement {
  return screen.getByRole('heading', { level: 2, name: headingName(view, phrase) })
}

const NICO = { id: 5, name: 'Nico', vip: true, type_name: null }

test("the header's count and total are the number of cards and the sum of their totals", async () => {
  const sales = [
    saleWith('paid', { id: 1, total: 6000, customer: NICO, lines: [line('Blue Dream', 5)] }),
    saleWith('unpaid', { id: 2, total: 4000, customer: null, lines: [line('OG Kush', 2)] }),
    saleWith('part_paid', { id: 3, total: 2500, customer: { id: 6, name: 'Ana Pérez', vip: false, type_name: null } }),
  ]
  api.mockResolvedValue(jsonResponse(200, sales))
  renderVentas()

  await screen.findByRole('link', { name: /Nico/ })
  const group = screen.getByRole('group', { name: 'Sales summary' })
  const cards = screen.getAllByRole('link', { name: /(Nico|No customer|Ana Pérez)/ })
  expect(cards).toHaveLength(sales.length)
  expect(within(group).getByRole('heading', { level: 2, name: headingName('Today', `${cards.length} sales`) })).toBeInTheDocument()
  expect(within(group).getByText('$ 12.500')).toBeInTheDocument()
  expect(sales.reduce((sum, sale) => sum + sale.total, 0)).toBe(12500)
})

test('each tab gives the heading its own label, never the dates', async () => {
  api.mockImplementation(() => Promise.resolve(jsonResponse(200, [])))
  renderVentas()
  await screen.findByRole('heading', { level: 2, name: headingName('Today', '0 sales') })

  for (const view of ['Week', 'Month', 'Dates', 'Today']) {
    await userEvent.click(screen.getByRole('button', { name: view }))
    expect(await screen.findByRole('heading', { level: 2, name: headingName(view, '0 sales') })).toBeInTheDocument()
  }
  expect(screen.queryByText(/\d\d\/\d\d/)).not.toBeInTheDocument()
})

const OFFLINE_NAME = SIN_CONEXION_MENSAJE
const ONE_SALE = [saleWith('paid', { id: 1, total: 6000, customer: NICO, lines: [line('Blue Dream', 5)] })]

type StateRow = {
  state: string
  answer: () => Promise<Response>
  before?: () => Promise<void>
  heading: [string, string?]
  total: string | null
  cards: boolean
  busy: boolean
  empty: boolean
  failure: 'offline' | 'generic' | null
}

const STATES: StateRow[] = [
  { state: 'loading', answer: () => new Promise<Response>(() => undefined), heading: ['Today'], total: null, cards: false, busy: true, empty: false, failure: null },
  { state: 'loaded', answer: () => Promise.resolve(jsonResponse(200, ONE_SALE)), heading: ['Today', '1 sale'], total: '$ 6.000', cards: true, busy: false, empty: false, failure: null },
  { state: 'empty', answer: () => Promise.resolve(jsonResponse(200, [])), heading: ['Today', '0 sales'], total: '$ 0', cards: false, busy: false, empty: true, failure: null },
  { state: 'offline', answer: () => Promise.reject(new TypeError('network error')), heading: ['Today'], total: null, cards: false, busy: false, empty: false, failure: 'offline' },
  { state: 'server error', answer: () => Promise.resolve(jsonResponse(500, { detail: 'boom' })), heading: ['Today'], total: null, cards: false, busy: false, empty: false, failure: 'generic' },
]

test.each(STATES)('the list in its $state state: header, list and notices agree', async (row) => {
  api.mockImplementation(row.answer)
  renderVentas()

  if (row.busy) {
    expect(await screen.findByRole('progressbar', { name: 'Loading sales' })).toHaveAttribute('aria-busy', 'true')
  } else if (row.failure === 'offline') {
    expect(await screen.findByText(OFFLINE_NAME)).toBeInTheDocument()
  } else if (row.failure === 'generic') {
    await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument())
    expect(screen.queryByText(OFFLINE_NAME)).not.toBeInTheDocument()
    expect(screen.queryByText(baselineText('sales.ts:EMPTY_LIST'))).not.toBeInTheDocument()
  } else {
    await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument())
  }

  expect(heading(...row.heading)).toBeInTheDocument()
  const group = screen.getByRole('group', { name: 'Sales summary' })
  if (row.total === null) expect(within(group).queryByText(/\d|\$/)).not.toBeInTheDocument()
  else expect(within(group).getByText(row.total)).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /Nico/ }) !== null).toBe(row.cards)
  expect(screen.queryByText(baselineText('sales.ts:EMPTY_LIST')) !== null).toBe(row.empty)
  expect(screen.queryByText(OFFLINE_NAME) !== null).toBe(row.failure === 'offline')
  expect(screen.queryByRole('progressbar') !== null).toBe(row.busy)
})

test('a Dates range that cannot be used is neither loading, empty nor failed, and asks for nothing', async () => {
  api.mockImplementation(() => Promise.resolve(jsonResponse(200, ONE_SALE)))
  renderVentas()
  await screen.findByRole('link', { name: /Nico/ })

  await userEvent.click(screen.getByRole('button', { name: 'Dates' }))
  await screen.findByRole('link', { name: /Nico/ })

  for (const field of ['From', 'To']) {
    const calls = api.mock.calls.length
    const input = screen.getByLabelText(field)
    const before = (input as HTMLInputElement).value
    fireEvent.change(input, { target: { value: '' } })

    expect(heading('Dates')).toBeInTheDocument()
    const group = screen.getByRole('group', { name: 'Sales summary' })
    expect(within(group).queryByText(/\d|\$/)).not.toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(screen.queryByText(baselineText('sales.ts:EMPTY_LIST'))).not.toBeInTheDocument()
    expect(screen.queryByText(SIN_CONEXION_MENSAJE)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Nico/ })).not.toBeInTheDocument()
    expect(api.mock.calls).toHaveLength(calls)

    // Fixing the range brings the normal states back.
    fireEvent.change(input, { target: { value: before } })
    expect(await screen.findByRole('link', { name: /Nico/ })).toBeInTheDocument()
    expect(heading('Dates', '1 sale')).toBeInTheDocument()
  }
})

/** A fetch whose answers the test releases itself, one per request URL. */
function held() {
  const waiting = new Map<string, (sales: unknown[]) => void>()
  api.mockImplementation((input) => {
    const url = String(input)
    if (!url.startsWith(`${SALES}?`)) return Promise.resolve(jsonResponse(200, []))
    return new Promise<Response>((resolve) => {
      waiting.set(url, (sales) => resolve(jsonResponse(200, sales)))
    })
  })
  return {
    release(url: string, sales: unknown[]) {
      const resolve = waiting.get(url)
      if (resolve === undefined) throw new Error(`no request held for ${url}`)
      waiting.delete(url)
      resolve(sales)
    },
  }
}

const TODAY_URL = `${SALES}?date_from=2026-10-03&date_to=2026-10-03`
const WEEK_URL = `${SALES}?date_from=2026-09-28&date_to=2026-10-04`
const CUSTOM_URL = `${SALES}?date_from=2026-10-02&date_to=2026-10-31`

function expectNoFigures(view: string) {
  expect(heading(view)).toBeInTheDocument()
  const group = screen.getByRole('group', { name: 'Sales summary' })
  expect(within(group).queryByText(/\d|\$/)).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /Nico/ })).not.toBeInTheDocument()
  expect(screen.getByRole('progressbar', { name: 'Loading sales' })).toBeInTheDocument()
}

test('Today resolved, then Dates (edited, held), then Week (held): nothing of a previous view shows', async () => {
  const requests = held()
  renderVentas()
  await waitFor(() => expect(api).toHaveBeenCalledWith(TODAY_URL, expect.anything()))
  requests.release(TODAY_URL, ONE_SALE)
  expect(await screen.findByRole('link', { name: /Nico/ })).toBeInTheDocument()
  expect(heading('Today', '1 sale')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Dates' }))
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-10-02' } })
  await waitFor(() => expect(api).toHaveBeenCalledWith(CUSTOM_URL, expect.anything()))
  expectNoFigures('Dates')

  await userEvent.click(screen.getByRole('button', { name: 'Week' }))
  await waitFor(() => expect(api).toHaveBeenCalledWith(WEEK_URL, expect.anything()))
  expectNoFigures('Week')

  requests.release(WEEK_URL, [saleWith('unpaid', { id: 9, total: 4000, customer: null })])
  expect(await screen.findByRole('link', { name: /No customer/ })).toBeInTheDocument()
  expect(heading('Week', '1 sale')).toBeInTheDocument()
  expect(within(screen.getByRole('group', { name: 'Sales summary' })).getByText('$ 4.000')).toBeInTheDocument()
})

test('back to a cached view with its re-read held: the header and the cards are the cached ones, and agree', async () => {
  const requests = held()
  renderVentas()
  await waitFor(() => expect(api).toHaveBeenCalledWith(TODAY_URL, expect.anything()))
  requests.release(TODAY_URL, ONE_SALE)
  await screen.findByRole('link', { name: /Nico/ })

  await userEvent.click(screen.getByRole('button', { name: 'Week' }))
  await waitFor(() => expect(api).toHaveBeenCalledWith(WEEK_URL, expect.anything()))
  requests.release(WEEK_URL, [saleWith('unpaid', { id: 9, total: 4000, customer: null })])
  await screen.findByRole('link', { name: /No customer/ })

  await userEvent.click(screen.getByRole('button', { name: 'Today' }))
  expect(await screen.findByRole('link', { name: /Nico/ })).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /No customer/ })).not.toBeInTheDocument()
  expect(heading('Today', '1 sale')).toBeInTheDocument()
  const group = screen.getByRole('group', { name: 'Sales summary' })
  expect(within(group).getByText('$ 6.000')).toBeInTheDocument()
  expect(screen.queryByText('$ 4.000')).not.toBeInTheDocument()
})

test('one card per sale, each a link to its sale', async () => {
  api.mockResolvedValue(
    jsonResponse(200, [
      saleWith('paid', { id: 11, customer: { id: 1, name: 'Ana Pérez', vip: false, type_name: null } }),
      saleWith('unpaid', { id: 12, customer: { id: 2, name: 'Beto Díaz', vip: false, type_name: null } }),
    ]),
  )
  renderVentas()

  const ana = await screen.findByRole('link', { name: /Ana Pérez/ })
  expect(ana).toHaveAttribute('href', pathTo(SALE, { id: 11 }))
  expect(screen.getByRole('link', { name: /Beto Díaz/ })).toHaveAttribute('href', pathTo(SALE, { id: 12 }))
})

test('each card shows the chip of its own Payment state, from the API', async () => {
  api.mockResolvedValue(
    jsonResponse(200, [
      saleWith('paid', { id: 1, customer: { id: 1, name: 'Ana Pérez', vip: false, type_name: null } }),
      saleWith('unpaid', { id: 2, customer: { id: 2, name: 'Beto Díaz', vip: false, type_name: null } }),
      saleWith('part_paid', { id: 3, customer: { id: 3, name: 'Carla Ruiz', vip: false, type_name: null } }),
    ]),
  )
  renderVentas()

  const ana = await screen.findByRole('link', { name: /Ana Pérez/ })
  expect(within(ana).getByText('Paid')).toBeInTheDocument()
  expect(within(screen.getByRole('link', { name: /Beto Díaz/ })).getByText('Unpaid')).toBeInTheDocument()
  const carla = screen.getByRole('link', { name: /Carla Ruiz/ })
  expect(within(carla).getByText('$ 4.000').parentElement).toHaveTextContent('Part-paid · $ 4.000 owed')
})

test('a nine-digit part-paid amount is one element, never split from its symbol', async () => {
  api.mockResolvedValue(
    jsonResponse(200, [
      saleWith('part_paid', { id: 4, total: 1500000000, still_owed: 999999999, lines: [line('Blue Dream', 5)] }),
    ]),
  )
  renderVentas()

  const card = await screen.findByRole('link', { name: /Ana Pérez/ })
  const amount = within(card).getByText('$ 999.999.999')
  expect(amount).toHaveClass('cifra-n')
  expect(amount.parentElement).toHaveTextContent('Part-paid · $ 999.999.999 owed')
  expect(within(card).getByText('$ 1.500.000.000')).toHaveClass('sale-card__total')
})

test("a state that cannot be shown says so, and the card beside it is unaffected", async () => {
  api.mockResolvedValue(
    jsonResponse(200, [
      saleWith(null, { id: 1, customer: { id: 1, name: 'Ana Pérez', vip: false, type_name: null } }),
      saleWith('part_paid', { id: 2, still_owed: 0, customer: { id: 2, name: 'Beto Díaz', vip: false, type_name: null } }),
      saleWith('part_paid', { id: 3, still_owed: null, customer: { id: 3, name: 'Carla Ruiz', vip: false, type_name: null } }),
      saleWith('paid', { id: 4, customer: { id: 4, name: 'Dora Gil', vip: false, type_name: null } }),
    ]),
  )
  renderVentas()

  for (const name of [/Ana Pérez/, /Beto Díaz/, /Carla Ruiz/]) {
    const card = await screen.findByRole('link', { name })
    expect(within(card).getByText("Payment can't be shown")).toBeInTheDocument()
    expect(within(card).queryByText('Paid')).not.toBeInTheDocument()
  }
  const dora = screen.getByRole('link', { name: /Dora Gil/ })
  expect(within(dora).getByText('Paid')).toBeInTheDocument()
})

test('a sale with no customer shows "No customer"', async () => {
  api.mockResolvedValue(jsonResponse(200, [saleWith('paid', { id: 3, customer: null })]))
  renderVentas()

  expect(await screen.findByText('No customer')).toBeInTheDocument()
})

test('a sale with two lines shows the first and "+1 more"', async () => {
  api.mockResolvedValue(
    jsonResponse(200, [saleWith('paid', { lines: [line('Blue Dream', 5), line('Rosa', 1.5)] })]),
  )
  renderVentas()

  const card = await screen.findByRole('link', { name: /Ana Pérez/ })
  expect(
    within(card).getByText((_content, element) => element?.children.length === 0 && element.textContent === '× 5 g'),
  ).toBeInTheDocument()
  expect(within(card).getByText('+1 more')).toBeInTheDocument()
})

test('the list shows no "owes you" mark or VIP badge, even for a VIP customer still owing', async () => {
  api.mockResolvedValue(
    jsonResponse(200, [
      saleWith('unpaid', { customer: { id: 1, name: 'Ana Pérez', vip: true, type_name: null }, lines: [line('Blue Dream', 5)] }),
    ]),
  )
  renderVentas()

  await screen.findByRole('link', { name: /Ana Pérez/ })
  expect(screen.queryByText('owes you')).not.toBeInTheDocument()
  expect(screen.queryByText('VIP')).not.toBeInTheDocument()
})

test('an empty period shows the empty-list text, not a blank list', async () => {
  api.mockResolvedValue(jsonResponse(200, []))
  renderVentas()

  expect(await screen.findByText(baselineText('sales.ts:EMPTY_LIST'))).toBeInTheDocument()
})

test('a dropped network shows Sin conexión, never the empty-list text', async () => {
  api.mockRejectedValue(new TypeError('network error'))
  renderVentas()

  expect(await screen.findByText(SIN_CONEXION_MENSAJE)).toBeInTheDocument()
  expect(
    screen.queryByText(baselineText('sales.ts:EMPTY_LIST')),
  ).not.toBeInTheDocument()
})

test('arriving back from Void or Deshacer shows "Sale deleted · the grams go back to stock"', async () => {
  api.mockResolvedValue(jsonResponse(200, []))
  renderVentas({ toast: 'common:saleDeletedGramsBack' })

  expect(
    await screen.findByText('Sale deleted · the grams go back to stock'),
  ).toBeInTheDocument()
})

test('arriving back after deleting an already-gone sale shows the gone notice', async () => {
  api.mockResolvedValue(jsonResponse(200, []))
  renderVentas(gone())

  expect(await screen.findByText('That is gone. The list is up to date.')).toBeInTheDocument()
})
