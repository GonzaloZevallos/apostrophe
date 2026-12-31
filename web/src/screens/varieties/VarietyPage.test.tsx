/**
 * `VarietyPage` at the screen seam (`varieties.md`, "A variety's page"), through Testing
 * Library with `fetch` faked and the real router, and `VarietyRoute`'s parameter parsing.
 * The page is told its variety only by the `varietyId` prop; nothing here asks the faked
 * API for a stock status, a catalog reason or the catalog text beyond what it answers.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Outlet, RouterProvider, createMemoryRouter, matchRoutes, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { Catalog, ArchivedAttributes } from '../../api/catalog'
import { keys } from '../../api/keys'
import type { Me } from '../../api/me'
import { resolveKey } from '../../i18n/resolve'
import { englishBundle } from '../../i18n/resources'
import { SHOWN_EN } from '../../test/shownLanguage'
import { stubViewport } from '../../test-viewport'
import FlashProvider from '../../flash/FlashProvider'
import { router as appRouter } from '../../router'
import Shell from '../../shell/Shell'
import {
  STOCK_ENTRY_NEW,
  VARIETIES,
  VARIETY,
  VARIETY_ENTRIES,
  VARIETY_PRICE_NEW,
  VARIETY_PRICES,
  WITHDRAWAL,
  pathTo,
  relative,
  withdrawalNewFor,
} from '../../routes'
import { iconAndTextProblems } from '../../test/iconAndTextRule'
import ThresholdForm from './ThresholdForm'
import VarietyPage from './VarietyPage'
import VarietyRoute from './VarietyRoute'
import { ERROR_GENERICO_MENSAJE, SIN_CONEXION_MENSAJE } from '../../copy/common'
import ContentArea from '../../components/ContentArea'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { aProduct } from '../../test/products'

const VARIETY_ONE = pathTo(VARIETY, { id: 1 })

const ME: Me = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-02', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }

const VARIETY_ROW = aProduct({
  id: 1,
  name: '24K Gold',
  current_price: { id: 3, effective_from: '2026-09-25', list_price: 11000, bulk_price: 10000, bulk_minimum: 10, vip_price: 9000 },
})
const NO_PRICE_ROW = aProduct({ id: 1, name: '24K Gold', current_price: null })

const PRICES = [
  { id: 4, effective_from: '2026-10-01', list_price: 12000, bulk_price: null, bulk_minimum: null, vip_price: null },
  { id: 3, effective_from: '2026-09-25', list_price: 11000, bulk_price: 10000, bulk_minimum: 10, vip_price: 9000 },
  { id: 2, effective_from: '2026-09-01', list_price: 10500, bulk_price: null, bulk_minimum: null, vip_price: null },
  { id: 1, effective_from: '2026-07-05', list_price: 9800, bulk_price: null, bulk_minimum: null, vip_price: null },
]

function entry(id: number, varietyId: number, date: string, grams: number) {
  return {
    id,
    date,
    product_id: varietyId,
    origin: 'purchase',
    unit: 'gram',
    quantity: grams,
    total_cost: 280000,
    cost_per_gram: 7000,
    note: null,
  }
}

const STOCK_ROW = { product_id: 1, unit: 'gram', quantity: 18, status: 'low', sold_out_since: null, threshold: 20, days_left: 24 }

function stockOf(row: Record<string, unknown>, entries = ENTRIES) {
  return { total: 18, products: [row, { ...STOCK_ROW, product_id: 2 }], entries }
}
const ENTRIES = [
  entry(14, 1, '2026-09-30', 10),
  entry(13, 2, '2026-09-29', 99),
  entry(12, 1, '2026-09-20', 20),
  entry(11, 1, '2026-09-10', 30),
  entry(10, 1, '2026-09-01', 40),
]

function archivedRow(shown: boolean) {
  return { product_id: 1, name: '24K Gold', shown, emoji: '🍪', indica_share: 70, aroma: 'Galletita y vainilla', description: null }
}

const CATALOG = {
  text: 'texto',
  header: '',
  footer: '',
  catalog_language: 'english' as const,
  products: [
    { product_id: 1, name: '24K Gold', emoji: '🍪', indica_share: 70, aroma: 'Galletita y vainilla', description: null, shown: true, state: 'in' },
    { product_id: 2, name: 'Otra', emoji: null, indica_share: null, aroma: null, description: null, shown: true, state: 'in' },
  ],
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

type Answers = Record<string, () => Response | Promise<Response>>

function defaults(): Answers {
  return {
    'GET /api/products/1': () => json(200, VARIETY_ROW),
    'GET /api/products/1/prices': () => json(200, PRICES),
    'GET /stock': () => json(200, stockOf(STOCK_ROW)),
    'GET /catalog': () => json(200, CATALOG),
    'GET /catalog/archived': () => json(200, [archivedRow(true)]),
    'GET /pricing-settings': () => json(200, { is_bulk_pricing: true, is_vip_customers: true }),
    'GET /stock/products/1/movements': () =>
      json(
        200,
        ENTRIES.filter((row) => row.product_id === 1).map((row) => ({ ...row, kind: 'entry' })),
      ),
  }
}

function Where() {
  const location = useLocation()
  return <output aria-label="ubicación">{`${location.pathname}${location.search}|${JSON.stringify(location.state)}`}</output>
}

function renderPage(path: string, overrides: Answers = {}, state: unknown = null) {
  const answers = { ...defaults(), ...overrides }
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    const answer = answers[`${init?.method ?? 'GET'} ${url}`]
    if (answer === undefined) return Promise.reject(new Error(`unexpected request: ${init?.method ?? 'GET'} ${url}`))
    return Promise.resolve(answer())
  })
  vi.stubGlobal('fetch', fetchMock)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(
    [
      {
        element: (
          <QueryClientProvider client={queryClient}>
            <FlashProvider>
              <MoneyFormatProvider format={ME.money}><Outlet context={ME} /></MoneyFormatProvider>
              <Where />
            </FlashProvider>
          </QueryClientProvider>
        ),
        children: [
          {
            element: <Shell />,
            children: [
              { path: relative(VARIETIES), element: <ContentArea as="main">Products screen</ContentArea>, handle: { screen: 'varieties' } },
              {
                path: relative(VARIETY),
                element: <VarietyRoute render={(varietyId) => <VarietyPage varietyId={varietyId} />} />,
                // The handle the app's own route table declares, so the shell draws the same chrome.
                handle: matchRoutes(appRouter.routes, pathTo(VARIETY, { id: 1 }))?.at(-1)?.route.handle,
              },
              { path: '*', element: <ContentArea as="main">Otra pantalla</ContentArea> },
            ],
          },
        ],
      },
    ],
    { initialEntries: [VARIETIES, { pathname: path.split('#')[0], hash: path.includes('#') ? `#${path.split('#')[1]}` : '', state }], initialIndex: 1 },
  )
  render(<RouterProvider router={router} />)
  return { router, fetchMock, queryClient }
}

function putOf(fetchMock: ReturnType<typeof vi.fn>): { url: string; body: unknown } {
  const call = fetchMock.mock.calls.find(([, init]) => (init as RequestInit | undefined)?.method === 'PUT')
  if (call === undefined) throw new Error('no PUT was sent')
  return { url: call[0] as string, body: JSON.parse((call[1] as RequestInit).body as string) as unknown }
}

function reads(fetchMock: ReturnType<typeof vi.fn>, call: string): number {
  return fetchMock.mock.calls.filter(([url, init]) => `${(init as RequestInit | undefined)?.method ?? 'GET'} ${url as string}` === call).length
}

function writes(fetchMock: ReturnType<typeof vi.fn>): string[] {
  return fetchMock.mock.calls
    .map(([url, init]) => ({ url: url as string, method: (init as RequestInit | undefined)?.method ?? 'GET' }))
    .filter(({ method }) => method !== 'GET')
    .map(({ url, method }) => `${method} ${url}`)
}

afterEach(() => {
  vi.unstubAllGlobals()
})

/** The state block's three rows, once the page drew it: the list is named after the Product. */
async function stateRows(): Promise<HTMLElement[]> {
  const block = await screen.findByRole('list', { name: '24K Gold' })
  return within(block).getAllByRole('listitem')
}

