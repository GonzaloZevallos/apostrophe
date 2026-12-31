/**
 * `Variedades`, its two panes and `VariedadNueva` at the screen seam (`varieties.md`, "The
 * list"), through Testing Library over the app's real route table with `fetch` faked and the
 * viewport faked (`matchMedia`). Every status, price and "Hidden" shown is what the faked
 * API answered: nothing here asks the front to decide one.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, describe, expect, test, vi } from 'vitest'
import type { FirstRunAnswer } from '../api/firstRun'
import type { PinnedCatalog } from '../api/pinnedCatalog'
import type { VarietyStock } from '../api/stock'
import { resolveKey } from '../i18n/resolve'
import { englishBundle } from '../i18n/resources'
import { router as appRouter } from '../router'
import { renderWithViewport } from '../test-viewport'
import { expectIconAndTextRule, iconAndTextProblems } from '../test/iconAndTextRule'
import {
  STOCK as STOCK_PATH,
  STOCK_ENTRY_NEW,
  VARIETIES as VARIETIES_PATH,
  VARIETY,
  VARIETY_NEW,
  WITHDRAWAL_NEW,
  pathTo,
} from '../routes'
import { NO_PRICE_TODAY, type Variety } from './Variedades'
import { SheetRouterProvider } from '../components/useSheetStack'
import { tapStock } from './varieties/renderVarieties'
import { toast } from '../components/feedback'
import { readSegment, withSegment } from './varieties/productsSegment'
import { flipViewport } from '../test-viewport'
import { EMPTY_DETAIL, EMPTY_TITLE } from '../copy/varieties'
import { LIMITS, SAMPLES } from '../copy/limits'
import { chooseTheme } from '../theme'
import { aProduct } from '../test/products'
import { readyQuantity } from '../test/stockEntryFormHarness'

const ME = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-02', money: { symbol: '$', decimals: 0 } }

function price(list: number) {
  return { id: 1, effective_from: '2026-09-25', list_price: list, bulk_price: null, bulk_minimum: null, vip_price: null }
}

const VARIETIES = [
  aProduct({ id: 4, name: 'Sir Jack', archived: false, current_price: price(11000) }),
  aProduct({ id: 2, name: 'Golden Cookies', archived: false, current_price: price(14000) }),
  aProduct({ id: 3, name: 'Mango Bomb', archived: false, current_price: null }),
  aProduct({ id: 1, name: '24K Gold', archived: false, current_price: price(12000) }),
] satisfies Variety[]

function stockRow(product_id: number, patch: Partial<VarietyStock>) {
  return { product_id, unit: 'gram', quantity: 0, status: 'ok', sold_out_since: null, threshold: null, days_left: null, ...patch } satisfies VarietyStock
}

const STOCK = {
  total: 153,
  products: [
    stockRow(1, { quantity: 135, status: 'ok', days_left: 270 }),
    stockRow(2, { quantity: 18, status: 'low', threshold: 20, days_left: 24 }),
    stockRow(3, { quantity: 0, status: 'no_entries' }),
    stockRow(4, { quantity: 0, status: 'sold_out', sold_out_since: '2026-10-01' }),
  ],
  entries: [],
}

function catalogOf(hidden: number[]) {
  return {
    text: 'texto',
    header: '',
    footer: '',
    products: VARIETIES.map((variety) => ({
      product_id: variety.id,
      name: variety.name,
      emoji: null,
      indica_share: null,
      aroma: null,
      shown: !hidden.includes(variety.id),
      state: hidden.includes(variety.id) ? 'hidden' : 'in',
    })),
  }
}

const READY: PinnedCatalog = {
  token_saved_on: null,
  own_chat: null,
  channel_chat: null,
  can_publish: true,
  publish_blocked_by: null,
  status: null,
}

const FIRST_RUN_NONE: FirstRunAnswer = { kind: 'none', checklist: [], import_notice: false, nothing_qualifies: false }

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

type Answers = Record<string, () => Response | Promise<Response>>

function defaults(): Answers {
  return {
    'GET /auth/me': () => json(200, ME),
    'GET /api/products': () => json(200, VARIETIES),
    'GET /stock': () => json(200, STOCK),
    'GET /catalog': () => json(200, catalogOf([])),
    'GET /first-run': () => json(200, FIRST_RUN_NONE),
    'GET /pinned-catalog': () => json(200, READY),
    'POST /pinned-catalog/publish': () => json(200, READY),
    'GET /api/products/1': () => json(200, VARIETIES[3]),
    'GET /api/products/1/prices': () => json(200, [price(12000)]),
    'GET /api/products/7': () => json(200, { id: 7, name: 'Sir Jack', current_price: null }),
    'GET /api/products/7/prices': () => json(200, []),
  }
}

function renderApp(path: string, { computer = false, answers = {} }: { computer?: boolean; answers?: Answers } = {}) {
  const table = { ...defaults(), ...answers }
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url}`
    const answer = table[key]
    if (answer === undefined) return Promise.reject(new Error(`unexpected request: ${key}`))
    return Promise.resolve(answer())
  })
  vi.stubGlobal('fetch', fetchMock)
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
  return { router, fetchMock }
}

function writes(fetchMock: ReturnType<typeof vi.fn>): { call: string; body: unknown }[] {
  return fetchMock.mock.calls
    .map(([url, init]) => ({ url: url as string, init: init as RequestInit | undefined }))
    .filter(({ init }) => init?.method !== undefined && init.method !== 'GET')
    .map(({ url, init }) => ({
      call: `${init?.method} ${url}`,
      body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
    }))
}

afterEach(() => {
  vi.unstubAllGlobals()
  chooseTheme('claro')
})

describe('the list', () => {
  test('lists every variety by name, each with its status by shape and word, detail and price', async () => {
    renderApp(VARIETIES_PATH)

    const rows = await screen.findAllByRole('link', { name: /x g|No price/ })
    expect(rows.map((row) => row.getAttribute('href'))).toEqual([
      pathTo(VARIETY, { id: 1 }),
      pathTo(VARIETY, { id: 2 }),
      pathTo(VARIETY, { id: 3 }),
      pathTo(VARIETY, { id: 4 }),
    ])
    expect(rows[0]).toHaveTextContent('24K Gold')
    expect(rows[0]).toHaveTextContent('ok')
    expect(rows[0]).toHaveTextContent('135 g · 270 days')
    expect(rows[0]).toHaveTextContent('$ 12.000 x g')
    expect(rows[1]).toHaveTextContent('low')
    expect(rows[1]).toHaveTextContent('18 g · 24 days')
    expect(rows[2]).toHaveTextContent('no entries')
    expect(rows[2]).toHaveTextContent('0 g · Add its first entry')
    expect(rows[2]).toHaveTextContent(NO_PRICE_TODAY)
    expect(rows[3]).toHaveTextContent('sold out')
    expect(rows[3]).toHaveTextContent('0 g · No grams since 01/10')
  })

  test('"Hidden" sits beside the status of a hidden variety, never in its place', async () => {
    renderApp(VARIETIES_PATH, { answers: { 'GET /catalog': () => json(200, catalogOf([1])) } })

    const row = (await screen.findByText('24K Gold')).closest('a')
    expect(row).not.toBeNull()
    await waitFor(() => expect(within(row as HTMLElement).getByText('Hidden')).toBeInTheDocument())
    expect(row).toHaveTextContent('ok')
    expect(screen.getAllByText('Hidden')).toHaveLength(1)
  })

  test("a product's row shows the figure of the stock row whose product_id is its id", async () => {
    const target = VARIETIES[1]!
    const row = {
      product_id: target.id,
      unit: 'gram',
      quantity: 42,
      status: 'ok',
      sold_out_since: null,
      threshold: null,
      days_left: null,
    } satisfies VarietyStock
    renderApp(VARIETIES_PATH, {
      answers: { 'GET /stock': () => json(200, { total: 42, products: [row], entries: [] }) },
    })

    const link = (await screen.findByText(target.name)).closest('a')
    expect(link).not.toBeNull()
    await waitFor(() => expect(link).toHaveTextContent('42 g'))
    expect(screen.queryByText('Sir Jack')).toBeNull()
  })

  test("a price reads in the Product's own Unit, the stock figure in its Stock row's", async () => {
    renderApp(VARIETIES_PATH, {
      answers: {
        'GET /api/products': () => json(200, [aProduct({ id: 1, unit: 'unit', current_price: price(12000) })]),
        'GET /stock': () => json(200, { total: 5, products: [stockRow(1, { quantity: 5, unit: 'gram' })], entries: [] }),
      },
    })

    const row = await screen.findByRole('link', { name: /x u/ })

    expect(within(row).getByText('$ 12.000 x u')).toBeInTheDocument()
    expect(within(row).getByText('5 g')).toBeInTheDocument()
  })

  test('a Product with a Unit the front does not know shows the amount alone, never per gram', async () => {
    renderApp(VARIETIES_PATH, {
      answers: {
        'GET /api/products': () => json(200, [{ ...aProduct({ id: 1, current_price: price(12000) }), unit: 'furlong' }]),
        'GET /stock': () => json(200, { total: 5, products: [stockRow(1, { quantity: 5, unit: 'gram' })], entries: [] }),
      },
    })

    // The exact string matcher takes the element's whole text: "$ 12.000 x g" would not match.
    expect(await screen.findByText('$ 12.000')).toBeInTheDocument()
  })

  test('the summary line counts what is not ok by word, in stock-status order', async () => {
    renderApp(VARIETIES_PATH)
    await tapStock()

    expect(await screen.findByText('1 no entries · 1 sold out · 1 low')).toBeInTheDocument()
  })

  test('the summary line says everything is fine when every variety is ok', async () => {
    renderApp(VARIETIES_PATH, {
      answers: {
        'GET /api/products': () => json(200, VARIETIES.slice(0, 2)),
        'GET /stock': () => json(200, { ...STOCK, products: [stockRow(4, {}), stockRow(2, {})] }),
      },
    })

    await tapStock()

    expect(await screen.findByText('2 products · all ok')).toBeInTheDocument()
  })

  test('with no varieties there is no summary line, the fixed empty state, and the actions stay', async () => {
    renderApp(VARIETIES_PATH, {
      answers: {
        'GET /api/products': () => json(200, []),
        'GET /stock': () => json(200, { total: 0, products: [], entries: [] }),
      },
    })

    expect(await screen.findByText('No products yet')).toBeInTheDocument()
    expect(screen.queryByText(/all ok|no entries ·/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Publish catalog' })).toBeEnabled()
    expect(screen.getByRole('link', { name: 'New product' })).toBeInTheDocument()
  })

  test('the actions lead to the catalog, the entry form, the new product form and every entry', async () => {
    renderApp(VARIETIES_PATH)

    await screen.findByText('24K Gold')
    expect(screen.getByRole('button', { name: 'Publish catalog' })).toBeEnabled()
    expect(screen.getByRole('link', { name: 'New product' })).toHaveAttribute('href', VARIETY_NEW)
    await tapStock()
    expect(screen.getByRole('link', { name: '+ Stock entry' })).toHaveAttribute('href', STOCK_ENTRY_NEW)
    expect(screen.getByRole('link', { name: /All entries/ })).toHaveAttribute('href', STOCK_PATH)
  })

  test('a secondary "Take from stock" opens the withdrawal form with no product chosen', async () => {
    renderApp(VARIETIES_PATH)

    await tapStock()
    await screen.findByText('24K Gold')
    const link = screen.getByRole('link', { name: 'Take from stock' })
    expect(link).toHaveAttribute('href', WITHDRAWAL_NEW)
    expect(link).toHaveClass('boton--suave')
  })

  test('the bar has no Stock tab: Inicio, Ventas, Clientes and Variedades', async () => {
    renderApp(VARIETIES_PATH)

    await screen.findByText('24K Gold')
    const bar = screen.getAllByRole('navigation', { name: 'Navigation' }).at(-1) as HTMLElement
    // Four tabs and, between the second and the third, the round + (named, with no text).
    expect(within(bar).getAllByRole('link').map((link) => link.getAttribute('aria-label') ?? link.textContent)).toEqual([
      'Home',
      'Sales',
      'Vender',
      'Customers',
      'Products',
    ])
  })

  test('a failed read shows the generic retry, ', async () => {
    renderApp(VARIETIES_PATH, { answers: { 'GET /stock': () => json(500, { code: 'unknown' }) } })

    expect(await screen.findByText('Something went wrong. Try again.')).toBeInTheDocument()
  })
})

describe('on the phone', () => {
  test('the list never opens a variety on its own', async () => {
    const { router } = renderApp(VARIETIES_PATH, { computer: false })

    await screen.findByText('24K Gold')
    await act(() => Promise.resolve())
    expect(router.state.location.pathname).toBe(VARIETIES_PATH)
  })

  test('opening a variety pushes an entry, and back returns to the list', async () => {
    const { router } = renderApp(VARIETIES_PATH, { computer: false })

    await userEvent.click(await screen.findByRole('link', { name: /Sir Jack/ }))

    expect(router.state.location.pathname).toBe(pathTo(VARIETY, { id: 4 }))
    expect(router.state.historyAction).toBe('PUSH')
    await act(() => router.navigate(-1))
    expect(router.state.location.pathname).toBe(VARIETIES_PATH)
  })

  test('a variety\'s page is shown alone', async () => {
    renderApp(pathTo(VARIETY, { id: 1 }), { computer: false })

    expect(await screen.findByRole('heading', { name: '24K Gold' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Publish catalog' })).not.toBeInTheDocument()
  })
})

describe('on a computer: two panes', () => {
  test('opening the list selects the first variety by name, replacing the entry', async () => {
    const { router } = renderApp(VARIETIES_PATH, { computer: true })

    expect(await screen.findByRole('heading', { name: '24K Gold' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(pathTo(VARIETY, { id: 1 }))
    expect(screen.getByRole('button', { name: 'Publish catalog' })).toBeInTheDocument()
    expect(router.state.historyAction).toBe('REPLACE')
  })

  test('picking another variety replaces the selection, both panes stay', async () => {
    const { router } = renderApp(VARIETIES_PATH, { computer: true })
    await screen.findByRole('heading', { name: '24K Gold' })

    await userEvent.click(screen.getByRole('link', { name: /Sir Jack/ }))

    expect(router.state.location.pathname).toBe(pathTo(VARIETY, { id: 4 }))
    expect(screen.getByRole('button', { name: 'Publish catalog' })).toBeInTheDocument()
    expect(router.state.historyAction).toBe('REPLACE')
  })

  test('a direct link to a variety shows the list beside its page', async () => {
    renderApp(pathTo(VARIETY, { id: 7 }), { computer: true })

    expect(await screen.findByRole('heading', { name: 'Sir Jack' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Publish catalog' })).toBeInTheDocument()
    expect(screen.getByText('24K Gold')).toBeInTheDocument()
  })

  test('while the list loads nothing is selected', async () => {
    const { router } = renderApp(VARIETIES_PATH, {
      computer: true,
      answers: { 'GET /api/products': () => new Response(null, { status: 200 }) },
    })

    await act(() => Promise.resolve())
    expect(router.state.location.pathname).toBe(VARIETIES_PATH)
  })

  test('with no varieties nothing is selected and the right pane holds no figure', async () => {
    const { router } = renderApp(VARIETIES_PATH, {
      computer: true,
      answers: {
        'GET /api/products': () => json(200, []),
        'GET /stock': () => json(200, { total: 0, products: [], entries: [] }),
      },
    })

    expect(await screen.findByText('No products yet')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(VARIETIES_PATH)
    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Products'])
  })

  test('Back from a form opened over the page returns to the variety, both panes still there', async () => {
    const { router } = renderApp(pathTo(VARIETY, { id: 7 }), { computer: true })
    await screen.findByRole('heading', { name: 'Sir Jack' })

    await userEvent.click(screen.getByRole('button', { name: 'Edit product' }))
    expect(await screen.findByRole('button', { name: 'Close' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument())
    expect(router.state.location.pathname).toBe(pathTo(VARIETY, { id: 7 }))
    expect(screen.getByRole('button', { name: 'Publish catalog' })).toBeInTheDocument()
  })
})

describe('removing the selected variety on a computer', () => {
  type Action = 'archive' | 'delete'
  type Position = 'in the middle' | 'the last by name' | 'the only one'

  // Ids do not follow name order, and Spanish order (Ácido, bubba, Critical, Zkittlez) differs
  // from code-unit order, so a sort or id-order bug shows.
  const ACIDO = aProduct({ id: 3, name: 'Ácido', current_price: null })
  const BUBBA = aProduct({ id: 1, name: 'bubba', current_price: null })
  const CRITICAL = aProduct({ id: 4, name: 'Critical', current_price: null })
  const ZKITTLEZ = aProduct({ id: 2, name: 'Zkittlez', current_price: null })
  const BY_NAME = [ACIDO, BUBBA, CRITICAL, ZKITTLEZ]

  const WORDS = {
    archive: { button: 'Archive product', confirm: 'Yes, archive it', toast: 'Product archived' },
    delete: { button: 'Delete product', confirm: 'Yes, delete it', toast: 'Product deleted' },
  }

  /** The left pane's links to the given variety. By href: a row's accessible name starts with its
   * status word, so a name matcher anchored on the variety's name would never find it. */
  function linksTo(variety: { id: number }) {
    const href = pathTo(VARIETY, { id: variety.id })
    return screen.queryAllByRole('link').filter((link) => link.getAttribute('href') === href)
  }

  /** The faked API for one removal: the list before the write, the same list without the removed
   * variety after it (never reordered), and the write itself. */
  function answersFor(action: Action, list: typeof BY_NAME, removed: { id: number; name: string }): Answers {
    let written = false
    const remaining = () => (written ? list.filter((variety) => variety.id !== removed.id) : list)
    const answers: Answers = {
      'GET /api/products': () => json(200, remaining()),
      'GET /stock': () =>
        json(200, {
          total: 0,
          products: remaining().map((variety) => stockRow(variety.id, { status: 'no_entries' })),
          entries: [],
        }),
      'GET /api/products?archived=true': () =>
        json(200, written && action === 'archive' ? [{ ...removed, archived: true, current_price: null }] : []),
    }
    for (const variety of list) {
      answers[`GET /api/products/${variety.id}`] = () => json(200, { ...variety, archived: false, removal: action })
      answers[`GET /api/products/${variety.id}/prices`] = () => json(200, [])
    }
    if (action === 'archive') {
      answers[`POST /api/products/${removed.id}/archive`] = () => {
        written = true
        return json(200, { ...removed, current_price: null, archived: true, removal: null })
      }
    } else {
      answers[`DELETE /api/products/${removed.id}`] = () => {
        written = true
        return new Response(null, { status: 204 })
      }
    }
    return answers
  }

  const ROWS: [Action, Position][] = [
    ['archive', 'in the middle'],
    ['archive', 'the last by name'],
    ['archive', 'the only one'],
    ['delete', 'in the middle'],
    ['delete', 'the last by name'],
    ['delete', 'the only one'],
  ]

  test.each(ROWS)('%s %s selects the next by name, else the previous one, else nothing', async (action, position) => {
    const removed = position === 'in the middle' ? BUBBA : position === 'the last by name' ? ZKITTLEZ : ACIDO
    const list = position === 'the only one' ? [ACIDO] : BY_NAME
    const { router } = renderApp(pathTo(VARIETY, { id: removed.id }), {
      computer: true,
      answers: answersFor(action, list, removed),
    })

    // On a computer the left pane's mounted GET /api/products query is the cache `leave()` reads, so
    // waiting for every row here is what makes the next-by-name branch the one under test.
    await waitFor(() => {
      const paths = list.map((variety) => pathTo(VARIETY, { id: variety.id }))
      const shown = screen.getAllByRole('link').filter((link) => paths.includes(link.getAttribute('href') ?? ''))
      expect(shown.map((link) => link.getAttribute('href'))).toEqual(paths)
    })
    // The matcher must be able to see the row before its absence means anything.
    expect(linksTo(removed)).toHaveLength(1)
    await userEvent.click(await screen.findByRole('button', { name: WORDS[action].button }))
    await userEvent.click(screen.getByRole('button', { name: WORDS[action].confirm }))

    const expected = position === 'the only one' ? VARIETIES_PATH : pathTo(VARIETY, { id: CRITICAL.id })
    await waitFor(() => expect(router.state.location.pathname).toBe(expected))

    if (position === 'the only one') {
      expect(await screen.findByText(EMPTY_TITLE)).toBeInTheDocument()
    } else {
      expect(linksTo(removed)).toHaveLength(0)
    }
    expect(router.state.historyAction).toBe('REPLACE')
    expect(await screen.findByText(WORDS[action].toast)).toBeInTheDocument()
    expect(screen.queryByText(/Eso ya no está/)).not.toBeInTheDocument()
  })
})

