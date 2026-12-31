/**
 * `EntriesList` at the screen seam (`stock.md`, "All entries"): every entry newest
 * first, or only one variety's through `entriesOf`; each can be edited (a link to its
 * form) or deleted after "Before deleting". The API is faked at `fetch`.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Outlet, RouterProvider, createMemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { catalogQueryOptions } from '../api/catalog'
import type { Me } from '../api/me'
import { SHOWN_EN } from '../test/shownLanguage'
import InAppLink from '../components/InAppLink'
import FlashProvider from '../flash/FlashProvider'
import {
  STOCK as STOCK_PATH,
  STOCK_ENTRY,
  VARIETIES as VARIETIES_PATH,
  VARIETY,
  VARIETY_ENTRIES,
  WITHDRAWAL,
  pathTo,
} from '../routes'
import { keys } from '../api/keys'
import { queryClient } from '../queryClient'
import EntriesList from './EntriesList'
import VarietyRoute from './varieties/VarietyRoute'
import { LIMITS } from '../copy/limits'
import { expectIconAndTextRule } from '../test/iconAndTextRule'
import Shell from '../shell/Shell'
import { baselineText } from '../i18n/testing'
import { MoneyFormatProvider } from '../format/MoneyFormatProvider'
import { aProduct } from '../test/products'

const STOCK_EMPTY_TITLE = baselineText('stock.ts:EMPTY_STATE_TITLE')
const STOCK_EMPTY_DETAIL = baselineText('stock.ts:EMPTY_STATE_DETAIL')

const ME: Me = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-06', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const VARIETIES = [
  aProduct({ id: 3, name: '24K Gold', current_price: null }),
  aProduct({ id: 4, name: 'Sir Jack', current_price: null }),
]

function entry(id: number, date: string, varietyId: number, grams: number, total: number | null) {
  return {
    id,
    date,
    product_id: varietyId,
    origin: total === null ? 'harvest' : 'purchase',
    unit: 'gram',
    quantity: grams,
    total_cost: total,
    cost_per_gram: total === null ? null : total / grams,
    note: null,
  }
}

const STOCK = {
  total: 70,
  products: [],
  entries: [
    entry(12, '2026-10-05', 3, 30, 150000),
    entry(11, '2026-08-26', 4, 10, null),
    entry(10, '2026-08-20', 3, 40, 200000),
  ],
}

function Provide() {
  return <MoneyFormatProvider format={ME.money}><Outlet context={ME} /></MoneyFormatProvider>
}

function Where({ opens }: { opens?: string }) {
  const location = useLocation()
  return (
    <div>
      <span data-testid="where">{location.pathname}</span>
      {opens !== undefined && <InAppLink to={opens}>Abrir</InAppLink>}
    </div>
  )
}

function fakeApi(overrides: Record<string, () => Response | undefined> = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString()
      const method = init?.method ?? 'GET'
      const key = `${method} ${url}`
      const override = overrides[key]
      if (override !== undefined) return Promise.resolve(override())
      if (key === 'GET /stock') return Promise.resolve(jsonResponse(200, STOCK))
      if (key === 'GET /api/products') return Promise.resolve(jsonResponse(200, VARIETIES))
      const movements = /^GET \/stock\/products\/(\d+)\/movements$/.exec(key)
      if (movements !== null) {
        const own = STOCK.entries.filter((row) => String(row.product_id) === movements[1])
        return Promise.resolve(jsonResponse(200, own.map((row) => ({ ...row, kind: 'entry' }))))
      }
      const one = /^GET \/api\/products\/(\d+)$/.exec(key)
      if (one !== null) {
        const found = VARIETIES.find((variety) => String(variety.id) === one[1])
        return Promise.resolve(
          found === undefined
            ? jsonResponse(404, { code: 'variety.not_found', detail: 'x' })
            : jsonResponse(200, found),
        )
      }
      return Promise.resolve(jsonResponse(500, {}))
    }),
  )
}

/** `entries` is the history, the last one current; `opens` is the link Variedades offers. */
function renderAt(
  path: string,
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  { entries = [VARIETIES_PATH, path], opens }: { entries?: string[]; opens?: string } = {},
) {
  const router = createMemoryRouter(
    [
      {
        element: (
          <FlashProvider>
            <Provide />
          </FlashProvider>
        ),
        children: [
          {
            element: <Shell />,
            children: [
              { path: VARIETIES_PATH, element: <Where opens={opens} />, handle: { screen: 'varieties' } },
              { path: STOCK_PATH, element: <EntriesList />, handle: { screen: 'stock' } },
              { path: STOCK_ENTRY, element: <Where />, handle: { screen: 'stock-entry' } },
              {
                path: VARIETY_ENTRIES,
                element: <VarietyRoute render={(varietyId) => <EntriesList varietyId={varietyId} />} />,
                handle: { screen: 'variety-entries' },
              },
              { path: VARIETY, element: <Where />, handle: { screen: 'variety' } },
            ],
          },
        ],
      },
    ],
    { initialEntries: entries, initialIndex: entries.length - 1 },
  )
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return client
}