describe('the state block', () => {
  test('tells grams, status by shape and word, today\'s price and days left, in three rows', async () => {
    renderPage(VARIETY_ONE)

    await screen.findByText(/24 days/)
    const rows = await stateRows()
    expect(rows).toHaveLength(3)
    expect(rows[0]).toHaveTextContent(/^18 g\s*low$/)
    expect(rows[1]).toHaveTextContent('$ 11.000 x g')
    expect(rows[2]).toHaveTextContent('24 days')
    expect(screen.getByRole('heading', { name: '24K Gold' })).toBeInTheDocument()
  })

  test.each([
    ['sold_out', { quantity: 0, status: 'sold_out', days_left: null, sold_out_since: '2026-09-30' }, /^0 g\s*sold out$/, null],
    ['no_entries', { quantity: 0, status: 'no_entries', days_left: null }, /^0 g\s*no entries$/, null],
    ['ok', { quantity: 90, status: 'ok', days_left: 60 }, /^90 g\s*ok$/, '60 days'],
  ])('a %s variety', async (_name, patch, first, third) => {
    renderPage(VARIETY_ONE, { 'GET /stock': () => json(200, stockOf({ ...STOCK_ROW, ...patch })) })

    await screen.findByText(/\$ 11\.000 x g/)
    const rows = await stateRows()
    expect(rows).toHaveLength(3)
    expect(rows[0]).toHaveTextContent(first)
    expect(rows[2]).toHaveTextContent(third ?? /^$/)
  })

  test('no price in force says it cannot be sold, in the second row', async () => {
    renderPage(VARIETY_ONE, { 'GET /api/products/1': () => json(200, NO_PRICE_ROW) })

    await screen.findByText(/No price: cannot be sold/)
    const rows = await stateRows()
    expect(rows).toHaveLength(3)
    expect(rows[1]).toHaveTextContent('No price: cannot be sold')
  })

  test('a variety left out of the catalog is marked "Hidden" beside its days left', async () => {
    const hidden = { ...CATALOG, products: [{ ...CATALOG.products[0], shown: false, state: 'hidden' }] }
    renderPage(VARIETY_ONE, { 'GET /catalog': () => json(200, hidden) })

    await screen.findByText('Hidden')
    const rows = await stateRows()
    expect(rows).toHaveLength(3)
    expect(rows[2]).toHaveTextContent('Hidden')
    expect(rows[2]).toHaveTextContent('24 days')
  })

  test('with no days left and shown, the third row stays, empty', async () => {
    renderPage(VARIETY_ONE, {
      'GET /stock': () => json(200, stockOf({ ...STOCK_ROW, quantity: 0, status: 'sold_out', days_left: null })),
    })

    await screen.findByText(/\$ 11\.000 x g/)
    const rows = await stateRows()
    expect(rows).toHaveLength(3)
    expect(rows[2]).toBeEmptyDOMElement()
  })

  test('while the catalog is held the block is busy, has three rows, no digit and no "Hidden"; then it settles', async () => {
    let release: (response: Response) => void = () => undefined
    const held = new Promise<Response>((resolve) => {
      release = resolve
    })
    renderPage(VARIETY_ONE, { 'GET /catalog': () => held })

    await screen.findByRole('heading', { name: '24K Gold' })
    const block = screen.getByRole('list', { name: '24K Gold' })
    expect(block).toHaveAttribute('aria-busy', 'true')
    expect(within(block).getAllByRole('listitem')).toHaveLength(3)
    expect(block.textContent).not.toMatch(/\d/)
    expect(screen.queryByText('Hidden')).not.toBeInTheDocument()

    release(json(200, { ...CATALOG, products: [{ ...CATALOG.products[0], shown: false, state: 'hidden' }] }))
    expect(await screen.findByText('Hidden')).toBeInTheDocument()
    expect(screen.getByRole('list', { name: '24K Gold' })).not.toHaveAttribute('aria-busy')
  })

  test('a held archived catalog keeps the block busy too, with no "Hidden"', async () => {
    renderPage(VARIETY_ONE, {
      'GET /api/products/1': () => json(200, { ...VARIETY_ROW, archived: true, removal: null }),
      'GET /stock?archived=true': () => json(200, stockOf(STOCK_ROW)),
      'GET /catalog/archived': () => new Promise<Response>(() => undefined),
    })

    await screen.findByRole('heading', { name: '24K Gold' })
    const block = screen.getByRole('list', { name: '24K Gold' })
    expect(block).toHaveAttribute('aria-busy', 'true')
    expect(within(block).getAllByRole('listitem')).toHaveLength(3)
    expect(block.textContent).not.toMatch(/\d/)
    expect(screen.queryByText('Hidden')).not.toBeInTheDocument()
  })

  test('a failed catalog shows no "Hidden" for a Product hidden on the server, and the error shows', async () => {
    renderPage(VARIETY_ONE, { 'GET /catalog': () => json(500, { code: 'boom' }) })

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    const rows = await stateRows()
    expect(rows).toHaveLength(3)
    expect(screen.queryByText('Hidden')).not.toBeInTheDocument()
  })

  test('a failed archived catalog shows no "Hidden" and the error shows', async () => {
    renderPage(VARIETY_ONE, {
      'GET /api/products/1': () => json(200, { ...VARIETY_ROW, archived: true, removal: null }),
      'GET /stock?archived=true': () => json(200, stockOf(STOCK_ROW)),
      'GET /catalog/archived': () => json(500, { code: 'boom' }),
    })

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    const rows = await stateRows()
    expect(rows).toHaveLength(3)
    expect(screen.queryByText('Hidden')).not.toBeInTheDocument()
  })

  test('a Stock row that cannot be reached shows No connection, with no busy list and no figure', async () => {
    renderPage(VARIETY_ONE, { 'GET /stock': () => Promise.reject(new TypeError('Failed to fetch')) })

    expect(await screen.findByText(SIN_CONEXION_MENSAJE)).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: '24K Gold' })).not.toBeInTheDocument()
    expect(document.querySelector('[aria-busy="true"]')).toBeNull()
    expect(screen.queryByText(/\d+ g/)).not.toBeInTheDocument()
  })

  test('a failed Stock row shows the error with no busy list and no figure', async () => {
    renderPage(VARIETY_ONE, { 'GET /stock': () => json(500, { code: 'boom' }) })

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: '24K Gold' })).not.toBeInTheDocument()
    expect(document.querySelector('[aria-busy="true"]')).toBeNull()
    expect(screen.queryByText(/\d+ g/)).not.toBeInTheDocument()
  })
})

describe('a movements answer that cannot be parsed', () => {
  test('leaves the page up', async () => {
    const { queryClient } = renderPage(VARIETY_ONE, {
      'GET /stock/products/1/movements': () => new Response('<html>', { status: 200 }),
    })

    // The entries come from `GET /stock`, so only the settled movements read tells anything.
    await waitFor(() => expect(queryClient.getQueryState(keys.stockMovements('1'))?.status).toBe('error'))

    expect(await stateRows()).toHaveLength(3)
    expect(screen.queryByText(ERROR_GENERICO_MENSAJE)).not.toBeInTheDocument()
  })
})

describe('the removal action and the catalog anchor', () => {
  test.each([
    ['delete', 'Delete product', 'Archive product'],
    ['archive', 'Archive product', 'Delete product'],
  ])('with removal %s exactly %s shows, not %s', async (removal, shows, absent) => {
    renderPage(VARIETY_ONE, { 'GET /api/products/1': () => json(200, { ...VARIETY_ROW, removal }) })

    expect(await screen.findByRole('button', { name: shows })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: absent })).not.toBeInTheDocument()
  })

  test('the catalog hash scrolls to In the catalog once the held catalog arrives, not before', async () => {
    const scrollIntoView = vi.fn()
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView })
    let release: (response: Response) => void = () => undefined
    const held = new Promise<Response>((resolve) => {
      release = resolve
    })
    try {
      renderPage(`${VARIETY_ONE}#en-el-catalogo`, { 'GET /catalog': () => held })

      await screen.findByRole('heading', { name: '24K Gold' })
      expect(scrollIntoView).not.toHaveBeenCalled()
      release(json(200, CATALOG))
      const section = (await screen.findByRole('heading', { name: 'In the catalog' })).closest('section')
      await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1))
      expect(scrollIntoView.mock.contexts[0]).toBe(section)
    } finally {
      Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
    }
  })
})

describe("the page's product id against the catalog's product_id", () => {
  const TWO = pathTo(VARIETY, { id: 2 })
  const TWO_ROW = aProduct({ id: 2, name: 'Otra', current_price: null })

  function answersFor(two: Answers): Answers {
    return {
      'GET /api/products/2': () => json(200, TWO_ROW),
      'GET /api/products/2/prices': () => json(200, []),
      'GET /stock/products/2/movements': () => json(200, []),
      ...two,
    }
  }

  test("a live page reads the catalog row whose product_id is its own, not the first row's", async () => {
    const catalog = {
      ...CATALOG,
      products: [
        { product_id: 1, name: '24K Gold', emoji: null, indica_share: null, aroma: null, description: null, shown: true, state: 'in' },
        { product_id: 2, name: 'Otra', emoji: null, indica_share: null, aroma: null, description: null, shown: false, state: 'hidden' },
      ],
    } satisfies Catalog
    renderPage(TWO, answersFor({ 'GET /catalog': () => json(200, catalog) }))

    expect(await screen.findByText('Hidden')).toBeInTheDocument()
  })

  test("an archived page reads the archived attributes whose product_id is its own", async () => {
    const attributes = [
      { product_id: 1, name: '24K Gold', shown: true, emoji: null, indica_share: null, aroma: null, description: null },
      { product_id: 2, name: 'Otra', shown: false, emoji: null, indica_share: null, aroma: null, description: null },
    ] satisfies ArchivedAttributes[]
    renderPage(
      TWO,
      answersFor({
        'GET /api/products/2': () => json(200, { ...TWO_ROW, archived: true, removal: null }),
        'GET /stock?archived=true': () => json(200, stockOf(STOCK_ROW)),
        'GET /catalog/archived': () => json(200, attributes),
      }),
    )

    expect(await screen.findByText('Hidden')).toBeInTheDocument()
  })
})

