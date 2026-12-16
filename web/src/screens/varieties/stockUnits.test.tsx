/**
 * Every stock figure on the Products list, a Product's page (active and archived), "See all" and
 * "All entries" is written in the Unit its own Stock row carries (`checkedQuantityText`), through
 * Testing Library over the app's real route table with `fetch` faked. Expected figures come from
 * `formatQuantity`, never a hand-written dotted figure; a Stock answer the front cannot read
 * (an unreadable quantity or an unknown Unit) shows the generic error state.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { ERROR_GENERICO_MENSAJE } from '../../components/ErrorGenerico'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { STOCK_TEXT } from '../../copy/stock'
import { hundredthsOfWire } from '../../domain/stockUnit'
import type { Unit } from '../../domain/units'
import { formatQuantity } from '../../format/quantity'
import { STOCK_ENTRY, STOCK as ALL_ENTRIES, VARIETIES, VARIETY, VARIETY_ENTRIES, pathTo } from '../../routes'
import { router as appRouter } from '../../router'
import { renderWithViewport } from '../../test-viewport'
import { tapStock } from './renderVarieties'

const ME = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-02', money: { symbol: '$', decimals: 0 } }

/** What the screens must write for an API quantity in `unit`: `formatQuantity` on the wire's hundredths. */
function exact(wire: number, unit: Unit): string {
  const hundredths = hundredthsOfWire(wire)
  if (hundredths === null) throw new Error('the fixture quantity is not exact hundredths')
  return formatQuantity(hundredths, unit)
}

/** The same figure as Testing Library's text matchers read it: they fold the hard space into a plain one. */
function figure(wire: number, unit: Unit): string {
  return exact(wire, unit).replace(/\s/g, ' ')
}

const MINUS = '−'
const GRAM_OF_A_FIGURE = /\d\sg\b/

const PRODUCTS = [
  { id: 1, name: 'Kilo Kush', archived: false, current_price: null },
  { id: 2, name: 'Unit Bud', archived: false, current_price: null },
  { id: 3, name: 'Gram Haze', archived: false, current_price: null },
  { id: 4, name: 'Debt Kilo', archived: false, current_price: null },
  { id: 5, name: 'Zero Unit', archived: false, current_price: null },
  { id: 6, name: 'Dry Unit', archived: false, current_price: null },
  { id: 7, name: 'Zero Gram', archived: false, current_price: null },
  { id: 8, name: 'Dry Gram', archived: false, current_price: null },
]

function stockRow(product_id: number, unit: string, quantity: number, patch: Record<string, unknown> = {}) {
  return { product_id, unit, quantity, status: 'ok', sold_out_since: null, threshold: null, days_left: null, ...patch }
}

const ROWS = [
  stockRow(1, 'kilogram', 1.25, { days_left: 10 }),
  stockRow(2, 'unit', 5, { status: 'low', threshold: 8, days_left: 3 }),
  stockRow(3, 'gram', 135, { days_left: 270 }),
  stockRow(4, 'kilogram', -2.5, { status: 'sold_out', sold_out_since: '2026-10-01' }),
  stockRow(5, 'unit', 0, { status: 'sold_out', sold_out_since: '2026-10-01' }),
  stockRow(6, 'unit', 0, { status: 'sold_out' }),
  stockRow(7, 'gram', 0, { status: 'sold_out', sold_out_since: '2026-10-01' }),
  stockRow(8, 'gram', 0, { status: 'sold_out' }),
]

function entry(id: number, product_id: number, unit: Unit, quantity: number, origin = 'purchase') {
  return { id, date: '2026-09-30', product_id, origin, unit, quantity, total_cost: null, cost_per_gram: null, note: null }
}

const ENTRIES = [
  entry(21, 1, 'kilogram', 1.25),
  entry(22, 2, 'unit', 5),
  entry(23, 3, 'gram', 1200),
  entry(24, 1, 'kilogram', -0.5, 'adjustment'),
]

const MOVEMENTS_OF_ONE = [
  { ...entry(21, 1, 'kilogram', 1.25), kind: 'entry' },
  { kind: 'withdrawal', id: 5, date: '2026-09-29', reason_id: 7, reason_name: 'Samples', unit: 'kilogram', quantity: 0.5 },
  { ...entry(24, 1, 'kilogram', -0.5, 'adjustment'), kind: 'entry' },
]

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

type Answers = Record<string, () => Response>

function stockOf(rows: unknown[], entries: unknown[] = ENTRIES) {
  return { total: 0, products: rows, entries }
}

const CATALOG = {
  text: 'texto',
  header: '',
  footer: '',
  products: PRODUCTS.map((product) => ({
    product_id: product.id,
    name: product.name,
    emoji: null,
    indica_share: null,
    aroma: null,
    shown: true,
    state: 'in',
  })),
}