describe('the icon and text rule', () => {
  test('the list screen follows the rule: its actions carry an icon and keep their word as name', async () => {
    renderApp(VARIETIES_PATH)
    await screen.findByText('24K Gold')

    expectIconAndTextRule(screen.getByRole('main'), { optionClasses: ['variedad-fila', 'variedades__todas', 'inicio__avatar', 'pestanas__opcion'] })
    expect(screen.getByRole('button', { name: 'Publish catalog' }).querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    await tapStock()
    expectIconAndTextRule(screen.getByRole('main'), { optionClasses: ['variedad-fila', 'variedades__todas', 'inicio__avatar', 'pestanas__opcion'] })
    for (const name of ['+ Stock entry', 'Take from stock']) {
      const link = screen.getByRole('link', { name })
      expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    }
  })

  test('the rule helper rejects the list screen when an action loses its icon', async () => {
    renderApp(VARIETIES_PATH)
    await tapStock()
    await screen.findByText('24K Gold')
    screen.getByRole('link', { name: 'Take from stock' }).querySelector('svg')?.remove()

    const problems = iconAndTextProblems(screen.getByRole('main'), { optionClasses: ['variedad-fila', 'variedades__todas', 'inicio__avatar', 'pestanas__opcion'] })
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('Take from stock')
  })

  test('the empty list screen follows the rule too', async () => {
    renderApp(VARIETIES_PATH, {
      answers: {
        'GET /api/products': () => json(200, []),
        'GET /stock': () => json(200, { total: 0, products: [], entries: [] }),
      },
    })
    await screen.findByText('No products yet')

    expectIconAndTextRule(screen.getByRole('main'), {
      optionClasses: ['variedades__todas', 'inicio__avatar'],
      limits: LIMITS,
      samples: SAMPLES,
    })
    expect(screen.getByText(EMPTY_TITLE)).toHaveAttribute('data-copy', 'emptyTitle')
    expect(screen.getByText(EMPTY_DETAIL)).toHaveAttribute('data-copy', 'emptyLine')
  })

  test('the limits check rejects an empty state longer than its limit', async () => {
    renderApp(VARIETIES_PATH, {
      answers: {
        'GET /api/products': () => json(200, []),
        'GET /stock': () => json(200, { total: 0, products: [], entries: [] }),
      },
    })
    const title = await screen.findByText(EMPTY_TITLE)
    title.textContent = 'x'.repeat(LIMITS.emptyTitle + 1)

    const problems = iconAndTextProblems(screen.getByRole('main'), { limits: LIMITS, samples: SAMPLES, optionClasses: ['inicio__avatar'] })
    expect(problems.filter((problem) => problem.includes('emptyTitle'))).toHaveLength(1)
  })
})

describe('New product', () => {
  test('saves the name, says "Product saved" and goes back to the list', async () => {
    const { router, fetchMock } = renderApp(VARIETIES_PATH, {
      answers: { 'POST /api/products': () => json(201, { id: 9, name: 'Sour Diesel', current_price: null }) },
    })
    await userEvent.click(await screen.findByRole('link', { name: 'New product' }))

    await userEvent.type(await screen.findByPlaceholderText('Product name'), 'Sour Diesel')
    fetchMock.mockClear()
    await userEvent.click(screen.getByRole('button', { name: 'Add the product' }))

    expect(await screen.findByText('Product saved')).toBeInTheDocument()
    expect(writes(fetchMock)).toEqual([{ call: 'POST /api/products', body: { name: 'Sour Diesel', unit: 'unit' } }])
    expect(router.state.location.pathname).toBe(VARIETIES_PATH)
  })

  test('a refusal shows under the name and keeps what was typed', async () => {
    renderApp(VARIETY_NEW, {
      answers: { 'POST /api/products': () => json(409, { code: 'variety.name_taken' }) },
    })

    await userEvent.type(await screen.findByPlaceholderText('Product name'), 'Sir Jack')
    await userEvent.click(screen.getByRole('button', { name: 'Add the product' }))

    expect(await screen.findByText('A product with that name already exists')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Product name')).toHaveValue('Sir Jack')
  })

  test('a name held by an archived variety shows its own refusal under the name and keeps what was typed', async () => {
    renderApp(VARIETY_NEW, {
      answers: { 'POST /api/products': () => json(409, { code: 'variety.name_archived' }) },
    })

    await userEvent.type(await screen.findByPlaceholderText('Product name'), 'Sir Jack')
    await userEvent.click(screen.getByRole('button', { name: 'Add the product' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('That name belongs to an archived product. Look for it in Archived.')
    expect(alert.closest('label')).toHaveTextContent('Name')
    expect(screen.getByPlaceholderText('Product name')).toHaveValue('Sir Jack')
  })

  test('"Close" with something typed asks before discarding; with nothing, it just leaves', async () => {
    const { router } = renderApp(VARIETIES_PATH)
    await userEvent.click(await screen.findByRole('link', { name: 'New product' }))
    await userEvent.type(await screen.findByPlaceholderText('Product name'), 'Sour')

    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(await screen.findByText('Discard the product?')).toBeInTheDocument()
    const confirm = screen.getByRole('alertdialog', { name: 'Discard the product?' })
    expect(within(confirm).getByText(resolveKey(englishBundle(), 'onboarding:discardDetail'))).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(VARIETY_NEW)

    await userEvent.click(screen.getByRole('button', { name: 'Yes, discard it' }))
    await waitFor(() => expect(router.state.location.pathname).toBe(VARIETIES_PATH))
  })

  test('only a Unit picked asks before discarding; back on "Unit" with no name, "Close" just leaves', async () => {
    const { router } = renderApp(VARIETIES_PATH)
    await userEvent.click(await screen.findByRole('link', { name: 'New product' }))
    await userEvent.click(await screen.findByRole('radio', { name: 'Gram' }))

    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(await screen.findByText('Discard the product?')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'No, keep typing' }))

    await userEvent.click(screen.getByRole('radio', { name: 'Unit' }))
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(router.state.location.pathname).toBe(VARIETIES_PATH))
    expect(screen.queryByText('Discard the product?')).not.toBeInTheDocument()
  })

  test('a direct link has no history: "Close" goes to the list', async () => {
    const { router } = renderApp(VARIETY_NEW)

    await userEvent.click(await screen.findByRole('button', { name: 'Close' }))

    await waitFor(() => expect(router.state.location.pathname).toBe(VARIETIES_PATH))
  })
})

describe('Nueva variety and the icon and text rule', () => {
  test('the form keeps its name help within the limit and the rule', async () => {
    renderApp(VARIETY_NEW)

    await screen.findByRole('button', { name: 'Add the product' })
    expect(document.querySelectorAll('[data-copy="help"]')).toHaveLength(1)
    expectIconAndTextRule(screen.getByRole('main'), { limits: LIMITS, optionClasses: ['inicio__avatar'] })
  })
})

describe('"Publish catalog" on Products: the tap POSTs unless readiness or the checklist says otherwise', () => {
  const CHECKLIST: FirstRunAnswer = {
    kind: 'checklist',
    checklist: [
      { step: 'priced_variety', required: true, done: false },
      { step: 'stock_entry', required: true, done: false },
      { step: 'published', required: false, done: false },
      { step: 'second_user', required: false, done: false },
    ],
    import_notice: false,
    nothing_qualifies: false,
  }
  const publishes = (fetchMock: ReturnType<typeof renderApp>['fetchMock']) =>
    writes(fetchMock).filter(({ call }) => call === 'POST /pinned-catalog/publish')

  async function tapPublish() {
    await screen.findByText('24K Gold')
    await userEvent.click(screen.getByRole('button', { name: 'Publish catalog' }))
  }

  test.each([
    ['the checklist shows and something qualifies', CHECKLIST],
    ['no first-run element shows', FIRST_RUN_NONE],
    ['the Onboarding shows', { ...FIRST_RUN_NONE, kind: 'onboarding' as const }],
  ])('the tap POSTs and shows "Catalog published" when %s', async (_name, answer) => {
    const { fetchMock } = renderApp(VARIETIES_PATH, { answers: { 'GET /first-run': () => json(200, answer) } })

    await tapPublish()

    expect(await screen.findByText('Catalog published')).toBeInTheDocument()
    expect(publishes(fetchMock)).toHaveLength(1)
  })

  test('the tap POSTs when /first-run fails', async () => {
    const { fetchMock } = renderApp(VARIETIES_PATH, { answers: { 'GET /first-run': () => json(500, { code: 'boom' }) } })

    await tapPublish()

    expect(await screen.findByText('Catalog published')).toBeInTheDocument()
    expect(publishes(fetchMock)).toHaveLength(1)
  })

  test('the tap POSTs when /first-run is held past its wait', { timeout: 20_000 }, async () => {
    const { fetchMock } = renderApp(VARIETIES_PATH, { answers: { 'GET /first-run': () => new Promise<Response>(() => undefined) } })

    await tapPublish()

    expect(await screen.findByText('Catalog published')).toBeInTheDocument()
    expect(publishes(fetchMock)).toHaveLength(1)
  })

  test('Products reads /first-run only on the tap of Publish catalog', async () => {
    const { fetchMock } = renderApp(VARIETIES_PATH)
    const firstRunReads = () => fetchMock.mock.calls.filter(([url, init]) => url === '/first-run' && ((init as RequestInit | undefined)?.method ?? 'GET') === 'GET')

    await screen.findByText('24K Gold')
    expect(firstRunReads()).toHaveLength(0)

    await userEvent.click(screen.getByRole('button', { name: 'Publish catalog' }))

    await screen.findByText('Catalog published')
    expect(firstRunReads()).toHaveLength(1)
  })

  test('the button is enabled and shows no line before any tap, even when nothing qualifies', async () => {
    renderApp(VARIETIES_PATH, { answers: { 'GET /first-run': () => json(200, { ...CHECKLIST, nothing_qualifies: true }) } })

    await screen.findByText('24K Gold')
    expect(screen.getByRole('button', { name: 'Publish catalog' })).toBeEnabled()
    expect(screen.queryByText('Add a product with a price and its stock')).not.toBeInTheDocument()
    expect(document.querySelectorAll('[data-copy="help"]')).toHaveLength(0)
  })

  test('a tap while nothing qualifies shows its line and sends no POST', async () => {
    const { fetchMock } = renderApp(VARIETIES_PATH, { answers: { 'GET /first-run': () => json(200, { ...CHECKLIST, nothing_qualifies: true }) } })

    await tapPublish()

    expect(await screen.findByText('Add a product with a price and its stock')).toBeInTheDocument()
    expect(publishes(fetchMock)).toHaveLength(0)
    expect(screen.queryByText('Catalog published')).not.toBeInTheDocument()
  })

  test.each(['claro', 'oscuro'] as const)('the button follows the icon and text rule (%s)', async (theme) => {
    chooseTheme(theme)
    renderApp(VARIETIES_PATH)

    await screen.findByText('24K Gold')
    const button = screen.getByRole('button', { name: 'Publish catalog' })
    expectIconAndTextRule(button.closest<HTMLElement>('.variedades__acciones')!, { limits: LIMITS })
  })
})

describe.each([
  ['computer', true],
  ['phone', false],
])('the Products body pinned at %s width', (_width, computer) => {
  const CHECKLIST_EMPTY: FirstRunAnswer = {
    kind: 'checklist',
    checklist: [{ step: 'priced_variety', required: true, done: false }],
    import_notice: false,
    nothing_qualifies: true,
  }

  test('the body holds the title row, the summary, the actions in order, the rows and the foot links', async () => {
    renderApp(VARIETIES_PATH, { computer })

    const main = await screen.findByRole('main')
    await screen.findByText('24K Gold')
    if (!computer) await tapStock()
    expect(main).toHaveClass('pantalla', 'variedades')
    const body = main.firstElementChild as HTMLElement
    expect(body).toHaveClass('cuerpo')
    const children = Array.from(body.children) as HTMLElement[]
    if (!computer) {
      // Under the title block: the search field, the pill row, then (once the data is in) the Stock body.
      expect(children[1]).toContainElement(screen.getByRole('searchbox', { name: 'Search products' }))
      expect(children[2]).toBe(screen.getByRole('group', { name: 'Products view' }))
      children.splice(1, 2)
    }
    const [titleRow, summary, actions] = children as [HTMLElement, HTMLElement, HTMLElement]

    if (computer) {
      // No wrapper: the title is the body's first child, and there is no avatar anywhere in the screen.
      expect(titleRow).toBe(within(main).getByRole('heading', { level: 1, name: 'Products' }))
      expect(titleRow).toHaveClass('encabezado__titulo')
      expect(within(main).queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument()
    } else {
      // The phone's title block is a plain div that scrolls with the screen.
      expect(titleRow.tagName).toBe('DIV')
      expect(titleRow.tagName).not.toBe('HEADER')
      expect(['fixed', 'sticky']).not.toContain(getComputedStyle(titleRow).position)
    }
    // The Settings avatar is the phone's entry; the computer draws none.
    if (!computer) {
      const title = within(titleRow).getByRole('heading', { level: 1, name: 'Products' })
      expect(title).toHaveClass('encabezado__titulo')
      expect(titleRow.firstElementChild).toBe(title)
      // Exactly the title, "New product" and Settings, in that order: no element for Publish catalog.
      expect(titleRow.children).toHaveLength(3)
      const [heading, add, settings] = Array.from(titleRow.children)
      expect(heading).toBe(title)
      expect(add).toBe(within(titleRow).getByRole('link', { name: 'New product' }))
      expect(add).toHaveAttribute('href', VARIETY_NEW)
      expect(settings).toBe(within(titleRow).getByRole('link', { name: 'Settings' }))
    }

    expect(summary.tagName).toBe('P')
    expect(summary).toHaveClass('pie', 'variedades__resumen')
    expect(summary).toHaveTextContent(/\S/)

    expect(actions).toHaveClass('variedades__acciones')
    if (computer) {
      expect(Array.from(actions.children).map((child) => child.tagName)).toEqual(['BUTTON', 'A', 'A', 'SPAN'])
    } else {
      expect(Array.from(actions.children).map((child) => child.tagName)).toEqual(['A', 'A'])
    }
    const [send, entry, withdrawal, fresh] = Array.from(actions.children) as [HTMLElement, HTMLElement, HTMLElement, HTMLElement]
    if (computer) {
      expect(send).toHaveAccessibleName('Publish catalog')
    } else {
      // The Stock body has the stock actions only: no Publish catalog.
      expect(screen.queryByRole('button', { name: 'Publish catalog' })).not.toBeInTheDocument()
    }
    const [entryLink, withdrawalLink] = computer ? [entry, withdrawal] : [send, entry]
    expect(entryLink).toHaveAttribute('href', STOCK_ENTRY_NEW)
    expect(entryLink).toHaveAccessibleName('+ Stock entry')
    expect(withdrawalLink).toHaveAttribute('href', WITHDRAWAL_NEW)
    expect(withdrawalLink).toHaveAccessibleName('Take from stock')
    if (computer) {
      expect(fresh).toHaveClass('variedades__nueva')
      expect(within(fresh).getByRole('link', { name: 'New product' })).toHaveAttribute('href', VARIETY_NEW)
    } else {
      // The list body never draws "New product" on the phone: the title block owns it.
      expect(fresh).toBeUndefined()
      expect(within(actions).queryByRole('link', { name: 'New product' })).not.toBeInTheDocument()
      expect(body.querySelector('.variedades__nueva')).toBeNull()
    }

    const all = screen.getByRole('link', { name: /All entries/ })
    expect(all).toHaveClass('variedades__todas')
    expect(all).toHaveAttribute('href', STOCK_PATH)
    expect(screen.queryByRole('link', { name: /Archived/ })).not.toBeInTheDocument()
    expect(body.lastElementChild).toBe(all)
  })

  test('the rows sit in the list, after the actions, and open a variety with or without replace', async () => {
    const { router } = renderApp(VARIETIES_PATH, { computer })

    const row = await screen.findByRole('link', { name: /Sir Jack/ })
    const list = row.parentElement as HTMLElement
    expect(list).toHaveClass('lista-variedades')
    expect(within(list).getAllByRole('link')).toHaveLength(4)
    expect(row).toHaveClass('variedad-fila')
    await userEvent.click(row)

    expect(router.state.location.pathname).toBe(pathTo(VARIETY, { id: 4 }))
    expect(router.state.historyAction).toBe(computer ? 'REPLACE' : 'PUSH')
  })

  test('Archived (N) shows at the foot only when there are archived varieties', async () => {
    renderApp(VARIETIES_PATH, {
      computer,
      answers: { 'GET /api/products?archived=true': () => json(200, [{ ...VARIETIES[0], archived: true }]) },
    })
    if (!computer) await tapStock()

    const archived = await screen.findByRole('link', { name: /Archived/ })
    expect(archived).toHaveClass('variedades__todas')
    expect(archived).toHaveTextContent('Archived (1)')
    expect(archived.previousElementSibling).toBe(screen.getByRole('link', { name: /All entries/ }))
  })

  test('with no rows, once ready and with no failure, the empty state shows its title and detail', async () => {
    renderApp(VARIETIES_PATH, {
      computer,
      answers: {
        'GET /api/products': () => json(200, []),
        'GET /stock': () => json(200, { total: 0, products: [], entries: [] }),
      },
    })

    const title = await screen.findByText(EMPTY_TITLE)
    const empty = title.parentElement as HTMLElement
    expect(empty).toHaveClass('estado-vacio')
    expect(title).toHaveClass('estado-vacio__titulo')
    expect(title).toHaveAttribute('data-copy', 'emptyTitle')
    const detail = within(empty).getByText(EMPTY_DETAIL)
    expect(detail).toHaveClass('estado-vacio__detalle')
    expect(detail).toHaveAttribute('data-copy', 'emptyLine')
    expect(screen.getByRole('main').querySelector('.variedades__resumen')).toBeNull()
  })

  test('the empty state is not shown after a failure', async () => {
    renderApp(VARIETIES_PATH, { computer, answers: { 'GET /stock': () => json(500, { code: 'unknown' }) } })

    await screen.findByText('Something went wrong. Try again.')
    expect(screen.queryByText(EMPTY_TITLE)).not.toBeInTheDocument()
    expect(screen.queryByText(EMPTY_DETAIL)).not.toBeInTheDocument()
  })

  test('Publish catalog is an enabled button, alone in the Catalog body and first in the computer actions', async () => {
    renderApp(VARIETIES_PATH, { computer, answers: { 'GET /first-run': () => json(200, CHECKLIST_EMPTY) } })

    const button = await screen.findByRole('button', { name: 'Publish catalog' })
    expect(button).toBeEnabled()
    expect(button).not.toHaveAttribute('aria-describedby')
    if (computer) {
      expect(button.nextElementSibling).toBe(screen.getByRole('link', { name: '+ Stock entry' }))
    } else {
      // The Catalog body holds the Publish catalog block alone: no stock action beside it.
      expect(button.nextElementSibling).toBeNull()
      expect(screen.queryByRole('link', { name: '+ Stock entry' })).not.toBeInTheDocument()
    }
  })

  test('the screen has exactly one Products heading and exactly one New product link', async () => {
    renderApp(VARIETIES_PATH, { computer })

    await screen.findByText('24K Gold')
    expect(screen.getAllByRole('heading', { level: 1, name: 'Products' })).toHaveLength(1)
    expect(screen.getAllByRole('link', { name: 'New product' })).toHaveLength(1)
  })

  test.skipIf(computer).each([
    ['no varieties at all', { 'GET /api/products': () => json(200, []), 'GET /stock': () => json(200, { total: 0, products: [], entries: [] }) }],
    [
      'only archived varieties',
      {
        'GET /api/products': () => json(200, []),
        'GET /stock': () => json(200, { total: 0, products: [], entries: [] }),
        'GET /api/products?archived=true': () => json(200, [aProduct({ id: 9, name: 'Old Blend', archived: true, current_price: null })]),
      },
    ],
  ])('on the phone the title block shows its New product link with %s, and the list body has none', async (_state, answers) => {
    renderApp(VARIETIES_PATH, { computer, answers })

    await screen.findByText('No products yet')
    const main = screen.getByRole('main')
    const block = main.firstElementChild?.firstElementChild as HTMLElement
    expect(block.tagName).toBe('DIV')
    expect(within(block).getByRole('heading', { level: 1, name: 'Products' })).toBeInTheDocument()
    expect(within(block).getByRole('link', { name: 'New product' })).toHaveAttribute('href', VARIETY_NEW)
    expect(screen.getAllByRole('link', { name: 'New product' })).toHaveLength(1)
  })
})

describe('the Catalog | Stock pills on the phone', () => {
  const pill = (name: 'Catalog' | 'Stock') => screen.getByRole('button', { name })
  const segmentOf = (router: ReturnType<typeof renderApp>['router']) => (router.state.location.state as { productsSegment?: string } | null)?.productsSegment
  const NEVER: Answers = { 'GET /stock': () => new Promise<Response>(() => undefined) }
  const scrollIntoView = vi.fn()

  afterEach(() => scrollIntoView.mockReset())

  test('the pills are named Catalog and Stock; a tap swaps the body and replaces the entry', async () => {
    const { router } = renderApp(VARIETIES_PATH)
    await screen.findByText('24K Gold')
    expect(screen.getByRole('group', { name: 'Products view' })).toBeInTheDocument()
    expect(pill('Catalog')).toHaveAttribute('aria-pressed', 'true')
    expect(pill('Stock')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('link', { name: '+ Stock entry' })).not.toBeInTheDocument()

    await tapStock()

    expect(pill('Stock')).toHaveAttribute('aria-pressed', 'true')
    expect(pill('Catalog')).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('link', { name: '+ Stock entry' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Publish catalog' })).not.toBeInTheDocument()
    expect(router.state.historyAction).toBe('REPLACE')
    expect(segmentOf(router)).toBe('stock')
  })

  test.each([
    ['the Stock entry form', () => screen.getByRole('link', { name: '+ Stock entry' })],
    ['a Product page', () => screen.getByRole('link', { name: /Sir Jack/ })],
    ['All entries', () => screen.getByRole('link', { name: /All entries/ })],
  ])('Back from %s returns to Stock', async (_name, link) => {
    const { router } = renderApp(VARIETIES_PATH)
    await tapStock()
    await screen.findByText('24K Gold')
    await userEvent.click(link())
    await waitFor(() => expect(router.state.location.pathname).not.toBe(VARIETIES_PATH))

    await act(() => router.navigate(-1))

    expect(router.state.location.pathname).toBe(VARIETIES_PATH)
    expect(await screen.findByRole('button', { name: 'Stock' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('Back from Archived returns to Stock', async () => {
    const { router } = renderApp(VARIETIES_PATH, { answers: { 'GET /api/products?archived=true': () => json(200, [{ ...VARIETIES[0], archived: true }]) } })
    await tapStock()
    await userEvent.click(await screen.findByRole('link', { name: /Archived \(1\)/ }))
    await waitFor(() => expect(router.state.location.pathname).not.toBe(VARIETIES_PATH))

    await act(() => router.navigate(-1))

    expect(await screen.findByRole('button', { name: 'Stock' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('a Products tab tap on Stock gives Catalog without a new history entry, and scrolls to the top from deep in the list', async () => {
    Element.prototype.scrollIntoView = scrollIntoView
    const { router } = renderApp(VARIETIES_PATH)
    await tapStock()
    await screen.findByText('24K Gold')
    const title = screen.getByRole('heading', { level: 1, name: 'Products' }).parentElement as HTMLElement
    title.getBoundingClientRect = () => ({ bottom: -80 }) as DOMRect
    const bar = screen.getAllByRole('navigation', { name: 'Navigation' }).at(-1) as HTMLElement

    await userEvent.click(within(bar).getByRole('link', { name: 'Products' }))

    expect(await screen.findByRole('button', { name: 'Publish catalog' })).toBeInTheDocument()
    expect(pill('Catalog')).toHaveAttribute('aria-pressed', 'true')
    expect(router.state.historyAction).toBe('REPLACE')
    expect(scrollIntoView).toHaveBeenCalledTimes(1)
  })

  test('a pill tap with the title block in view makes no scroll call', async () => {
    Element.prototype.scrollIntoView = scrollIntoView
    renderApp(VARIETIES_PATH)
    await screen.findByText('24K Gold')
    await tapStock()
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  test('Stock, then a computer width, then the phone again stays on Stock when the screen has no variety to select', async () => {
    const { router } = renderApp(VARIETIES_PATH, { answers: { ...NEVER, 'GET /api/products': () => new Promise<Response>(() => undefined) } })
    await tapStock()

    flipViewport('computer')
    expect(screen.queryByRole('group', { name: 'Products view' })).not.toBeInTheDocument()
    flipViewport('phone')

    expect(router.state.location.pathname).toBe(VARIETIES_PATH)
    expect(await screen.findByRole('button', { name: 'Stock' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('Stock, then a computer width with products loaded, keeps the segment in the entry the redirect leaves', async () => {
    const { router } = renderApp(VARIETIES_PATH)
    await screen.findByText('24K Gold')
    await tapStock()

    flipViewport('computer')

    await waitFor(() => expect(router.state.location.pathname).not.toBe(VARIETIES_PATH))
    expect(readSegment(router.state.location.state)).toBe('stock')
    expect(router.state.location.state).toMatchObject({ flashFollows: true })
  })

  test('a computer render with first-run held draws Publish catalog at once and no pill', async () => {
    renderApp(VARIETIES_PATH, { computer: true, answers: { 'GET /first-run': () => new Promise<Response>(() => undefined) } })
    expect(await screen.findByRole('button', { name: 'Publish catalog' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Stock' })).not.toBeInTheDocument()
  })

  test.each(['Catalog', 'Stock'] as const)('with the API held, %s shows no empty wording and no digit', async (segment) => {
    renderApp(VARIETIES_PATH, { answers: NEVER })
    if (segment === 'Stock') await tapStock()

    await screen.findByRole('progressbar')
    expect(screen.queryByText(EMPTY_TITLE)).not.toBeInTheDocument()
    expect(screen.queryByText(/\d/, { selector: 'main *:not(h1)' })).not.toBeInTheDocument()
    expect(screen.queryByText(/all ok|Archived \(/)).not.toBeInTheDocument()
  })

  test.each(['Catalog', 'Stock'] as const)('with a failing API, %s shows the failure once, also after a switch', async (segment) => {
    renderApp(VARIETIES_PATH, { answers: { 'GET /stock': () => json(500, { code: 'unknown' }) } })
    if (segment === 'Stock') await tapStock()
    expect(await screen.findAllByText('Something went wrong. Try again.')).toHaveLength(1)

    await userEvent.click(pill(segment === 'Stock' ? 'Catalog' : 'Stock'))

    expect(screen.getAllByText('Something went wrong. Try again.')).toHaveLength(1)
  })

  test('a saved Stock entry returns to Stock and says "Entry saved"', async () => {
    const entry = { id: 10, date: '2026-10-02', product_id: 4, origin: 'harvest', quantity: 30, total_cost: null, cost_per_gram: null, note: null }
    const { router } = renderApp(VARIETIES_PATH, { answers: { 'POST /stock/entries': () => json(201, entry) } })
    await tapStock()
    await userEvent.click(await screen.findByRole('link', { name: '+ Stock entry' }))
    const field = await screen.findByRole('button', { name: /^Product/ })
    await waitFor(() => expect(field).not.toHaveAttribute('aria-busy'))
    await userEvent.click(field)
    await userEvent.click(await screen.findByRole('button', { name: 'Sir Jack' }))
    await userEvent.type(await readyQuantity('Sir Jack'), '30')
    await userEvent.click(screen.getByRole('button', { name: 'Save the entry' }))

    expect(await screen.findByText('Entry saved')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(VARIETIES_PATH)
    expect(pill('Stock')).toHaveAttribute('aria-pressed', 'true')
  })

  test('a notice shows once, across a switch', async () => {
    const { router } = renderApp(VARIETIES_PATH)
    await act(() => router.navigate(VARIETIES_PATH, { replace: true, state: withSegment(toast('common:entrySaved'), 'catalog') }))
    expect(await screen.findAllByText('Entry saved')).toHaveLength(1)

    await tapStock()

    expect(screen.getAllByText('Entry saved')).toHaveLength(1)
  })
})