describe('the icon and text rule', () => {
  test("a live page's actions carry an icon hidden from assistive technology, their names stay the words", async () => {
    renderPage(VARIETY_ONE)

    await screen.findByRole('link', { name: '+ Entry' })
    for (const name of ['+ Entry', 'New price', 'Take from stock']) {
      const link = screen.getByRole('link', { name })
      expect(link.querySelectorAll('svg')).toHaveLength(1)
      expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    }
  })

  test("a price row's delete is the icon-only delete: no word, a 44 px class and its current name", async () => {
    renderPage(VARIETY_ONE)

    const deletes = await screen.findAllByRole('button', { name: 'Delete this price' })
    expect(deletes.length).toBeGreaterThan(0)
    for (const button of deletes) {
      expect(button).toHaveClass('boton-icono')
      expect(button.textContent).toBe('')
      expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    }
  })

  test('"Delete product" is the critical icon + text action with its current word as its name', async () => {
    renderPage(VARIETY_ONE, { 'GET /api/products/1': () => json(200, { ...VARIETY_ROW, removal: 'delete' }) })

    const button = await screen.findByRole('button', { name: 'Delete product' })
    expect(button).toHaveClass('boton--critico')
    expect(button).not.toHaveClass('boton-icono')
    expect(button.textContent).toBe('Delete product')
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  test('what the live page keeps as text is only its links and the switch; Archive product has its icon', async () => {
    renderPage(VARIETY_ONE, { 'GET /api/products/1': () => json(200, { ...VARIETY_ROW, removal: 'archive' }) })

    await screen.findByRole('link', { name: '+ Entry' })
    expect(await screen.findByRole('button', { name: 'Archive product' })).toBeInTheDocument()
    const problems = iconAndTextProblems(screen.getByRole('main'))
    // The low-stock switch is a switch with its label beside it, no icon and no visible text
    // of its own (the rule's helper reads any text-less button as an icon-only control).
    expect(problems.filter((problem) => !problem.includes('Warn when running low'))).toEqual([])
  })

  test('an archived variety keeps only Restore, with its icon', async () => {
    renderPage(VARIETY_ONE, {
      'GET /api/products/1': () => json(200, { ...VARIETY_ROW, archived: true, removal: null }),
      'GET /stock?archived=true': () => json(200, stockOf(STOCK_ROW)),
    })

    expect(await screen.findByRole('button', { name: 'Restore' })).toBeInTheDocument()
    expect(iconAndTextProblems(screen.getByRole('main'))).toEqual([])
  })
})

describe("an archived variety's summary line and its one action", () => {
  const ARCHIVED: Answers = {
    'GET /api/products/1': () => json(200, { ...VARIETY_ROW, archived: true, removal: null }),
    'GET /stock?archived=true': () => json(200, stockOf(STOCK_ROW)),
  }

  test.each([
    ['hidden', false, true],
    ['shown', true, false],
  ])('a %s one says Archived, and Hidden only when hidden, with no status mark nor days left', async (_name, shown, hidden) => {
    renderPage(VARIETY_ONE, { ...ARCHIVED, 'GET /catalog/archived': () => json(200, [archivedRow(shown)]) })

    await screen.findByText(/\$ 11\.000 x g/)
    const rows = await stateRows()
    expect(rows).toHaveLength(3)
    expect(rows[0]).toHaveTextContent(/^18 g\s*Archived$/)
    expect(rows[1]).toHaveTextContent('$ 11.000 x g')
    expect(screen.getByText('Archived', { selector: '.insignia' })).toHaveClass('insignia')
    expect(screen.queryByText('Hidden') !== null).toBe(hidden)
    expect(rows[2]).toHaveTextContent(hidden ? 'Hidden' : /^$/)
    expect(screen.queryByText(/baja|ok|sold out|no entries/)).not.toBeInTheDocument()
    expect(screen.queryByText(/24 days/)).not.toBeInTheDocument()
  })

  test('its grams show as a figure even when negative, and no price says No price', async () => {
    renderPage(VARIETY_ONE, {
      ...ARCHIVED,
      'GET /api/products/1': () => json(200, { ...NO_PRICE_ROW, archived: true, removal: null }),
      'GET /stock?archived=true': () => json(200, stockOf({ ...STOCK_ROW, quantity: -4, status: 'sold_out' })),
    })

    await screen.findByText(/No price: cannot be sold/)
    const rows = await stateRows()
    expect(rows[0]).toHaveTextContent('-4 g')
    expect(rows[1]).toHaveTextContent('No price: cannot be sold')
  })

  test('Restore is the only action: no entry, price, withdrawal, archive or delete', async () => {
    renderPage(VARIETY_ONE, ARCHIVED)

    await screen.findByRole('button', { name: 'Restore' })
    const main = screen.getByRole('main')
    const buttons = within(main).getAllByRole('button').map((button) => button.textContent)
    expect(buttons.filter((name) => name !== '')).toEqual(['Restore'])
    expect(within(main).queryByRole('button', { name: 'Delete product' })).toBeNull()
    expect(within(main).queryByRole('button', { name: 'Archive product' })).toBeNull()
    for (const name of ['+ Entry', 'New price', 'Take from stock']) {
      expect(within(main).queryByRole('link', { name })).toBeNull()
    }
  })
})

describe("an archived variety's four sections, read-only", () => {
  const ARCHIVED: Answers = {
    'GET /api/products/1': () => json(200, { ...VARIETY_ROW, archived: true, removal: null }),
    'GET /stock?archived=true': () => json(200, stockOf(STOCK_ROW)),
    'GET /catalog/archived': () => json(200, [archivedRow(false)]),
  }

  test('Stock and entries, Precios, Low stock warning and In the catalog are all shown, none editable', async () => {
    renderPage(VARIETY_ONE, ARCHIVED)

    const section = async (name: string) => within((await screen.findByRole('heading', { name })).closest('section')!)
    const stock = await section('Stock and entries')
    expect(stock.getAllByRole('listitem')).toHaveLength(3)
    expect(stock.getByRole('link', { name: 'See all' })).toBeInTheDocument()
    const prices = await section('Prices')
    expect(prices.getByRole('link', { name: 'See all' })).toBeInTheDocument()
    expect(prices.queryByRole('button', { name: 'Delete this price' })).toBeNull()
    const warning = await section('Low stock warning')
    expect(warning.getByText('Warn me below 20 g')).toBeInTheDocument()
    expect(warning.queryByText(/Avisando/)).toBeNull()
    const catalog = await section('In the catalog')
    expect(catalog.getByText('Not shown')).toBeInTheDocument()
    expect(catalog.getByText('🍪')).toBeInTheDocument()
    expect(catalog.getByText('70 %')).toBeInTheDocument()
    expect(catalog.getByText('Galletita y vainilla')).toBeInTheDocument()
    const main = screen.getByRole('main')
    expect(within(main).queryByRole('switch')).toBeNull()
    expect(within(main).queryByRole('button', { name: /^Edit/ })).toBeNull()
  })

  test('a threshold that is off reads Warning off', async () => {
    renderPage(VARIETY_ONE, {
      ...ARCHIVED,
      'GET /stock?archived=true': () => json(200, stockOf({ ...STOCK_ROW, threshold: null, status: 'ok' })),
    })

    expect(await screen.findByText('Warning off')).toBeInTheDocument()
  })
})

describe('the price rows in the Product\'s own Unit', () => {
  const BULK_ROW = (minimum: number | null) => [
    { id: 3, effective_from: '2026-09-25', list_price: 11000, bulk_price: 10000, bulk_minimum: minimum, vip_price: null },
  ]
  function pricesFor(unit: string, minimum: number | null): Answers {
    return {
      'GET /api/products/1': () => json(200, { ...VARIETY_ROW, unit }),
      'GET /api/products/1/prices': () => json(200, BULK_ROW(minimum)),
    }
  }

  test.each([
    ['kilogram', 1.5, 'From 1,5 kg · $ 10.000'],
    ['unit', 6, 'From 6 u · $ 10.000'],
    ['gram', 1250, 'From 1.250 g · $ 10.000'],
  ])('a Product in %s with a Bulk minimum of %s reads "%s"', async (unit, minimum, line) => {
    renderPage(VARIETY_ONE, pricesFor(unit, minimum))

    const prices = within((await screen.findByRole('heading', { name: 'Prices' })).closest('section')!)
    expect(await prices.findByText(line)).toBeInTheDocument()
  })

  test('a Product with an unknown Unit reads Bulk price: <price>, with no minimum and no gram', async () => {
    renderPage(VARIETY_ONE, pricesFor('pound', 1250))

    const prices = within((await screen.findByRole('heading', { name: 'Prices' })).closest('section')!)
    expect(await prices.findByText('Bulk price: $ 10.000')).toBeInTheDocument()
    expect(prices.queryByText(/^From /)).not.toBeInTheDocument()
    expect(prices.queryByText(/1\.250|\bg\b/)).not.toBeInTheDocument()
  })

  test('a known Unit with no Bulk minimum shows no Bulk line', async () => {
    renderPage(VARIETY_ONE, pricesFor('kilogram', null))

    const prices = within((await screen.findByRole('heading', { name: 'Prices' })).closest('section')!)
    expect(await prices.findByText('$ 11.000')).toBeInTheDocument()
    expect(prices.queryByText(/^From |^Bulk price/)).not.toBeInTheDocument()
  })

  test('the Archived product page writes the minimum in the Product\'s Unit too', async () => {
    renderPage(VARIETY_ONE, {
      ...pricesFor('kilogram', 1.5),
      'GET /api/products/1': () => json(200, { ...VARIETY_ROW, unit: 'kilogram', archived: true, removal: null }),
      'GET /stock?archived=true': () => json(200, stockOf({ ...STOCK_ROW, unit: 'kilogram' })),
      'GET /catalog/archived': () => json(200, [archivedRow(false)]),
    })

    const prices = within((await screen.findByRole('heading', { name: 'Prices' })).closest('section')!)
    expect(await prices.findByText('From 1,5 kg · $ 10.000')).toBeInTheDocument()
    expect(prices.queryByRole('button', { name: 'Delete this price' })).toBeNull()
  })
})

describe('the actions and the sections', () => {
  test('"+ Entry" opens the entry form with this variety, "New price" its price form', async () => {
    renderPage(VARIETY_ONE)

    expect(await screen.findByRole('link', { name: '+ Entry' })).toHaveAttribute('href', `${STOCK_ENTRY_NEW}?variety=1`)
    expect(screen.getByRole('link', { name: 'New price' })).toHaveAttribute('href', pathTo(VARIETY_PRICE_NEW, { id: 1 }))
  })

  test('the page is a detail: "‹ Products", the bar with its +, and "New sale" in the rail alone', async () => {
    const { router } = renderPage(VARIETY_ONE)

    const back = await screen.findByRole('button', { name: '‹ Products' })
    // The rail is in the markup on a phone too (CSS hides it): it is the first navigation.
    const [rail] = screen.getAllByRole('navigation', { name: 'Navigation' })
    expect(screen.getAllByRole('link', { name: /New sale/ })).toEqual([within(rail as HTMLElement).getByRole('link', { name: 'New sale' })])
    expect(screen.getByRole('link', { name: 'Vender' })).toBeInTheDocument()
    expect(screen.getAllByRole('navigation').length).toBeGreaterThan(0)
    await userEvent.click(back)
    await waitFor(() => expect(router.state.location.pathname).toBe(VARIETIES))
  })

  test('Stock and entries carries this variety\'s last 3 entries and "See all"', async () => {
    renderPage(VARIETY_ONE)

    const section = (await screen.findByRole('heading', { name: 'Stock and entries' })).closest('section')
    expect(section).not.toBeNull()
    const inside = within(section as HTMLElement)
    expect(inside.getByText('10 g')).toBeInTheDocument()
    expect(inside.getByText('20 g')).toBeInTheDocument()
    expect(inside.getByText('30 g')).toBeInTheDocument()
    expect(inside.queryByText('40 g')).not.toBeInTheDocument()
    expect(inside.queryByText('99 g')).not.toBeInTheDocument()
    expect(inside.getByRole('link', { name: 'See all' })).toHaveAttribute('href', pathTo(VARIETY_ENTRIES, { id: 1 }))
  })

  test('"Take from stock" opens the withdrawal form with this variety already chosen', async () => {
    renderPage(pathTo(VARIETY, { id: 1 }))

    expect(await screen.findByRole('link', { name: 'Take from stock' })).toHaveAttribute(
      'href',
      withdrawalNewFor(1),
    )
  })

  test('a withdrawal in Stock and entries says its reason and a minus sign, mixed with entries, and opens its detail', async () => {
    renderPage(pathTo(VARIETY, { id: 1 }), {
      'GET /stock/products/1/movements': () =>
        json(200, [
          { ...ENTRIES[0], kind: 'entry' },
          { kind: 'withdrawal', id: 5, date: '2026-09-25', reason_id: 7, reason_name: 'Samples', unit: 'gram', quantity: 5.5 },
          { ...ENTRIES[2], kind: 'entry' },
          { ...ENTRIES[3], kind: 'entry' },
        ]),
    })

    const section = (await screen.findByRole('heading', { name: 'Stock and entries' })).closest('section')
    const inside = within(section as HTMLElement)
    const reason = await inside.findByText(/Samples/)
    expect(reason.closest('li')).toHaveTextContent('−5,5 g')
    expect(reason.closest('a')).toHaveAttribute('href', pathTo(WITHDRAWAL, { id: 5 }))
    expect(inside.getByText('10 g')).toBeInTheDocument()
    expect(inside.getByText('20 g')).toBeInTheDocument()
    expect(inside.queryByText('30 g')).not.toBeInTheDocument()
  })

  test('Precios carries the last 3 prices, "In force today" and "See all"', async () => {
    renderPage(VARIETY_ONE)

    const section = (await screen.findByRole('heading', { name: 'Prices' })).closest('section')
    const inside = within(section as HTMLElement)
    expect(inside.getAllByText(/Effective from/)).toHaveLength(3)
    expect(inside.getByText('In force today')).toBeInTheDocument()
    expect(inside.queryByText('$ 9.800')).not.toBeInTheDocument()
    expect(inside.getByRole('link', { name: 'See all' })).toHaveAttribute('href', pathTo(VARIETY_PRICES, { id: 1 }))
  })


  test('Precios follows the switches: each rule shows only while it is on, and comes back when on again', async () => {
    renderPage(pathTo(VARIETY, { id: 1 }), {
      'GET /pricing-settings': () => json(200, { is_bulk_pricing: false, is_vip_customers: true }),
      'GET /api/products/1/prices': () =>
        json(200, [{ ...PRICES[1], vip_price: 9000 }, { ...PRICES[0], vip_price: null }]),
    })

    const section = (await screen.findByRole('heading', { name: 'Prices' })).closest('section')
    const inside = within(section as HTMLElement)
    expect(await inside.findByText('VIP price · $ 9.000')).toBeInTheDocument()
    expect(inside.queryByText(/Desde/)).not.toBeInTheDocument()
  })

  test('Precios shows no VIP price while Clientes VIP is off', async () => {
    renderPage(pathTo(VARIETY, { id: 1 }), {
      'GET /pricing-settings': () => json(200, { is_bulk_pricing: true, is_vip_customers: false }),
    })

    const section = (await screen.findByRole('heading', { name: 'Prices' })).closest('section')
    const inside = within(section as HTMLElement)
    expect(await inside.findByText('From 10 g · $ 10.000')).toBeInTheDocument()
    expect(inside.queryByText(/VIP/)).not.toBeInTheDocument()
  })

  test("an archived variety's Precios follows the switches too, read-only", async () => {
    renderPage(pathTo(VARIETY, { id: 1 }), {
      'GET /api/products/1': () => json(200, { ...VARIETY_ROW, archived: true }),
      'GET /stock?archived=true': () => json(200, stockOf(STOCK_ROW)),
      'GET /pricing-settings': () => json(200, { is_bulk_pricing: true, is_vip_customers: false }),
      'GET /api/products/1/prices': () => json(200, [{ ...PRICES[1], vip_price: 9000 }, PRICES[0]]),
    })

    const section = (await screen.findByRole('heading', { name: 'Prices' })).closest('section')
    const inside = within(section as HTMLElement)
    expect(await inside.findAllByText(/Effective from/)).not.toHaveLength(0)
    expect(inside.queryByText(/VIP/)).not.toBeInTheDocument()
    expect(inside.queryByRole('button', { name: 'Delete this price' })).toBeNull()
  })
  test('only those two sections carry "See all"', async () => {
    renderPage(VARIETY_ONE)

    await screen.findByRole('heading', { name: 'Prices' })
    expect(screen.getAllByRole('link', { name: 'See all' })).toHaveLength(2)
  })

  test('Low stock warning reads the saved threshold, with a switch and "Edit"', async () => {
    renderPage(VARIETY_ONE)

    const section = (await screen.findByRole('heading', { name: 'Low stock warning' })).closest('section')
    const inside = within(section as HTMLElement)
    expect(inside.getByText('Warning: 18 g left')).toBeInTheDocument()
    expect(inside.getByRole('switch')).toBeChecked()
    expect(inside.getByRole('button', { name: /Edit/ })).toBeInTheDocument()
  })

  test.each([
    ['no threshold', { threshold: null, status: 'ok', quantity: 90, days_left: 60 }, 'Warning off'],
    ['a threshold not reached', { threshold: 15, status: 'ok', quantity: 90, days_left: 60 }, 'Warn me below 15 g'],
  ])('Low stock warning with %s', async (_name, patch, expected) => {
    renderPage(VARIETY_ONE, { 'GET /stock': () => json(200, stockOf({ ...STOCK_ROW, ...patch })) })

    expect(await screen.findByText(expected)).toBeInTheDocument()
  })

  test('In the catalog reads shown, emoji, % indica and aroma, with "Edit"', async () => {
    renderPage(VARIETY_ONE)

    const section = (await screen.findByRole('heading', { name: 'In the catalog' })).closest('section')
    const inside = within(section as HTMLElement)
    expect(await inside.findByText('🍪')).toBeInTheDocument()
    expect(inside.getByText('70 %')).toBeInTheDocument()
    expect(inside.getByText('Galletita y vainilla')).toBeInTheDocument()
    expect(inside.getByText('Shown')).toBeInTheDocument()
    expect(inside.getByRole('button', { name: /Edit/ })).toBeInTheDocument()
    expect(section).toHaveAttribute('id', 'en-el-catalogo')
  })

  test('In the catalog tells a hidden variety by word', async () => {
    const hidden = { ...CATALOG, products: [{ ...CATALOG.products[0], shown: false, state: 'hidden' }] }
    renderPage(VARIETY_ONE, { 'GET /catalog': () => json(200, hidden) })

    const section = (await screen.findByRole('heading', { name: 'In the catalog' })).closest('section')
    expect(await within(section as HTMLElement).findByText('Not shown')).toBeInTheDocument()
  })
})

describe('gone and foreign varieties', () => {
  test('a variety that is not there, or is another business\'s, shows "That is gone."', async () => {
    renderPage(VARIETY_ONE, {
      'GET /api/products/1': () => json(404, { code: 'variety.not_found' }),
      'GET /api/products/1/prices': () => json(404, { code: 'variety.not_found' }),
    })

    expect(await screen.findByText('That is gone.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Products' })).toHaveAttribute('href', VARIETIES)
  })

  test('VarietyRoute: an id that is not a whole number is gone, and the API is never asked', async () => {
    const { fetchMock } = renderPage(pathTo(VARIETY, { id: 'abc' }))

    expect(await screen.findByText('That is gone.')).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('the openers push a history entry, so Back closes the form', () => {
  test('"Edit" on Low stock warning pushes the threshold form', async () => {
    const user = userEvent.setup()
    const { router } = renderPage(VARIETY_ONE)

    const section = (await screen.findByRole('heading', { name: 'Low stock warning' })).closest('section')
    await user.click(within(section as HTMLElement).getByRole('button', { name: /Edit/ }))

    expect(router.state.location.pathname).toBe(VARIETY_ONE)
    expect(router.state.location.state).toEqual({ form: 'threshold' })
    await router.navigate(-1)
    expect(router.state.location.state).toBeNull()
  })

  test('"Edit" on In the catalog pushes the catalog form', async () => {
    const user = userEvent.setup()
    const { router } = renderPage(VARIETY_ONE)

    const section = (await screen.findByRole('heading', { name: 'In the catalog' })).closest('section')
    await user.click(within(section as HTMLElement).getByRole('button', { name: /Edit/ }))

    expect(router.state.location.state).toEqual({ form: 'catalog' })
  })

  test('turning the warning on opens the form and calls nothing', async () => {
    const user = userEvent.setup()
    const { router, fetchMock } = renderPage(VARIETY_ONE, {
      'GET /stock': () => json(200, stockOf({ ...STOCK_ROW, threshold: null, status: 'ok', quantity: 90, days_left: 60 })),
    })

    await user.click(await screen.findByRole('switch'))

    expect(router.state.location.state).toEqual({ form: 'threshold' })
    expect(writes(fetchMock)).toEqual([])
  })

  test.each([
    ['an unknown form name', { form: 'bogus' }],
    ['a form that is not a string', { form: 7 }],
    ['a state with no form', { other: 'rename' }],
    ['a state that is not an object', 'rename'],
  ])('%s renders no form and no placeholder', async (_name, state) => {
    const { router } = renderPage(VARIETY_ONE)
    await screen.findByRole('heading', { name: 'Prices' })
    await act(() => router.navigate('.', { state }))

    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
    expect(screen.queryByText('Edit product')).not.toBeInTheDocument()
    expect(screen.queryByText(/Próximamente/)).not.toBeInTheDocument()
  })
})

describe('renaming from the page', () => {
  test('"Edit" next to the name pushes {form: "rename"} and shows the rename form', async () => {
    const user = userEvent.setup()
    const { router } = renderPage(VARIETY_ONE)

    await user.click(await screen.findByRole('button', { name: 'Edit product' }))

    expect(router.state.location.state).toEqual({ form: 'rename' })
    expect(await screen.findByText('Edit product')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('24K Gold')
  })

  test('"Close" goes back by history and the form is gone', async () => {
    const user = userEvent.setup()
    const { router } = renderPage(VARIETY_ONE)
    await user.click(await screen.findByRole('button', { name: 'Edit product' }))

    await user.click(await screen.findByRole('button', { name: 'Close' }))

    await waitFor(() => expect(router.state.location.state).toBeNull())
    expect(screen.queryByText('Edit product')).not.toBeInTheDocument()
  })

  test('Back closes the form', async () => {
    const user = userEvent.setup()
    const { router } = renderPage(VARIETY_ONE)
    await user.click(await screen.findByRole('button', { name: 'Edit product' }))
    await screen.findByText('Edit product')

    await act(() => router.navigate(-1))

    expect(screen.queryByText('Edit product')).not.toBeInTheDocument()
  })

  test('saving renames, closes the form and toasts "Product saved"', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderPage(VARIETY_ONE, {
      'PATCH /api/products/1': () => json(200, { ...VARIETY_ROW, name: 'Gold' }),
    })
    await user.click(await screen.findByRole('button', { name: 'Edit product' }))
    const field = await screen.findByLabelText('Name')
    await user.clear(field)
    await user.type(field, 'Gold')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Product saved')).toBeInTheDocument()
    expect(screen.queryByText('Edit product')).not.toBeInTheDocument()
    expect(writes(fetchMock)).toEqual(['PATCH /api/products/1'])
  })

  test('leaving with a changed name asks first, and keeping stays on the form', async () => {
    const user = userEvent.setup()
    const { router } = renderPage(VARIETY_ONE)
    await user.click(await screen.findByRole('button', { name: 'Edit product' }))
    await user.type(await screen.findByLabelText('Name'), ' 2')

    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(await screen.findByText('Discard the change?')).toBeInTheDocument()
    const confirm = screen.getByRole('alertdialog', { name: 'Discard the change?' })
    expect(within(confirm).getByText(resolveKey(englishBundle(), 'onboarding:discardDetail'))).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'No, keep typing' }))
    expect(screen.getByLabelText('Name')).toHaveValue('24K Gold 2')
    expect(router.state.location.state).toEqual({ form: 'rename' })
  })

  test('discarding leaves the form without saving', async () => {
    const user = userEvent.setup()
    const { router, fetchMock } = renderPage(VARIETY_ONE)
    await user.click(await screen.findByRole('button', { name: 'Edit product' }))
    await user.type(await screen.findByLabelText('Name'), ' 2')
    await user.click(screen.getByRole('button', { name: 'Close' }))

    await user.click(await screen.findByRole('button', { name: 'Yes, discard it' }))

    await waitFor(() => expect(router.state.location.state).toBeNull())
    expect(writes(fetchMock)).toEqual([])
  })

  test('a name already taken is refused inline and keeps what was typed', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, { 'PATCH /api/products/1': () => json(409, { code: 'variety.name_taken' }) })
    await user.click(await screen.findByRole('button', { name: 'Edit product' }))
    const field = await screen.findByLabelText('Name')
    await user.clear(field)
    await user.type(field, 'Otra')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('A product with that name already exists')
    expect(screen.getByLabelText(/^Name/)).toHaveValue('Otra')
  })
})