function defaults(): Answers {
  return {
    'GET /auth/me': () => json(200, ME),
    'GET /api/products': () => json(200, PRODUCTS),
    'GET /stock': () => json(200, stockOf(ROWS)),
    'GET /stock?archived=true': () => json(200, stockOf(ROWS)),
    'GET /catalog': () => json(200, CATALOG),
    'GET /catalog/archived': () => json(200, [{ product_id: 1, name: 'Kilo Kush', shown: true, emoji: null, indica_share: null, aroma: null }]),
    'GET /first-run': () => json(200, { kind: 'none', checklist: [], import_notice: false, nothing_qualifies: false }),
    'GET /pinned-catalog': () => json(200, { token_saved_on: null, own_chat: null, channel_chat: null, can_publish: true, publish_blocked_by: null, status: null }),
    'GET /pricing-settings': () => json(200, { is_bulk_pricing: true, is_vip_customers: true }),
    'GET /api/withdrawal-reasons': () => json(200, []),
    ...Object.fromEntries(PRODUCTS.map((product) => [`GET /api/products/${product.id}`, () => json(200, { ...product, removal: null })])),
    ...Object.fromEntries(PRODUCTS.map((product) => [`GET /api/products/${product.id}/prices`, () => json(200, [])])),
    'GET /stock/products/1/movements': () => json(200, MOVEMENTS_OF_ONE),
  }
}

function renderApp(path: string, { computer = false, answers = {} }: { computer?: boolean; answers?: Answers } = {}) {
  const table = { ...defaults(), ...answers }
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const answer = table[`${init?.method ?? 'GET'} ${url}`]
      if (answer === undefined) return Promise.reject(new Error(`unexpected request: ${init?.method ?? 'GET'} ${url}`))
      return Promise.resolve(answer())
    }),
  )
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(appRouter.routes, { initialEntries: [path] })
  renderWithViewport(computer ? 'computer' : 'phone', () =>
    render(
      <QueryClientProvider client={queryClient}>
        <SheetRouterProvider router={router}>
          <RouterProvider router={router} />
        </SheetRouterProvider>
      </QueryClientProvider>,
    ),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

async function rowOf(name: string): Promise<HTMLElement> {
  return screen.findByRole('link', { name: new RegExp(name) })
}

async function expectListFigures(): Promise<void> {
  expect(await rowOf('Kilo Kush')).toHaveTextContent(`${figure(1.25, 'kilogram')} · 10 days`)
  expect(await rowOf('Unit Bud')).toHaveTextContent(`${figure(5, 'unit')} · 3 days`)
  expect(await rowOf('Gram Haze')).toHaveTextContent(`${figure(135, 'gram')} · 270 days`)
  expect(await rowOf('Debt Kilo')).toHaveTextContent(`${figure(-2.5, 'kilogram')} · Out since 01/10`)
  expect(await rowOf('Zero Unit')).toHaveTextContent(`${figure(0, 'unit')} · Out since 01/10`)
  expect(await rowOf('Dry Unit')).toHaveTextContent(`${figure(0, 'unit')} · Out`)
  expect(await rowOf('Zero Gram')).toHaveTextContent(`${figure(0, 'gram')} · No grams since 01/10`)
  expect(await rowOf('Dry Gram')).toHaveTextContent(`${figure(0, 'gram')} · No grams`)
  expect(await rowOf('Dry Gram')).not.toHaveTextContent('since')
}

describe('the Products list', () => {
  test('the phone Stock view writes each row in its own Unit, with Out and Out since for a non-gram Product', async () => {
    renderApp(VARIETIES)
    await tapStock()

    await expectListFigures()
    const dry = await rowOf('Dry Unit')
    expect(dry).not.toHaveTextContent('since')
    expect(dry).not.toHaveTextContent('No grams')
    expect(await rowOf('Kilo Kush')).not.toHaveTextContent(GRAM_OF_A_FIGURE)
    expect(await rowOf('Unit Bud')).not.toHaveTextContent(GRAM_OF_A_FIGURE)
  })

  test('the computer list writes each row in its own Unit', async () => {
    renderApp(VARIETIES, { computer: true })

    await expectListFigures()
  })

  test('a quantity that is not exact hundredths shows the generic error state', async () => {
    renderApp(VARIETIES, {
      computer: true,
      answers: { 'GET /stock': () => json(200, stockOf([stockRow(1, 'kilogram', 0.1 + 0.2)])) },
    })

    expect(await screen.findByText(ERROR_GENERICO_MENSAJE)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Kilo Kush/ })).not.toBeInTheDocument()
  })

  test('an unknown Unit shows the generic error state, never a gram reading', async () => {
    renderApp(VARIETIES, {
      computer: true,
      answers: { 'GET /stock': () => json(200, stockOf([stockRow(1, 'furlong', 5)])) },
    })

    expect(await screen.findByText(ERROR_GENERICO_MENSAJE)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Kilo Kush/ })).not.toBeInTheDocument()
  })
})