afterEach(() => {
  vi.unstubAllGlobals()
})

test('"All entries" lists every entry newest first with its variety, origin, grams and costs', async () => {
  fakeApi()
  renderAt(STOCK_PATH)

  const rows = await screen.findAllByRole('listitem')
  expect(rows).toHaveLength(3)
  expect(within(rows[0]!).getByText('05/10 · 24K Gold')).toBeInTheDocument()
  expect(within(rows[0]!).getByText('Purchase · 30 g')).toBeInTheDocument()
  expect(within(rows[0]!).getByText('$ 150.000')).toBeInTheDocument()
  expect(within(rows[0]!).getByText('$ 5.000/g')).toBeInTheDocument()
  expect(within(rows[1]!).getByText('26/08 · Sir Jack')).toBeInTheDocument()
  expect(within(rows[1]!).getByText('Harvest · 10 g')).toBeInTheDocument()
  expect(within(rows[1]!).getByText('No cost')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'All entries' })).toBeInTheDocument()
})

test("a variety's list shows only its entries", async () => {
  fakeApi()
  renderAt(pathTo(VARIETY_ENTRIES, { id: 3 }))

  const rows = await screen.findAllByRole('listitem')
  expect(rows).toHaveLength(2)
  expect(screen.queryByText('26/08 · Sir Jack')).not.toBeInTheDocument()
})

const ARCHIVED_VARIETY = { id: 3, name: '24K Gold', current_price: null, archived: true }