describe('the Unit a Product is sold by', () => {
  test('an active Product reads its Unit near the name, as text', async () => {
    renderPage(VARIETY_ONE, { 'GET /api/products/1': () => json(200, { ...VARIETY_ROW, unit: 'liter' }) })

    expect(await screen.findByText('Sold by: Liter')).toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })

  test('an archived Product reads its Unit too', async () => {
    renderPage(VARIETY_ONE, {
      'GET /api/products/1': () => json(200, { ...VARIETY_ROW, unit: 'unit', archived: true }),
      'GET /stock?archived=true': () => json(200, stockOf(STOCK_ROW)),
    })

    expect(await screen.findByText('Sold by: Unit')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit product' })).not.toBeInTheDocument()
  })

  test('a Unit the front does not know draws no line, and the form checks none', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, { 'GET /api/products/1': () => json(200, { ...VARIETY_ROW, unit: 'stone' }) })

    await user.click(await screen.findByRole('button', { name: 'Edit product' }))

    expect(await screen.findByRole('radiogroup', { name: 'Sold by' })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { checked: true })).not.toBeInTheDocument()
    expect(screen.queryByText(/^Sold by:/)).not.toBeInTheDocument()
  })

  test('the form is handed the Product\'s lock', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, { 'GET /api/products/1': () => json(200, { ...VARIETY_ROW, unit_locked: true }) })

    await user.click(await screen.findByRole('button', { name: 'Edit product' }))

    expect(await screen.findByText(/^Can't change: this Product already has/)).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'Unit' })).not.toBeInTheDocument()
  })

  test('a Product with a Price entry of any date warns that saved prices keep their amounts', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, { 'GET /api/products/1': () => json(200, NO_PRICE_ROW) })
    await user.click(await screen.findByRole('button', { name: 'Edit product' }))

    await user.click(await screen.findByRole('radio', { name: 'Unit' }))

    expect(screen.getByText('Saved prices keep their amounts, now per u.')).toBeInTheDocument()
  })

  test('leaving with only a picked Unit asks first', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderPage(VARIETY_ONE)
    await user.click(await screen.findByRole('button', { name: 'Edit product' }))
    await user.click(await screen.findByRole('radio', { name: 'Unit' }))

    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(await screen.findByText('Discard the change?')).toBeInTheDocument()
    expect(writes(fetchMock)).toEqual([])
  })
})