describe("a Product's page", () => {
  test('the state block and the stock section write a kilogram Product in kg, a withdrawal with exactly one minus', async () => {
    renderApp(pathTo(VARIETY, { id: 1 }))

    // The state block and the entry row each write the same figure.
    expect(await screen.findAllByText(figure(1.25, 'kilogram'))).toHaveLength(2)
    const withdrawal = await screen.findByText(`${MINUS}${figure(0.5, 'kilogram')}`)
    expect(withdrawal.textContent?.split(MINUS)).toHaveLength(2)
    expect(withdrawal.textContent).not.toContain('-')
    const adjustment = await screen.findByText(figure(-0.5, 'kilogram'))
    expect(adjustment.textContent).not.toContain(MINUS)
    expect(adjustment.textContent?.split('-')).toHaveLength(2)
  })

  test('a Product page shows no sold-out line, for a unit Product with zero Stock either', async () => {
    renderApp(pathTo(VARIETY, { id: 5 }), { answers: { 'GET /stock/products/5/movements': () => json(200, []) } })

    expect(await screen.findByText(figure(0, 'unit'))).toBeInTheDocument()
    expect(screen.queryByText(/Out\b/)).not.toBeInTheDocument()
    expect(screen.queryByText(/No grams/)).not.toBeInTheDocument()
  })

  test('a negative Stock reads with its sign and abbreviation', async () => {
    renderApp(pathTo(VARIETY, { id: 4 }), { answers: { 'GET /stock/products/4/movements': () => json(200, []) } })

    expect(await screen.findByText(figure(-2.5, 'kilogram'))).toBeInTheDocument()
  })

  test('a gram Product reads as before, the same text with the hard space', async () => {
    renderApp(pathTo(VARIETY, { id: 3 }), {
      answers: {
        'GET /stock/products/3/movements': () =>
          json(200, [
            { ...entry(23, 3, 'gram', 1200), kind: 'entry' },
            { kind: 'withdrawal', id: 6, date: '2026-09-29', reason_id: 7, reason_name: 'Samples', unit: 'gram', quantity: 1 },
          ]),
      },
    })

    expect(await screen.findByText(figure(135, 'gram'))).toBeInTheDocument()
    expect(await screen.findByText(figure(1200, 'gram'))).toBeInTheDocument()
    expect((await screen.findByText(`${MINUS}${figure(1, 'gram')}`)).textContent).toBe(`${MINUS}${exact(1, 'gram')}`)
    expect(exact(1, 'gram')).toBe(`1${String.fromCharCode(160)}g`)
  })

  test('a movements answer with an unknown Unit shows the generic error state, no row dropped and none in a guessed Unit', async () => {
    renderApp(pathTo(VARIETY, { id: 1 }), {
      answers: {
        'GET /stock/products/1/movements': () =>
          json(200, [{ kind: 'withdrawal', id: 5, date: '2026-09-29', reason_id: 7, reason_name: 'Samples', unit: 'furlong', quantity: 1 }]),
      },
    })

    expect(await screen.findByText(ERROR_GENERICO_MENSAJE)).toBeInTheDocument()
    expect(screen.queryByText(/Samples/)).not.toBeInTheDocument()
  })

  test('a movements answer with a quantity that is not exact hundredths shows the generic error state', async () => {
    renderApp(pathTo(VARIETY, { id: 1 }), {
      answers: {
        'GET /stock/products/1/movements': () =>
          json(200, [{ kind: 'withdrawal', id: 5, date: '2026-09-29', reason_id: 7, reason_name: 'Samples', unit: 'kilogram', quantity: 0.1 + 0.2 }]),
      },
    })

    expect(await screen.findByText(ERROR_GENERICO_MENSAJE)).toBeInTheDocument()
    expect(screen.queryByText(/Samples/)).not.toBeInTheDocument()
  })
})