test("an archived variety's list is read-only: entry rows have no edit, no delete and open nothing", async () => {
  fakeApi({ 'GET /api/products/3': () => jsonResponse(200, ARCHIVED_VARIETY) })
  renderAt(pathTo(VARIETY_ENTRIES, { id: 3 }))

  const rows = await screen.findAllByRole('listitem')
  expect(rows).toHaveLength(2)
  expect(within(rows[0]!).getByText('05/10 · 24K Gold')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull()
  expect(within(screen.getByRole('list')).queryAllByRole('link')).toHaveLength(0)
})

test("an archived variety's withdrawal rows still open the withdrawal's detail", async () => {
  fakeApi({
    'GET /api/products/3': () => jsonResponse(200, ARCHIVED_VARIETY),
    'GET /stock/products/3/movements': () =>
      jsonResponse(200, [
        { kind: 'withdrawal', id: 9, date: '2026-10-06', reason_id: 7, reason_name: 'Samples', unit: 'gram', quantity: 5.5 },
        { ...STOCK.entries[0], kind: 'entry' },
      ]),
  })
  renderAt(pathTo(VARIETY_ENTRIES, { id: 3 }))

  const rows = await screen.findAllByRole('listitem')
  expect(within(rows[0]!).getByRole('link')).toHaveAttribute('href', pathTo(WITHDRAWAL, { id: 9 }))
  expect(within(rows[1]!).queryByRole('link')).toBeNull()
  expect(within(rows[1]!).queryByRole('button', { name: 'Delete' })).toBeNull()
})

test("a variety's list holds its withdrawals, told by reason word and minus sign, each opening its detail", async () => {
  fakeApi({
    'GET /stock/products/3/movements': () =>
      jsonResponse(200, [
        { kind: 'withdrawal', id: 9, date: '2026-10-06', reason_id: 7, reason_name: 'Samples', unit: 'gram', quantity: 5.5 },
        { ...STOCK.entries[0], kind: 'entry' },
      ]),
  })
  renderAt(pathTo(VARIETY_ENTRIES, { id: 3 }))

  const rows = await screen.findAllByRole('listitem')
  expect(rows).toHaveLength(2)
  expect(within(rows[0]!).getByText('Samples · −5,5 g')).toBeInTheDocument()
  expect(within(rows[0]!).getByRole('link')).toHaveAttribute('href', pathTo(WITHDRAWAL, { id: 9 }))
  expect(within(rows[0]!).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  expect(within(rows[1]!).getByText('Purchase · 30 g')).toBeInTheDocument()
})

/**
 * "All entries" renders what `GET /stock` answers and never reaches for the movements
 * that carry withdrawals; that `GET /stock` itself holds no withdrawal is pinned by
 * `test_the_business_wide_entries_list_holds_no_withdrawal`.
 */
test('"All entries" shows the entry and no withdrawal, and never asks for movements', async () => {
  const recorded = entry(12, '2026-10-05', 3, 30, 150000)
  fakeApi({
    'GET /stock': () => jsonResponse(200, { total: 30, products: [], entries: [recorded] }),
    'GET /stock/products/3/movements': () =>
      jsonResponse(200, [
        { kind: 'withdrawal', id: 9, date: '2026-10-06', reason_id: 7, reason_name: 'Samples', unit: 'gram', quantity: 5.5 },
        { ...recorded, kind: 'entry' },
      ]),
  })
  renderAt(STOCK_PATH)

  const rows = await screen.findAllByRole('listitem')
  expect(within(rows[0]!).getByText('05/10 · 24K Gold')).toBeInTheDocument()
  expect(within(rows[0]!).getByText('Purchase · 30 g')).toBeInTheDocument()
  expect(rows).toHaveLength(1)

  const asked = vi.mocked(fetch).mock.calls.map(([url]) => String(url))
  expect(asked.filter((url) => url.includes('/movements'))).toEqual([])

  const list = screen.getByRole('list')
  expect(within(list).queryByText(/Marketing|Own use/)).toBeNull()
  expect(within(list).queryByText(/−/)).toBeNull()
})

test('Editar links to the entry form', async () => {
  fakeApi()
  renderAt(STOCK_PATH)

  const rows = await screen.findAllByRole('listitem')
  await userEvent.click(within(rows[1]!).getByRole('link', { name: 'Edit' }))
  expect(await screen.findByTestId('where')).toHaveTextContent(pathTo(STOCK_ENTRY, { id: 11 }))
})

test('Delete asks "Before deleting" naming date, product and grams, then deletes and says so', async () => {
  fakeApi({ 'DELETE /stock/entries/12': () => new Response(null, { status: 204 }) })
  renderAt(STOCK_PATH)

  const rows = await screen.findAllByRole('listitem')
  await userEvent.click(within(rows[0]!).getByRole('button', { name: 'Delete' }))
  const dialog = await screen.findByRole('alertdialog', { name: 'Before deleting' })
  expect(dialog).toHaveTextContent('Delete the 05/10 entry of 24K Gold, 30 g?')

  await userEvent.click(screen.getByRole('button', { name: 'Yes, delete it' }))
  expect(await screen.findByText('Entry deleted')).toBeInTheDocument()
  expect(fetch).toHaveBeenCalledWith('/stock/entries/12', expect.objectContaining({ method: 'DELETE' }))
})

test('declining "Before deleting" deletes nothing', async () => {
  fakeApi()
  renderAt(STOCK_PATH)

  const rows = await screen.findAllByRole('listitem')
  await userEvent.click(within(rows[0]!).getByRole('button', { name: 'Delete' }))
  await userEvent.click(await screen.findByRole('button', { name: 'No, keep it' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(fetch).not.toHaveBeenCalledWith(expect.stringContaining('/stock/entries'), expect.anything())
})

test('deleting an entry that is already gone says so and refreshes the list', async () => {
  fakeApi({
    'DELETE /stock/entries/12': () =>
      jsonResponse(404, { code: 'stock.entry_not_found', detail: 'x' }),
  })
  renderAt(STOCK_PATH)

  const rows = await screen.findAllByRole('listitem')
  await userEvent.click(within(rows[0]!).getByRole('button', { name: 'Delete' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Yes, delete it' }))
  expect(await screen.findByText('That is gone. The list is up to date.')).toBeInTheDocument()
  expect(screen.queryByText('Entry deleted')).not.toBeInTheDocument()
})

test('with no entries the empty state shows, with no rows', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/stock') return Promise.resolve(jsonResponse(200, { total: 0, products: [], entries: [] }))
      return Promise.resolve(jsonResponse(200, VARIETIES))
    }),
  )
  renderAt(STOCK_PATH)

  expect(await screen.findByText(STOCK_EMPTY_TITLE)).toBeInTheDocument()
  expect(screen.getByText(STOCK_EMPTY_DETAIL)).toBeInTheDocument()
  expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
})

test('a variety that is gone, or an id that is not a number, shows "That is gone."', async () => {
  fakeApi()
  renderAt(pathTo(VARIETY_ENTRIES, { id: 99 }))
  expect(await screen.findByText('That is gone.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Back to Products' })).toBeInTheDocument()
})

test('a delete marks the catalog stale and the stock list refetches', async () => {
  fakeApi({ 'DELETE /stock/entries/12': () => new Response(null, { status: 204 }) })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(catalogQueryOptions().queryKey, { text: null, header: '', footer: '', catalog_language: 'english', products: [] })
  renderAt(STOCK_PATH, client)

  const rows = await screen.findAllByRole('listitem')
  await userEvent.click(within(rows[0]!).getByRole('button', { name: 'Delete' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Yes, delete it' }))
  await screen.findByText('Entry deleted')
  const stockCalls = vi.mocked(fetch).mock.calls.filter(([url]) => url === '/stock')
  expect(stockCalls.length).toBeGreaterThanOrEqual(2)
  expect(client.getQueryState(catalogQueryOptions().queryKey)?.isInvalidated).toBe(true)
})

test('the list keeps the icon and text rule: Delete is the icon-only control with its word as name', async () => {
  fakeApi()
  renderAt(STOCK_PATH)

  const rows = await screen.findAllByRole('listitem')
  const borrar = within(rows[0]!).getByRole('button', { name: 'Delete' })
  expect(borrar).toHaveClass('boton-icono')
  expect(borrar).toHaveTextContent('')
  expect(borrar.querySelector('svg')).not.toBeNull()
  expectIconAndTextRule(screen.getByRole('main'), { limits: LIMITS })
})

test('the empty state keeps the title and the line within their limits', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/stock') return Promise.resolve(jsonResponse(200, { total: 0, products: [], entries: [] }))
      return Promise.resolve(jsonResponse(200, VARIETIES))
    }),
  )
  renderAt(STOCK_PATH)

  await screen.findByText(STOCK_EMPTY_TITLE)
  expect(document.querySelectorAll('[data-copy="emptyTitle"], [data-copy="emptyLine"]')).toHaveLength(2)
  expectIconAndTextRule(screen.getByRole('main'), { limits: LIMITS })
})

// What the API promises a row is, and what this screen shows for each way a row can break it: plain
// objects as the wire would carry them, never a cast to a typed entry.
const NBSP = '\u00A0'
const GENERIC_ERROR = 'Something went wrong. Try again.'
const CANT_BE_SHOWN = 'Quantity cannot be shown'

/** A readable kg Purchase of 1,25 kg at $ 4.000 the kg, entry 21; `over` is what the test breaks. */
function kgEntry(over: Record<string, unknown> = {}) {
  return { ...entry(21, '2026-10-05', 3, 1.25, 5000), unit: 'kilogram', ...over }
}

function withdrawal(over: Record<string, unknown> = {}) {
  return { kind: 'withdrawal', id: 9, date: '2026-10-06', reason_id: 7, reason_name: 'Samples', unit: 'kilogram', quantity: 0.55, ...over }
}

function stockOf(...entries: unknown[]) {
  return () => jsonResponse(200, { total: 0, products: [], total_by_unit: [], entries })
}

function seeAllOf(...movements: unknown[]) {
  return () => jsonResponse(200, movements)
}

async function rowsOf(path: string) {
  renderAt(path)
  return await screen.findAllByRole('listitem')
}

test('a kg entry reads "Purchase · 1,25 kg" with its cost per kg', async () => {
  fakeApi({ 'GET /stock': stockOf(kgEntry()) })
  const [row] = await rowsOf(STOCK_PATH)

  expect(within(row!).getByText('Purchase · 1,25 kg')).toBeInTheDocument()
  expect(within(row!).getByText('$ 5.000')).toBeInTheDocument()
  expect(within(row!).getByText('$ 4.000/kg')).toBeInTheDocument()
  expect(within(row!).queryByText(/ g$/)).toBeNull()
})

test('a unit entry reads "Harvest · 3 u" and has no cost label without a cost', async () => {
  fakeApi({ 'GET /stock': stockOf({ ...entry(22, '2026-10-05', 3, 3, null), unit: 'unit' }) })
  const [row] = await rowsOf(STOCK_PATH)

  expect(within(row!).getByText('Harvest · 3 u')).toBeInTheDocument()
  expect(within(row!).getByText('No cost')).toBeInTheDocument()
  expect(within(row!).queryByText(/^\$ [\d.]+\//)).toBeNull()
})

test('an Adjustment may be negative and keeps the ASCII minus', async () => {
  fakeApi({ 'GET /stock': stockOf(kgEntry({ origin: 'adjustment', quantity: -0.5, total_cost: null, cost_per_gram: null })) })
  const [row] = await rowsOf(STOCK_PATH)

  expect(within(row!).getByText('Adjustment · -0,5 kg')).toBeInTheDocument()
})

test('a withdrawal reads with the true minus and its magnitude in the Unit, and keeps its link', async () => {
  fakeApi({ 'GET /stock/products/3/movements': seeAllOf(withdrawal()) })
  const [row] = await rowsOf(pathTo(VARIETY_ENTRIES, { id: 3 }))

  expect(within(row!).getByText('Samples · −0,55 kg')).toBeInTheDocument()
  expect(within(row!).getByRole('link')).toHaveAttribute('href', pathTo(WITHDRAWAL, { id: 9 }))
})

test.each([
  ['a withdrawal of 0', withdrawal({ quantity: 0 }), 'Samples'],
  ['a withdrawal of -0.55', withdrawal({ quantity: -0.55 }), 'Samples'],
  ['a withdrawal of 0.001', withdrawal({ quantity: 0.001 }), 'Samples'],
])('%s shows the sentence, with no minus and no figure, and keeps its link and reason', async (_name, movement, reason) => {
  fakeApi({ 'GET /stock/products/3/movements': seeAllOf(movement, withdrawal({ id: 10, quantity: 2 })) })
  const rows = await rowsOf(pathTo(VARIETY_ENTRIES, { id: 3 }))

  expect(within(rows[0]!).getByText(CANT_BE_SHOWN)).toBeInTheDocument()
  expect(within(rows[0]!).getByRole('link')).toHaveAttribute('href', pathTo(WITHDRAWAL, { id: 9 }))
  expect(within(rows[0]!).getByText(`${reason} ·`).textContent).toBe(`${reason} · ${CANT_BE_SHOWN}`)
  expect(within(rows[1]!).getByText('Samples · −2 kg')).toBeInTheDocument()
  expect(screen.queryByText(GENERIC_ERROR)).toBeNull()
})

test.each([
  ['a Purchase of -1', kgEntry({ quantity: -1 }), 'Purchase'],
  ['a Purchase of 0', kgEntry({ quantity: 0 }), 'Purchase'],
  ['an Adjustment of 0', kgEntry({ origin: 'adjustment', quantity: 0 }), 'Adjustment'],
  ['a unit that is missing', kgEntry({ unit: undefined }), 'Purchase'],
  ["a unit that is 'stone'", kgEntry({ unit: 'stone' }), 'Purchase'],
  ["a unit that is 'constructor'", kgEntry({ unit: 'constructor' }), 'Purchase'],
])('%s shows the sentence, no cost label and no figure, and keeps its costs, Edit and Delete', async (_name, broken, origin) => {
  fakeApi({ 'GET /stock': stockOf(broken) })
  const [row] = await rowsOf(STOCK_PATH)

  expect(within(row!).getByText(CANT_BE_SHOWN)).toBeInTheDocument()
  expect(within(row!).queryByText(/^\$ [\d.]+\//)).toBeNull()
  expect(within(row!).getByText(/^(Purchase|Adjustment) ·/).textContent).toBe(`${origin} · ${CANT_BE_SHOWN}`)
  expect(within(row!).getByText('05/10 · 24K Gold')).toBeInTheDocument()
  expect(within(row!).getByText('$ 5.000')).toBeInTheDocument()
  expect(within(row!).getByRole('link', { name: 'Edit' })).toHaveAttribute('href', pathTo(STOCK_ENTRY, { id: 21 }))
  expect(within(row!).getByRole('button', { name: 'Delete' })).toBeInTheDocument()
})

test('an unreadable entry with no cost keeps "No cost" and its origin', async () => {
  fakeApi({ 'GET /stock': stockOf(kgEntry({ unit: 'stone', origin: 'harvest', total_cost: null, cost_per_gram: null })) })
  const [row] = await rowsOf(STOCK_PATH)

  expect(within(row!).getByText('No cost')).toBeInTheDocument()
  expect(within(row!).getByText('Harvest ·').textContent).toBe(`Harvest · ${CANT_BE_SHOWN}`)
})

test.each([
  ['a string', '1.25'],
  ['null', null],
  ['three decimals', 1.234],
])('a quantity that is %s shows the sentence on its row alone, and the rest of the list reads normally', async (_name, quantity) => {
  fakeApi({ 'GET /stock': stockOf(kgEntry({ id: 31, quantity }), kgEntry({ id: 32 })) })
  const rows = await rowsOf(STOCK_PATH)

  expect(rows).toHaveLength(2)
  expect(within(rows[0]!).getByText(CANT_BE_SHOWN)).toBeInTheDocument()
  expect(within(rows[0]!).queryByText(/^\$ [\d.]+\//)).toBeNull()
  expect(within(rows[0]!).getByRole('link', { name: 'Edit' })).toHaveAttribute('href', pathTo(STOCK_ENTRY, { id: 31 }))
  expect(within(rows[1]!).getByText('Purchase · 1,25 kg')).toBeInTheDocument()
  expect(within(rows[1]!).getByText('$ 4.000/kg')).toBeInTheDocument()
  expect(screen.queryByText(GENERIC_ERROR)).toBeNull()
  expect(screen.getByRole('heading', { name: 'All entries' })).toBeInTheDocument()
})

test('a body that is not a list of entries still shows the generic error', async () => {
  fakeApi({ 'GET /stock': () => jsonResponse(200, { total: 0, products: [], entries: {} }) })
  renderAt(STOCK_PATH)

  expect(await screen.findByText(GENERIC_ERROR)).toBeInTheDocument()
  expect(screen.queryByRole('listitem')).toBeNull()
})

test('a movement of 0.001 next to a readable withdrawal says so on its row alone', async () => {
  fakeApi({ 'GET /stock/products/3/movements': seeAllOf({ ...kgEntry({ quantity: 0.001 }), kind: 'entry' }, withdrawal()) })
  const rows = await rowsOf(pathTo(VARIETY_ENTRIES, { id: 3 }))

  expect(within(rows[0]!).getByText(CANT_BE_SHOWN)).toBeInTheDocument()
  expect(within(rows[1]!).getByText('Samples · −0,55 kg')).toBeInTheDocument()
  expect(screen.queryByText(GENERIC_ERROR)).toBeNull()
})

test('"See all" no longer reads GET /stock', async () => {
  fakeApi({ 'GET /stock/products/3/movements': seeAllOf(withdrawal()) })
  await rowsOf(pathTo(VARIETY_ENTRIES, { id: 3 }))

  const asked = vi.mocked(fetch).mock.calls.map(([url]) => String(url))
  expect(asked).not.toContain('/stock')
})

test('the delete confirmation of a readable entry names its quantity in the Unit, and deleting reaches DELETE', async () => {
  fakeApi({ 'GET /stock': stockOf(kgEntry()), 'DELETE /stock/entries/21': () => new Response(null, { status: 204 }) })
  const [row] = await rowsOf(STOCK_PATH)

  await userEvent.click(within(row!).getByRole('button', { name: 'Delete' }))
  const dialog = await screen.findByRole('alertdialog', { name: 'Before deleting' })
  expect(dialog).toHaveTextContent('Delete the 05/10 entry of 24K Gold, 1,25 kg? This can\'t be undone.')
  expect(within(dialog).queryByText(CANT_BE_SHOWN)).toBeNull()

  await userEvent.click(screen.getByRole('button', { name: 'Yes, delete it' }))
  expect(await screen.findByText('Entry deleted')).toBeInTheDocument()
  expect(fetch).toHaveBeenCalledWith('/stock/entries/21', expect.objectContaining({ method: 'DELETE' }))
})

test('the delete confirmation of an unreadable entry has no quantity and the attention line, and deleting is allowed', async () => {
  fakeApi({ 'GET /stock': stockOf(kgEntry({ unit: 'stone' })), 'DELETE /stock/entries/21': () => new Response(null, { status: 204 }) })
  const [row] = await rowsOf(STOCK_PATH)

  await userEvent.click(within(row!).getByRole('button', { name: 'Delete' }))
  const dialog = await screen.findByRole('alertdialog', { name: 'Before deleting' })
  expect(dialog).toHaveTextContent("Delete the 05/10 entry of 24K Gold? This can't be undone.")
  expect(within(dialog).getByText(CANT_BE_SHOWN)).toBeInTheDocument()
  expect(within(dialog).getByRole('button', { name: 'No, keep it' })).toBeInTheDocument()

  await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, delete it' }))
  expect(await screen.findByText('Entry deleted')).toBeInTheDocument()
  expect(fetch).toHaveBeenCalledWith('/stock/entries/21', expect.objectContaining({ method: 'DELETE' }))
})

test('a gram Business reads as before, with a no-break space before the g, on the row and the confirmation, and the cost label with a slash', async () => {
  fakeApi({ 'GET /stock': stockOf(entry(12, '2026-10-05', 3, 30, 150000)) })
  const [row] = await rowsOf(STOCK_PATH)

  expect(within(row!).getByText(/^Purchase · /).textContent).toBe(`Purchase · 30${NBSP}g`)
  expect(within(row!).getByText(/^\$ [\d.]+\//).textContent).toBe('$ 5.000/g')

  await userEvent.click(within(row!).getByRole('button', { name: 'Delete' }))
  const dialog = await screen.findByRole('alertdialog', { name: 'Before deleting' })
  expect(within(dialog).getByText(/^Delete the/).textContent).toBe(
    `Delete the 05/10 entry of 24K Gold, 30${NBSP}g? This can't be undone.`,
  )
})

test('an unreadable figure is never cached under the strict stock key', async () => {
  fakeApi({ 'GET /stock': stockOf(kgEntry({ quantity: 1.234 })) })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  renderAt(STOCK_PATH, client)
  await screen.findAllByRole('listitem')

  expect(client.getQueryData(keys.stock())).toBeUndefined()
  expect(client.getQueryData(keys.stockEntryList())).toBeDefined()
})

// The sender knows there is a Session by `me` in the app's own cache, not the test's client.
describe('the reports', () => {
  // The stack of an error thrown under test names files that are not the app's, so it would be
  // ignored as foreign (see `errorReports/report.test.ts`).
  const stackTraceLimit = Error.stackTraceLimit
  beforeEach(() => {
    Error.stackTraceLimit = 0
    queryClient.setQueryData(keys.me(), ME)
  })
  afterEach(() => {
    Error.stackTraceLimit = stackTraceLimit
    queryClient.clear()
  })

  const kinds = () =>
    vi
      .mocked(fetch)
      .mock.calls.filter(([url]) => url === '/error-reports')
      .map(([, init]) => (JSON.parse(String(init?.body)) as { kind: unknown }).kind)

  test('deleting an entry that fails unexpectedly sends one report and shows the generic error', async () => {
    fakeApi({
      // Answering nothing makes `api/client.ts` throw a real `TypeError`; a rejected `fetch` would be
      // a `NetworkError`, which is not recorded.
      'DELETE /stock/entries/12': () => undefined,
      'POST /error-reports': () => new Response(null, { status: 204 }),
    })
    renderAt(STOCK_PATH)

    const rows = await screen.findAllByRole('listitem')
    await userEvent.click(within(rows[0]!).getByRole('button', { name: 'Delete' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Yes, delete it' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC_ERROR)
    expect(screen.queryByText('Entry deleted')).not.toBeInTheDocument()
    await waitFor(() => expect(kinds()).toEqual(['TypeError']))
  })
})