describe('turning the warning off', () => {
  test('saves {quantity: null}, keeps the switch on and disabled until the server answers, then flips and toasts', async () => {
    const user = userEvent.setup()
    let release: (response: Response) => void = () => undefined
    let stock = stockOf(STOCK_ROW)
    const { fetchMock } = renderPage(VARIETY_ONE, {
      'GET /stock': () => json(200, stock),
      'PUT /stock/products/1/threshold': () => {
        throw new Error('replaced below')
      },
    })
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        const key = `${init?.method ?? 'GET'} ${url}`
        if (key === 'PUT /stock/products/1/threshold') {
          return new Promise<Response>((resolve) => {
            release = resolve
          })
        }
        return (fetchMock as unknown as (u: string, i?: RequestInit) => Promise<Response>)(url, init)
      }),
    )

    const toggle = await screen.findByRole('switch')
    await user.click(toggle)

    expect(toggle).toBeChecked()
    expect(toggle).toBeDisabled()
    stock = stockOf({ ...STOCK_ROW, threshold: null, status: 'ok', quantity: 90, days_left: 60 })
    release(json(200, { ...STOCK_ROW, threshold: null }))

    expect(await screen.findByText('Warning off')).toBeInTheDocument()
    expect(screen.getByRole('switch')).not.toBeChecked()
    expect(screen.getByRole('switch')).toBeEnabled()
    expect(await screen.findByText('Warning saved')).toBeInTheDocument()
  })

  test('a refusal leaves the switch on and says so inline', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, {
      'PUT /stock/products/1/threshold': () => json(422, { code: 'stock.threshold_invalid' }),
    })

    const toggle = await screen.findByRole('switch')
    await user.click(toggle)

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('switch')).toBeChecked()
    expect(screen.getByRole('switch')).toBeEnabled()
    expect(screen.queryByText('Warning saved')).not.toBeInTheDocument()
  })

  test('a dropped network leaves the switch on and shows the no-network state', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderPage(VARIETY_ONE)
    const base = fetchMock.getMockImplementation() as (u: string, i?: RequestInit) => Promise<Response>
    fetchMock.mockImplementation((url: string, init?: RequestInit) =>
      init?.method === 'PUT' ? Promise.reject(new TypeError('Failed to fetch')) : base(url, init),
    )

    await user.click(await screen.findByRole('switch'))

    expect(await screen.findByText(SIN_CONEXION_MENSAJE)).toBeInTheDocument()
    expect(screen.getByRole('switch')).toBeChecked()
  })
})