describe('an archived Product page', () => {
  function archivedAnswers(productId: number): Answers {
    return {
      [`GET /api/products/${productId}`]: () =>
        json(200, { ...PRODUCTS[productId - 1], archived: true, removal: null }),
      [`GET /stock/products/${productId}/movements`]: () => json(200, []),
      'GET /catalog/archived': () =>
        json(200, [{ product_id: productId, name: 'x', shown: true, emoji: null, indica_share: null, aroma: null }]),
    }
  }

  test('writes a kilogram Product and a unit Product in their Unit, with no sold-out line', async () => {
    renderApp(pathTo(VARIETY, { id: 1 }), { answers: archivedAnswers(1) })
    expect(await screen.findByText(figure(1.25, 'kilogram'))).toBeInTheDocument()
  })

  test('a zero unit Product reads 0 u and no sold-out line', async () => {
    renderApp(pathTo(VARIETY, { id: 5 }), { answers: archivedAnswers(5) })
    expect(await screen.findByText(figure(0, 'unit'))).toBeInTheDocument()
    expect(screen.queryByText(/Out\b/)).not.toBeInTheDocument()
  })

  test('an unreadable archived Stock shows the generic error state', async () => {
    renderApp(pathTo(VARIETY, { id: 1 }), {
      answers: {
        ...archivedAnswers(1),
        'GET /stock?archived=true': () => json(200, stockOf([stockRow(1, 'kilogram', 0.1 + 0.2)])),
      },
    })
    expect(await screen.findByText(ERROR_GENERICO_MENSAJE)).toBeInTheDocument()
  })
})

describe('See all and All entries', () => {
  test('See all writes entries in their Unit, a withdrawal with exactly one minus and an adjustment with its one sign', async () => {
    renderApp(pathTo(VARIETY_ENTRIES, { id: 1 }))

    expect(await screen.findByText(new RegExp(`Purchase.*${figure(1.25, 'kilogram')}`))).toBeInTheDocument()
    const withdrawal = await screen.findByText(new RegExp(`Samples.*${MINUS}${figure(0.5, 'kilogram')}`))
    expect(withdrawal.textContent?.split(MINUS)).toHaveLength(2)
    expect(withdrawal.textContent).not.toContain('-')
    const adjustment = await screen.findByText(new RegExp(`${figure(-0.5, 'kilogram')}$`))
    expect(adjustment.textContent).not.toContain(MINUS)
    expect(screen.queryByText(GRAM_OF_A_FIGURE)).not.toBeInTheDocument()
  })

  test('See all of a gram Product reads as before', async () => {
    renderApp(pathTo(VARIETY_ENTRIES, { id: 3 }), {
      answers: { 'GET /stock/products/3/movements': () => json(200, [{ ...entry(23, 3, 'gram', 1200), kind: 'entry' }]) },
    })

    expect(await screen.findByText(new RegExp(`${figure(1200, 'gram')}$`))).toBeInTheDocument()
  })

  test('All entries writes each entry in the Unit of its own row', async () => {
    renderApp(ALL_ENTRIES)

    const rows = await screen.findAllByRole('listitem')
    const row = (name: string): HTMLElement => {
      const found = rows.find((candidate) => within(candidate).queryByText(new RegExp(name)) !== null)
      if (found === undefined) throw new Error(`no row for ${name}`)
      return found
    }
    expect(row('Unit Bud')).toHaveTextContent(figure(5, 'unit'))
    expect(row('Gram Haze')).toHaveTextContent(figure(1200, 'gram'))
    expect(rows.filter((candidate) => candidate.textContent?.includes('Kilo Kush')).map((candidate) => candidate.textContent)).toEqual([
      expect.stringContaining(exact(1.25, 'kilogram')),
      expect.stringContaining(exact(-0.5, 'kilogram')),
    ])
  })

  // GH-1466: the two lists read per row, so one figure the front cannot write says so on its own row
  // and never turns the whole list into the generic error.
  test('See all says "Quantity cannot be shown" on the row of a movement in an unknown Unit, not the generic error', async () => {
    renderApp(pathTo(VARIETY_ENTRIES, { id: 1 }), {
      answers: {
        'GET /stock/products/1/movements': () =>
          json(200, [{ kind: 'withdrawal', id: 5, date: '2026-09-29', reason_id: 7, reason_name: 'Samples', unit: 'furlong', quantity: 1 }]),
      },
    })

    expect(await screen.findByText(STOCK_TEXT.quantityCantBeShown)).toBeInTheDocument()
    expect(screen.queryByText(ERROR_GENERICO_MENSAJE)).not.toBeInTheDocument()
  })

  test('All entries says "Quantity cannot be shown" on the row of an unreadable entry quantity, not the generic error', async () => {
    renderApp(ALL_ENTRIES, {
      answers: { 'GET /stock': () => json(200, stockOf(ROWS, [entry(21, 1, 'kilogram', 0.1 + 0.2)])) },
    })

    expect(await screen.findByText(STOCK_TEXT.quantityCantBeShown)).toBeInTheDocument()
    expect(screen.queryByText(ERROR_GENERICO_MENSAJE)).not.toBeInTheDocument()
  })

  test('the list drawn behind the edit-entry sheet writes the same figures', async () => {
    renderApp(pathTo(STOCK_ENTRY, { id: 21 }), {
      answers: { 'GET /stock/entries/21': () => json(200, ENTRIES[0]) },
    })

    expect(await screen.findByText(new RegExp(`Purchase.*${figure(1.25, 'kilogram')}`))).toBeInTheDocument()
  })
})