describe('Low stock warning: the form', () => {
  const OFF = { ...STOCK_ROW, threshold: null, status: 'ok', quantity: 90, days_left: 60 }

  test('the section is read-only until "Edit" opens the form with the saved amount', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE)

    const section = (await screen.findByRole('heading', { name: 'Low stock warning' })).closest('section') as HTMLElement
    expect(screen.queryByLabelText('Warn when below')).not.toBeInTheDocument()
    await user.click(within(section).getByRole('button', { name: 'Edit warning' }))

    expect(await screen.findByLabelText('Warn when below')).toHaveValue('20')
    expect(screen.getByRole('button', { name: 'Save the warning' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument()
  })

  test('turning the warning on opens an empty form, and closing it leaves the warning off', async () => {
    const user = userEvent.setup()
    const { router, fetchMock } = renderPage(VARIETY_ONE, { 'GET /stock': () => json(200, stockOf(OFF)) })

    await user.click(await screen.findByRole('switch'))
    expect(await screen.findByLabelText('Warn when below')).toHaveValue('')
    await user.click(screen.getByRole('button', { name: 'Close' }))

    await waitFor(() => expect(router.state.location.state).toBeNull())
    expect(screen.queryByLabelText('Warn when below')).not.toBeInTheDocument()
    expect(screen.getByRole('switch')).not.toBeChecked()
    expect(screen.getByText('Warning off')).toBeInTheDocument()
    expect(writes(fetchMock)).toEqual([])
  })

  test('saving puts the typed grams, closes the form, toasts and asks stock and the catalog again', async () => {
    const user = userEvent.setup()
    let stock = stockOf(OFF)
    const { fetchMock } = renderPage(VARIETY_ONE, {
      'GET /stock': () => json(200, stock),
      'PUT /stock/products/1/threshold': () => {
        stock = stockOf({ ...STOCK_ROW, threshold: 15.5 })
        return json(200, { ...STOCK_ROW, threshold: 15.5 })
      },
    })
    await user.click(await screen.findByRole('switch'))
    await user.type(await screen.findByLabelText('Warn when below'), '15,5')
    await user.click(screen.getByRole('button', { name: 'Save the warning' }))

    expect(await screen.findByText('Warning saved')).toBeInTheDocument()
    expect(screen.queryByLabelText('Warn when below')).not.toBeInTheDocument()
    expect(putOf(fetchMock)).toEqual({ url: '/stock/products/1/threshold', body: { quantity: 15.5 } })
    await waitFor(() => expect(reads(fetchMock, 'GET /stock')).toBe(2))
    await waitFor(() => expect(reads(fetchMock, 'GET /catalog')).toBe(2))
    expect(await screen.findByRole('switch')).toBeChecked()
  })

  test('a server-refused amount shows in the form message and keeps what was typed', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, { 'PUT /stock/products/1/threshold': () => json(422, { code: 'stock.threshold_invalid' }) })
    await user.click(await screen.findByRole('button', { name: 'Edit warning' }))
    const field = await screen.findByRole('textbox', { name: 'Warn when below' })
    await user.clear(field)
    await user.type(field, '5')
    await user.click(screen.getByRole('button', { name: 'Save the warning' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Check the threshold entered')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.getByRole('textbox', { name: 'Warn when below' })).toHaveValue('5')
  })

  test('text that is no amount is refused under the field without asking the server', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderPage(VARIETY_ONE)
    await user.click(await screen.findByRole('button', { name: 'Edit warning' }))
    const field = await screen.findByRole('textbox', { name: 'Warn when below' })
    await user.clear(field)
    await user.type(field, 'mucho')
    await user.click(screen.getByRole('button', { name: 'Save the warning' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a quantity above 0.')
    expect(field).toHaveAccessibleDescription('Enter a quantity above 0.')
    expect(writes(fetchMock)).toEqual([])
  })

  test('a variety that is gone while saving shows "That is gone."', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, { 'PUT /stock/products/1/threshold': () => json(404, { code: 'variety.not_found' }) })
    await user.click(await screen.findByRole('button', { name: 'Edit warning' }))
    await user.type(await screen.findByLabelText('Warn when below'), '1')
    await user.click(screen.getByRole('button', { name: 'Save the warning' }))

    expect(await screen.findByText('That is gone.')).toBeInTheDocument()
  })

  test('Back closes the form', async () => {
    const user = userEvent.setup()
    const { router } = renderPage(VARIETY_ONE)
    await user.click(await screen.findByRole('button', { name: 'Edit warning' }))
    await screen.findByLabelText('Warn when below')

    await act(() => router.navigate(-1))

    expect(screen.queryByLabelText('Warn when below')).not.toBeInTheDocument()
  })

  test('typed text is asked about before leaving; keeping stays, discarding closes', async () => {
    const user = userEvent.setup()
    const { router, fetchMock } = renderPage(VARIETY_ONE)
    await user.click(await screen.findByRole('button', { name: 'Edit warning' }))
    await user.type(await screen.findByLabelText('Warn when below'), '5')
    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(await screen.findByText('Discard the change?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'No, keep typing' }))
    expect(screen.getByLabelText('Warn when below')).toHaveValue('205')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(await screen.findByRole('button', { name: 'Yes, discard it' }))

    await waitFor(() => expect(router.state.location.state).toBeNull())
    expect(writes(fetchMock)).toEqual([])
  })

  test('closing an untouched form does not ask', async () => {
    const user = userEvent.setup()
    const { router } = renderPage(VARIETY_ONE)
    await user.click(await screen.findByRole('button', { name: 'Edit warning' }))
    await user.click(await screen.findByRole('button', { name: 'Close' }))

    await waitFor(() => expect(router.state.location.state).toBeNull())
    expect(screen.queryByText('Discard the change?')).not.toBeInTheDocument()
  })

  test('a reload with the form open reopens it with the saved amount', async () => {
    renderPage(VARIETY_ONE, {}, { form: 'threshold' })

    expect(await screen.findByLabelText('Warn when below')).toHaveValue('20')
  })
})

describe('In the catalog: the form', () => {
  const section = async () =>
    (await screen.findByRole('heading', { name: 'In the catalog' })).closest('section') as HTMLElement

  // Defined here, not spied on: jsdom has no `scrollIntoView` and an earlier test of this file removes its stand-in.
  const scrollIntoView = vi.fn()

  beforeEach(() => {
    scrollIntoView.mockReset()
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView })
  })

  afterEach(() => {
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  })

  const SAVED_DESCRIPTION = 'Cosecha de verano.\nSe entrega seca.'

  const catalogWith = (description: string | null) => ({
    ...CATALOG,
    products: [{ ...CATALOG.products[0], description }, CATALOG.products[1]],
  })

  /** The server as the form sees it: the catalog read answers what the last PUT stored, blank as none. */
  function storing(initial: string | null): { answers: Answers; sent: string[] } {
    let stored = initial
    const sent: string[] = []
    const answers: Answers = {
      'GET /catalog': () => json(200, catalogWith(stored)),
      'PUT /catalog/products/1': () => {
        const body = lastBody() as { description: string }
        sent.push(body.description)
        stored = body.description.trim() === '' ? null : body.description
        return json(200, catalogWith(stored))
      },
    }
    return { answers, sent }
  }

  function lastBody(): unknown {
    const calls = vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === 'PUT')
    return JSON.parse(calls.at(-1)?.[1]?.body as string) as unknown
  }

  const openForm = async (user: ReturnType<typeof userEvent.setup>) =>
    user.click(within(await section()).getByRole('button', { name: 'Edit catalog' }))
  const descriptionBox = () => screen.getByRole('textbox', { name: 'Description' })
  const save = async (user: ReturnType<typeof userEvent.setup>) =>
    user.click(screen.getByRole('button', { name: 'Save the catalog' }))

  test('the section is read-only until "Edit" opens one form holding the five saved values', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, { 'GET /catalog': () => json(200, catalogWith(SAVED_DESCRIPTION)) })

    const before = await section()
    expect(screen.queryByLabelText('Emoji')).not.toBeInTheDocument()
    await user.click(within(before).getByRole('button', { name: 'Edit catalog' }))

    expect(await screen.findByLabelText('Emoji')).toHaveValue('🍪')
    expect(screen.getByLabelText('% indica')).toHaveValue('70')
    expect(screen.getByLabelText('Aroma/flavor')).toHaveValue('Galletita y vainilla')
    expect(screen.getByRole('switch', { name: 'Show in the catalog' })).toBeChecked()
    expect(descriptionBox()).toHaveValue(SAVED_DESCRIPTION)
    expect(screen.getAllByRole('textbox').at(-1)).toBe(descriptionBox())
    expect(screen.getByRole('button', { name: 'Save the catalog' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument()
  })

  test('saving puts the five values, closes the form, toasts and asks the catalog again', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderPage(VARIETY_ONE, {
      'PUT /catalog/products/1': () => json(200, CATALOG),
    })
    await user.click(within(await section()).getByRole('button', { name: 'Edit catalog' }))
    await user.click(screen.getByRole('switch', { name: 'Show in the catalog' }))
    const aroma = screen.getByLabelText('Aroma/flavor')
    await user.clear(aroma)
    await user.type(aroma, 'Cítrico')
    await user.clear(screen.getByLabelText('Emoji'))
    await user.click(screen.getByRole('button', { name: 'Save the catalog' }))

    expect(await screen.findByText('Catalog saved')).toBeInTheDocument()
    expect(screen.queryByLabelText('Emoji')).not.toBeInTheDocument()
    expect(putOf(fetchMock)).toEqual({
      url: '/catalog/products/1',
      body: { shown: false, emoji: null, indica_share: 70, aroma: 'Cítrico', description: '' },
    })
    await waitFor(() => expect(reads(fetchMock, 'GET /catalog')).toBe(2))
  })

  test('a written description is shown on the page with its line breaks, and emptying it removes the row', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, storing(null).answers)
    await openForm(user)
    expect(descriptionBox()).toHaveValue('')
    await user.type(descriptionBox(), 'Línea uno{Enter}Línea dos')
    await save(user)

    expect(await screen.findByText('Catalog saved')).toBeInTheDocument()
    expect(await screen.findByText('Línea uno\nLínea dos', { normalizer: (text) => text })).toBeInTheDocument()

    await openForm(user)
    await user.clear(descriptionBox())
    await save(user)

    await waitFor(() => expect(within(screen.getByRole('main')).queryByText('Description')).not.toBeInTheDocument())
  })

  test.each([
    ['surrounding blank space, emoji and line breaks', '  🌿 Fresca\n\nMuy rica 👨‍👩‍👧  \n'],
    ['only blank space', '  \n \n'],
  ])('the description is sent exactly as the box holds it: %s', async (_name, text) => {
    const user = userEvent.setup()
    const server = storing(null)
    renderPage(VARIETY_ONE, server.answers)
    await openForm(user)
    await user.click(descriptionBox())
    await user.paste(text)
    await save(user)

    await screen.findByText('Catalog saved')
    expect(server.sent).toEqual([text])
  })

  test('changing only another attribute sends the saved description back unchanged', async () => {
    const user = userEvent.setup()
    const server = storing(`  ${SAVED_DESCRIPTION}  `)
    renderPage(VARIETY_ONE, server.answers)
    await openForm(user)
    await user.type(screen.getByLabelText('Aroma/flavor'), '!')
    await save(user)

    await screen.findByText('Catalog saved')
    expect(server.sent).toEqual([`  ${SAVED_DESCRIPTION}  `])
  })

  test('an unsaved description is asked about before closing', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderPage(VARIETY_ONE)
    await openForm(user)
    await user.type(descriptionBox(), 'Nueva')
    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(await screen.findByText('Discard the change?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'No, keep typing' }))
    expect(descriptionBox()).toHaveValue('Nueva')
    expect(writes(fetchMock)).toEqual([])
  })

  test('a pasted text over the limit is kept whole and the button stays enabled', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE)
    await openForm(user)
    await user.click(descriptionBox())
    await user.paste('a'.repeat(600))

    expect(descriptionBox()).toHaveValue('a'.repeat(600))
    expect(screen.getByRole('button', { name: 'Save the catalog' })).toBeEnabled()
  })

  const tooLong = () => json(422, { code: 'catalog.description_too_long' })

  test('a refused description shows under its field, keeps everything typed, and clears on typing there', async () => {
    const user = userEvent.setup()
    let refused = true
    const { fetchMock } = renderPage(VARIETY_ONE, {
      'PUT /catalog/products/1': () => (refused ? tooLong() : json(200, CATALOG)),
    })
    await openForm(user)
    expect(descriptionBox()).not.toHaveAccessibleDescription()
    await user.type(screen.getByLabelText('Emoji'), 'x')
    await user.clear(screen.getByLabelText('% indica'))
    await user.type(screen.getByLabelText('% indica'), '40')
    await user.type(screen.getByLabelText('Aroma/flavor'), ' y menta')
    await user.click(descriptionBox())
    await user.paste('a'.repeat(501))
    await save(user)

    expect(await screen.findByRole('alert')).toHaveTextContent('The description is too long')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(descriptionBox()).toHaveAccessibleDescription('The description is too long')
    expect(descriptionBox()).toHaveValue('a'.repeat(501))
    expect(screen.getByLabelText(/^Emoji/)).toHaveValue('🍪x')
    expect(screen.getByLabelText(/^% indica/)).toHaveValue('40')
    expect(screen.getByLabelText(/^Aroma\/flavor/)).toHaveValue('Galletita y vainilla y menta')
    expect(screen.getByRole('button', { name: 'Save the catalog' })).toBeEnabled()

    await user.type(descriptionBox(), '{Backspace}')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(descriptionBox()).not.toHaveAccessibleDescription()

    refused = false
    await save(user)
    expect(await screen.findByText('Catalog saved')).toBeInTheDocument()
    expect(writes(fetchMock)).toHaveLength(2)
  })

  test('typing in Description leaves another field\'s refusal where it is', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, { 'PUT /catalog/products/1': () => json(422, { code: 'catalog.aroma_too_long' }) })
    await openForm(user)
    await save(user)
    await screen.findByRole('alert')

    await user.type(descriptionBox(), 'Nueva')

    expect(screen.getByRole('alert')).toHaveTextContent('The aroma is too long')
    expect(descriptionBox()).not.toHaveAccessibleDescription()
  })

  describe('on the phone', () => {
    test('each refused save brings the description refusal into view', async () => {
      stubViewport('phone')
      const user = userEvent.setup()
      renderPage(VARIETY_ONE, { 'PUT /catalog/products/1': tooLong })
      await openForm(user)

      await save(user)
      await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1))
      expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByRole('alert'))
      expect(scrollIntoView).toHaveBeenLastCalledWith({ block: 'nearest' })

      await save(user)
      await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(2))
      expect(scrollIntoView.mock.contexts[1]).toBe(screen.getByRole('alert'))
    })

    test.each(['catalog.emoji_invalid', 'catalog.indica_share_invalid', 'catalog.aroma_too_long'])(
      '%s never scrolls',
      async (code) => {
        stubViewport('phone')
        const user = userEvent.setup()
        renderPage(VARIETY_ONE, { 'PUT /catalog/products/1': () => json(422, { code }) })
        await openForm(user)
        await save(user)

        await screen.findByRole('alert')
        expect(scrollIntoView).not.toHaveBeenCalled()
      },
    )
  })

  test('a too-long aroma is refused under its own field and keeps everything typed', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, {
      'PUT /catalog/products/1': () => json(422, { code: 'catalog.aroma_too_long' }),
    })
    await user.click(within(await section()).getByRole('button', { name: 'Edit catalog' }))
    await user.type(screen.getByLabelText('Emoji'), 'x')
    await user.clear(screen.getByLabelText('% indica'))
    await user.type(screen.getByLabelText('% indica'), '40')
    await user.type(screen.getByLabelText('Aroma/flavor'), ' larguísimo')
    await user.click(screen.getByRole('button', { name: 'Save the catalog' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The aroma is too long')
    expect(alert.closest('label')).toHaveTextContent('Aroma/flavor')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(screen.getByLabelText(/^Aroma\/flavor/)).toHaveValue('Galletita y vainilla larguísimo')
    expect(screen.getByLabelText(/^Emoji/)).toHaveValue('🍪x')
    expect(screen.getByLabelText(/^% indica/)).toHaveValue('40')
  })

  test.each([
    ['catalog.emoji_invalid', 'Emoji', 'Enter exactly one emoji'],
    ['catalog.indica_share_invalid', '% indica', 'The indica percentage goes from 0 to 100'],
  ])('%s is shown under %s only', async (code, label, message) => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, { 'PUT /catalog/products/1': () => json(422, { code }) })
    await user.click(within(await section()).getByRole('button', { name: 'Edit catalog' }))
    await user.type(screen.getByLabelText('Aroma/flavor'), '!')
    await user.click(screen.getByRole('button', { name: 'Save the catalog' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(message)
    expect(alert.closest('label')).toHaveTextContent(label)
  })

  test('an index that is not whole digits is refused under its field without asking the server', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderPage(VARIETY_ONE)
    await user.click(within(await section()).getByRole('button', { name: 'Edit catalog' }))
    await user.clear(screen.getByLabelText('% indica'))
    await user.type(screen.getByLabelText('% indica'), '7,5')
    await user.click(screen.getByRole('button', { name: 'Save the catalog' }))

    const alert = await screen.findByRole('alert')
    expect(alert.closest('label')).toHaveTextContent('% indica')
    expect(writes(fetchMock)).toEqual([])
  })

  test('a variety that is gone while saving shows "That is gone."', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, { 'PUT /catalog/products/1': () => json(404, { code: 'catalog.variety_not_found' }) })
    await user.click(within(await section()).getByRole('button', { name: 'Edit catalog' }))
    await user.click(screen.getByRole('button', { name: 'Save the catalog' }))

    expect(await screen.findByText('That is gone.')).toBeInTheDocument()
  })

  test('Back closes the form', async () => {
    const user = userEvent.setup()
    const { router } = renderPage(VARIETY_ONE)
    await user.click(within(await section()).getByRole('button', { name: 'Edit catalog' }))
    await screen.findByLabelText('Emoji')

    await act(() => router.navigate(-1))

    expect(screen.queryByLabelText('Emoji')).not.toBeInTheDocument()
  })

  test('typed text is asked about before leaving; keeping stays, discarding closes without saving', async () => {
    const user = userEvent.setup()
    const { router, fetchMock } = renderPage(VARIETY_ONE)
    await user.click(within(await section()).getByRole('button', { name: 'Edit catalog' }))
    await user.type(screen.getByLabelText('Aroma/flavor'), ' y menta')
    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(await screen.findByText('Discard the change?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'No, keep typing' }))
    expect(screen.getByLabelText('Aroma/flavor')).toHaveValue('Galletita y vainilla y menta')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(await screen.findByRole('button', { name: 'Yes, discard it' }))

    await waitFor(() => expect(router.state.location.state).toBeNull())
    expect(writes(fetchMock)).toEqual([])
  })

  test('closing an untouched form does not ask', async () => {
    const user = userEvent.setup()
    const { router } = renderPage(VARIETY_ONE)
    await user.click(within(await section()).getByRole('button', { name: 'Edit catalog' }))
    await user.click(await screen.findByRole('button', { name: 'Close' }))

    await waitFor(() => expect(router.state.location.state).toBeNull())
    expect(screen.queryByText('Discard the change?')).not.toBeInTheDocument()
  })

  test('a reload with the form open reopens it with the saved values', async () => {
    renderPage(VARIETY_ONE, {}, { form: 'catalog' })

    expect(await screen.findByLabelText('Aroma/flavor')).toHaveValue('Galletita y vainilla')
    expect(screen.getByLabelText('Emoji')).toHaveValue('🍪')
  })

  test('the form never carries a maxLength: the length rule is the server\'s', async () => {
    renderPage(VARIETY_ONE, {}, { form: 'catalog' })
    await screen.findByLabelText('Aroma/flavor')

    for (const input of screen.getAllByRole('textbox')) expect(input).not.toHaveAttribute('maxLength')
  })
})

describe('Low stock warning in the Product\'s own Unit', () => {
  const KILO = { ...STOCK_ROW, unit: 'kilogram', quantity: 0.5, threshold: 1.5, status: 'ok', days_left: 9 }
  const UNIT = { ...STOCK_ROW, unit: 'unit', quantity: 12, threshold: 3, status: 'low' }
  const NO_UNIT = { product_id: 1, quantity: 18, status: 'low', sold_out_since: null, threshold: 20, days_left: 24 }

  async function sectionOf(): Promise<HTMLElement> {
    return (await screen.findByRole('heading', { name: 'Low stock warning' })).closest('section') as HTMLElement
  }

  test('a kilogram, a unit and a gram Product each read their own Unit', async () => {
    renderPage(VARIETY_ONE, { 'GET /stock': () => json(200, stockOf(KILO)) })
    expect(within(await sectionOf()).getByText('Warn me below 1,5 kg')).toBeInTheDocument()
    cleanup()
    renderPage(VARIETY_ONE, { 'GET /stock': () => json(200, stockOf(UNIT)) })
    expect(within(await sectionOf()).getByText('Warning: 12 u left')).toBeInTheDocument()
    cleanup()
    renderPage(VARIETY_ONE)
    expect(within(await sectionOf()).getByText('Warning: 18 g left')).toBeInTheDocument()
  })

  test('a row with no unit is refused with the whole Stock answer: the generic error, no section and no form', async () => {
    const OFF_NO_UNIT = { ...NO_UNIT, threshold: null, status: 'ok' }
    renderPage(VARIETY_ONE, { 'GET /stock': () => json(200, stockOf(OFF_NO_UNIT)) }, { form: 'threshold' })
    expect(await screen.findByText(ERROR_GENERICO_MENSAJE)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Low stock warning' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Warn when below')).not.toBeInTheDocument()
  })

  test('with a warning on and no unit the page shows the generic error and never a gram line', async () => {
    renderPage(VARIETY_ONE, { 'GET /stock': () => json(200, stockOf(NO_UNIT)) })
    expect(await screen.findByText(ERROR_GENERICO_MENSAJE)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Low stock warning' })).not.toBeInTheDocument()
    expect(screen.queryByText(/\sg\b/)).not.toBeInTheDocument()
  })

  test('kilogram refuses 1,234 in kilograms and keeps the text, then saves 1,5', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderPage(VARIETY_ONE, { 'GET /stock': () => json(200, stockOf(KILO)), 'PUT /stock/products/1/threshold': () => json(200, KILO) }, { form: 'threshold' })
    const field = await screen.findByLabelText('Warn when below')
    expect(field).toHaveValue('1,5')
    expect(field).toHaveAttribute('inputmode', 'decimal')
    await user.clear(field)
    await user.type(field, '1,234')
    await user.click(screen.getByRole('button', { name: 'Save the warning' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Kilos allow up to 2 decimals.')
    expect(field).toHaveValue('1,234')
    expect(fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === 'PUT')).toBe(false)
    await user.clear(field)
    await user.type(field, '1,5{Enter}')
    await waitFor(() => expect(putOf(fetchMock).body).toEqual({ quantity: 1.5 }))
  })

  test('unit refuses 2,5 as whole numbers only, with the numeric keyboard', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, { 'GET /stock': () => json(200, stockOf(UNIT)) }, { form: 'threshold' })
    const field = await screen.findByLabelText('Warn when below')
    expect(field).toHaveAttribute('inputmode', 'numeric')
    await user.clear(field)
    await user.type(field, '2,5{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('Units take whole numbers only.')
    expect(field).toHaveValue('2,5')
  })

  test('gram refuses 1,234 in its own words and keeps the decimal keyboard', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, {}, { form: 'threshold' })
    const field = await screen.findByRole('textbox', { name: 'Warn when below' })
    expect(field).toHaveAttribute('inputmode', 'decimal')
    await user.clear(field)
    await user.type(field, '1,234{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('Grams allow up to 2 decimals.')
    expect(field).toHaveValue('1,234')
  })

  test('empty, zero and invalid text are refused above zero in every Unit', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, { 'GET /stock': () => json(200, stockOf(KILO)) }, { form: 'threshold' })
    const field = await screen.findByRole('textbox', { name: 'Warn when below' })
    for (const text of ['0', 'abc']) {
      await user.clear(field)
      await user.type(field, `${text}{Enter}`)
      expect(await screen.findByRole('alert')).toHaveTextContent('Enter a quantity above 0.')
    }
    await user.clear(field)
    await user.type(field, '{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a quantity above 0.')
  })

  test('the suffix shows the Unit abbreviation and is not part of the name', async () => {
    renderPage(VARIETY_ONE, { 'GET /stock': () => json(200, stockOf(KILO)) }, { form: 'threshold' })
    const field = await screen.findByRole('textbox', { name: 'Warn when below' })
    expect(screen.getByText('kg')).toBeInTheDocument()
    expect(field).toHaveAccessibleName('Warn when below')
  })
})

describe('Low stock warning: what is refused in the field and what is sent', () => {
  const KILO = { ...STOCK_ROW, unit: 'kilogram', quantity: 0.5, threshold: 1.5, status: 'ok', days_left: 9 }
  const UNIT = { ...STOCK_ROW, unit: 'unit', quantity: 12, threshold: 3, status: 'low' }
  const OFF_UNIT = { ...UNIT, threshold: null, status: 'ok' }
  const save = () => screen.getByRole('button', { name: 'Save the warning' })
  const fieldOf = () => screen.findByRole('textbox', { name: 'Warn when below' })

  test.each([
    ['empty', '', 'Enter a quantity above 0.'],
    ['0', '0', 'Enter a quantity above 0.'],
    ['2,5', '2,5', 'Units take whole numbers only.'],
  ])('%s is refused in unit with its own text and no request', async (_name, typed, text) => {
    const user = userEvent.setup()
    const { fetchMock } = renderPage(VARIETY_ONE, { 'GET /stock': () => json(200, stockOf(OFF_UNIT)) }, { form: 'threshold' })
    const field = await fieldOf()
    if (typed !== '') await user.type(field, typed)
    await user.click(save())

    expect(await screen.findByRole('alert')).toHaveTextContent(text)
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(field).toHaveAccessibleDescription(text)
    expect(writes(fetchMock)).toEqual([])
  })

  test.each([
    ['1,25 in kilogram', 'kilogram', '1,25', 1.25],
    ['12,5 in gram', 'gram', '12,5', 12.5],
    ['0,07 in gram', 'gram', '0,07', 0.07],
    ['1250 in gram', 'gram', '1250', 1250],
  ])('%s sends the typed quantity exactly', async (_name, unit, typed, quantity) => {
    const user = userEvent.setup()
    const row = { ...STOCK_ROW, unit, threshold: null, status: 'ok' }
    const { fetchMock } = renderPage(
      VARIETY_ONE,
      { 'GET /stock': () => json(200, stockOf(row)), 'PUT /stock/products/1/threshold': () => json(200, row) },
      { form: 'threshold' },
    )
    await user.type(await fieldOf(), typed)
    await user.click(save())

    await waitFor(() => expect(putOf(fetchMock).body).toEqual({ quantity }))
  })

  test('a blur on a refused amount shows it once, and typing does not show it', async () => {
    const user = userEvent.setup()
    renderPage(VARIETY_ONE, { 'GET /stock': () => json(200, stockOf(OFF_UNIT)) }, { form: 'threshold' })
    const field = await fieldOf()
    await user.type(field, '2,5')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.tab()

    expect(await screen.findByRole('alert')).toHaveTextContent('Units take whole numbers only.')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
  })

  describe('after stock.threshold_invalid', () => {
    async function refused(typed: string) {
      const user = userEvent.setup()
      const rendered = renderPage(
        VARIETY_ONE,
        {
          'GET /stock': () => json(200, stockOf(KILO)),
          'PUT /stock/products/1/threshold': () => json(422, { code: 'stock.threshold_invalid' }),
        },
        { form: 'threshold' },
      )
      const field = await fieldOf()
      await user.clear(field)
      await user.type(field, typed)
      await user.click(save())
      expect(await screen.findByRole('alert')).toHaveTextContent('Check the threshold entered')
      return { user, field, ...rendered }
    }

    test('a blur with no change keeps the message', async () => {
      const { user, field } = await refused('3')
      await user.click(field)
      await user.tab()

      expect(screen.getByRole('alert')).toHaveTextContent('Check the threshold entered')
      expect(screen.getAllByRole('alert')).toHaveLength(1)
    })

    test('a blur that only reformats 1,50 to 1,5 keeps the message', async () => {
      const { user, field } = await refused('1,50')
      await user.click(field)
      await user.tab()

      expect(field).toHaveValue('1,5')
      expect(screen.getByRole('alert')).toHaveTextContent('Check the threshold entered')
    })

    test('typing clears the message', async () => {
      const { user, field } = await refused('3')
      await user.type(field, '1')

      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    test('a later reread that makes the field refuse leaves one message, the field\'s', async () => {
      const user = userEvent.setup()
      let stock = stockOf(KILO)
      renderPage(
        VARIETY_ONE,
        {
          'GET /stock': () => json(200, stock),
          'PUT /stock/products/1/threshold': () => json(422, { code: 'stock.threshold_invalid' }),
        },
        { form: 'threshold' },
      )
      const field = await fieldOf()
      await user.clear(field)
      await user.type(field, '2,5')
      await user.click(save())
      expect(await screen.findByRole('alert')).toHaveTextContent('Check the threshold entered')

      stock = stockOf(UNIT)
      await act(async () => {
        window.dispatchEvent(new Event('visibilitychange'))
      })

      expect(await screen.findByText('Units take whole numbers only.')).toBeInTheDocument()
      expect(screen.getAllByRole('alert')).toHaveLength(1)
      expect(screen.queryByText('Check the threshold entered')).not.toBeInTheDocument()
    })
  })

  describe('quantity.too_many_decimals', () => {
    const REFUSED = () => json(422, { code: 'quantity.too_many_decimals', detail: 'API words' })

    test('with the second GET /stock held open: Save is disabled, nothing is sent or shown, and on release the field refuses in the new Unit', async () => {
      const user = userEvent.setup()
      let reads = 0
      let release: (response: Response) => void = () => undefined
      const { fetchMock } = renderPage(
        VARIETY_ONE,
        {
          'GET /stock': () => {
            reads += 1
            return reads === 1 ? json(200, stockOf(KILO)) : new Promise<Response>((resolve) => { release = resolve })
          },
          'PUT /stock/products/1/threshold': REFUSED,
        },
        { form: 'threshold' },
      )
      const field = await fieldOf()
      await user.clear(field)
      await user.type(field, '2,5')
      await user.click(save())

      await waitFor(() => expect(save()).toBeDisabled())
      expect(screen.getByRole('button', { name: 'Close' })).toBeEnabled()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(writes(fetchMock)).toEqual(['PUT /stock/products/1/threshold'])
      expect(field).toHaveValue('2,5')

      release(json(200, stockOf(UNIT)))

      expect(await screen.findByText('Units take whole numbers only.')).toBeInTheDocument()
      expect(screen.getAllByRole('alert')).toHaveLength(1)
      expect(screen.getByText('u')).toBeInTheDocument()
      expect(save()).toBeEnabled()
      expect(field).toHaveValue('2,5')
      expect(writes(fetchMock)).toEqual(['PUT /stock/products/1/threshold'])
    })

    test('with the same Unit: no message, Save is enabled again and a second tap sends a second PUT', async () => {
      const user = userEvent.setup()
      const { fetchMock } = renderPage(
        VARIETY_ONE,
        { 'GET /stock': () => json(200, stockOf(KILO)), 'PUT /stock/products/1/threshold': REFUSED },
        { form: 'threshold' },
      )
      const field = await fieldOf()
      await user.clear(field)
      await user.type(field, '1,25')
      await user.click(save())

      await waitFor(() => expect(writes(fetchMock)).toHaveLength(1))
      await waitFor(() => expect(save()).toBeEnabled())
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      expect(field).toHaveValue('1,25')

      await user.click(save())
      await waitFor(() => expect(writes(fetchMock)).toHaveLength(2))
      await waitFor(() => expect(save()).toBeEnabled())
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })
  })

  describe('what counts as a change', () => {
    test('an untouched form whose threshold changes under it never reports dirty', async () => {
      const user = userEvent.setup()
      const onDirtyChange = vi.fn()
      const client = new QueryClient()
      const view = (threshold: number | null) => (
        <QueryClientProvider client={client}>
          <ThresholdForm
            varietyId={1}
            threshold={threshold}
            unit="gram"
            onDone={() => undefined}
            onCancel={() => undefined}
            onDirtyChange={onDirtyChange}
            onGone={() => undefined}
          />
        </QueryClientProvider>
      )
      const { rerender } = render(view(12.5))
      rerender(view(30))

      expect(screen.getByRole('textbox', { name: 'Warn when below' })).toHaveValue('12,5')
      expect(onDirtyChange).not.toHaveBeenCalledWith(true)
      await user.type(screen.getByRole('textbox', { name: 'Warn when below' }), '1')
      expect(onDirtyChange).toHaveBeenLastCalledWith(true)
    })

    test('12,50 over a saved 12,5 is not dirty, and saving it calls nothing after onDone', async () => {
      const user = userEvent.setup()
      const onDirtyChange = vi.fn()
      const onDone = vi.fn()
      const onGone = vi.fn()
      vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(json(200, { ...STOCK_ROW, threshold: 12.5 }))))
      render(
        <QueryClientProvider client={new QueryClient()}>
          <ThresholdForm
            varietyId={1}
            threshold={12.5}
            unit="gram"
            onDone={onDone}
            onCancel={() => undefined}
            onDirtyChange={onDirtyChange}
            onGone={onGone}
          />
        </QueryClientProvider>,
      )
      const field = screen.getByRole('textbox', { name: 'Warn when below' })
      await user.clear(field)
      await user.type(field, '12,50')
      await user.click(screen.getByRole('button', { name: 'Save the warning' }))

      await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
      expect(onDirtyChange).toHaveBeenLastCalledWith(false)
      expect(onGone).not.toHaveBeenCalled()
      const calls = onDirtyChange.mock.calls.length
      await act(async () => undefined)
      expect(onDirtyChange.mock.calls.length).toBe(calls)
    })
  })
})

describe('an archived variety\'s threshold section in the Product\'s own Unit', () => {
  const archivedWith = (row: Record<string, unknown>): Answers => ({
    'GET /api/products/1': () => json(200, { ...VARIETY_ROW, archived: true, removal: null }),
    'GET /stock?archived=true': () => json(200, stockOf(row)),
    'GET /catalog/archived': () => json(200, [archivedRow(false)]),
  })

  async function warningSection(): Promise<ReturnType<typeof within>> {
    return within((await screen.findByRole('heading', { name: 'Low stock warning' })).closest('section')!)
  }

  test.each([
    ['kilogram', { ...STOCK_ROW, unit: 'kilogram', threshold: 1.5 }, 'Warn me below 1,5 kg'],
    ['unit', { ...STOCK_ROW, unit: 'unit', threshold: 3 }, 'Warn me below 3 u'],
    ['gram', STOCK_ROW, 'Warn me below 20 g'],
  ])('a %s row states its stored setting in its own Unit', async (_name, row, text) => {
    renderPage(VARIETY_ONE, archivedWith(row))
    expect((await warningSection()).getByText(text)).toBeInTheDocument()
  })

  test('a row with a threshold and no unit is refused with the whole answer: the generic error, never grams', async () => {
    const { unit: _unit, ...noUnit } = STOCK_ROW
    renderPage(VARIETY_ONE, archivedWith(noUnit))
    expect(await screen.findByText(ERROR_GENERICO_MENSAJE)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Low stock warning' })).not.toBeInTheDocument()
    expect(screen.queryByText(/\sg$/)).toBeNull()
  })
})
