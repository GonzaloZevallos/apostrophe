/**
 * The phone Products search at the screen seam: `/varieties` as the app renders it, through Testing
 * Library over the real route table, with `fetch` faked and the viewport faked. What is typed is
 * kept or cleared by the store (`productsSearch.ts`); here only what the seller sees is asserted.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, describe, expect, test, vi } from 'vitest'
import type { VarietyStock } from '../../api/stock'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { EMPTY_DETAIL, EMPTY_TITLE } from '../../copy/varieties'
import { router as appRouter } from '../../router'
import { VARIETIES, VARIETY, pathTo } from '../../routes'
import { renderWithViewport } from '../../test-viewport'
import type { Variety } from '../Variedades'
import { tapStock } from './renderVarieties'
import { aProduct } from '../../test/products'

const ME = {
  email: 'ana@x.com',
  business_name: 'La Huerta',
  today: '2026-10-02',
  money: { symbol: '$', decimals: 0 },
}
const NO_MATCH = 'No Products match your search.'

const PRICE = {
  id: 1,
  effective_from: '2026-09-25',
  list_price: 11000,
  bulk_price: null,
  bulk_minimum: null,
  vip_price: null,
}

const PRODUCTS = [
  aProduct({ id: 4, name: 'Sir Jack', archived: false, current_price: PRICE }),
  aProduct({ id: 2, name: 'Golden Cookies', archived: false, current_price: PRICE }),
  aProduct({ id: 3, name: 'Mango Bomb', archived: false, current_price: null }),
  aProduct({ id: 1, name: 'Café Gold', archived: false, current_price: PRICE }),
] satisfies Variety[]

const ARCHIVED = {
  id: 9,
  name: 'Zebra Haze',
  archived: true,
  unit: 'gram',
  current_price: null,
  photo_version: null,
} satisfies Variety

function stockRow(product_id: number, patch: Partial<VarietyStock>) {
  return {
    product_id,
    unit: 'gram',
    quantity: 0,
    status: 'ok',
    sold_out_since: null,
    threshold: null,
    days_left: null,
    ...patch,
  } satisfies VarietyStock
}

const STOCK = {
  total: 153,
  products: [
    stockRow(1, { quantity: 135, days_left: 270 }),
    stockRow(2, { quantity: 18, status: 'low', threshold: 20, days_left: 24 }),
    stockRow(3, { status: 'no_entries' }),
    stockRow(4, { status: 'sold_out', sold_out_since: '2026-10-01' }),
  ],
  entries: [],
}

const READY = {
  token_saved_on: null,
  own_chat: null,
  channel_chat: null,
  can_publish: true,
  publish_blocked_by: null,
  status: null,
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

type Answers = Record<string, () => Response | Promise<Response>>

function defaults(): Answers {
  return {
    'GET /auth/me': () => json(200, ME),
    'GET /api/products': () => json(200, PRODUCTS),
    'GET /api/products?archived=true': () => json(200, [ARCHIVED]),
    'GET /stock': () => json(200, STOCK),
    'GET /catalog': () => json(200, { text: '', header: '', footer: '', products: [] }),
    'GET /first-run': () =>
      json(200, {
        kind: 'none',
        checklist: [],
        import_notice: false,
        nothing_qualifies: false,
      }),
    'GET /pinned-catalog': () => json(200, READY),
    'GET /api/products/1': () => json(200, PRODUCTS[3]),
    'GET /api/products/1/prices': () => json(200, [PRICE]),
  }
}

function renderApp(path: string, { computer = false, answers = {} }: { computer?: boolean; answers?: Answers } = {}) {
  const table = { ...defaults(), ...answers }
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const answer = table[`${init?.method ?? 'GET'} ${url}`]
      return answer === undefined
        ? Promise.reject(new Error(`unexpected request: ${init?.method ?? 'GET'} ${url}`))
        : Promise.resolve(answer())
    }),
  )
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createMemoryRouter(appRouter.routes, {
    initialEntries: [path],
  })
  const view = renderWithViewport(computer ? 'computer' : 'phone', () =>
    render(
      <QueryClientProvider client={queryClient}>
        <SheetRouterProvider router={router}>
          <RouterProvider router={router} />
        </SheetRouterProvider>
      </QueryClientProvider>,
    ),
  )
  return { router, view }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

const field = () => screen.getByRole('searchbox', { name: 'Search products' })
const type = (text: string) => userEvent.type(field(), text)
const noMatch = () => screen.queryByText(NO_MATCH)
const tapTarget = () =>
  within(screen.getAllByRole('navigation', { name: 'Navigation' }).at(-1) as HTMLElement).getByRole('link', { name: 'Products' })
const summaryLine = () => screen.getByRole('main').querySelector('.variedades__resumen')

describe('the field and the matching, in the Catalog view', () => {
  test('is drawn between the title block and the pills', async () => {
    renderApp(VARIETIES)
    await screen.findByText('Sir Jack')
    const title = screen.getByRole('heading', { level: 1, name: 'Products' }).parentElement as HTMLElement
    const pills = screen.getByRole('group', { name: 'Products view' })
    expect(field().parentElement?.previousElementSibling).toBe(title)
    expect(field().parentElement?.nextElementSibling).toBe(pills)
  })

  test('filters the rows by name, ignoring case and accents, and keeps the list order', async () => {
    renderApp(VARIETIES)
    await screen.findByText('Sir Jack')

    await type('GOLD')
    expect(screen.getByRole('link', { name: /Café Gold/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Golden Cookies/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Sir Jack/ })).not.toBeInTheDocument()

    await userEvent.clear(field())
    await type('cafe')
    expect(screen.getAllByRole('link', { name: /Gold|Jack|Mango|Cookies/ })).toHaveLength(1)
    expect(screen.getByRole('link', { name: /Café Gold/ })).toBeInTheDocument()
  })

  test('matches a partial word, ignores spaces at the ends and an all-spaces text shows every row', async () => {
    renderApp(VARIETIES)
    await screen.findByText('Sir Jack')

    await type('  ango b ')
    expect(screen.getByRole('link', { name: /Mango Bomb/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Sir Jack/ })).not.toBeInTheDocument()

    await userEvent.clear(field())
    await type('   ')
    expect(screen.getByRole('link', { name: /Sir Jack/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Mango Bomb/ })).toBeInTheDocument()
    expect(noMatch()).not.toBeInTheDocument()
  })

  test('an inner space is part of what is looked for', async () => {
    renderApp(VARIETIES)
    await screen.findByText('Sir Jack')

    await type('sir  jack')
    expect(noMatch()).toBeInTheDocument()
    await userEvent.clear(field())
    await type('sir jack')
    expect(screen.getByRole('link', { name: /Sir Jack/ })).toBeInTheDocument()
  })

  test('text that matches nothing shows the one line and keeps Publish catalog', async () => {
    renderApp(VARIETIES)
    await screen.findByText('Sir Jack')

    await type('zzz')

    expect(noMatch()).toBeInTheDocument()
    expect(noMatch()).toHaveAttribute('data-copy', 'emptyLine')
    expect(screen.queryByRole('link', { name: /Sir Jack/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Publish catalog' })).toBeEnabled()
    expect(screen.getByRole('group', { name: 'Products view' })).toBeInTheDocument()
    expect(screen.queryByText(EMPTY_TITLE)).not.toBeInTheDocument()
  })
})

describe('the Stock view', () => {
  test('filters by name and keeps the summary and Archived (N) unfiltered', async () => {
    renderApp(VARIETIES)
    await tapStock()
    await screen.findByText('Sir Jack')
    const summary = summaryLine()?.textContent
    expect(summary).toBeTruthy()

    await type('mango')

    expect(screen.getByRole('link', { name: /Mango Bomb/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Sir Jack/ })).not.toBeInTheDocument()
    expect(summaryLine()?.textContent).toBe(summary)
    expect(await screen.findByRole('link', { name: /Archived \(1\)/ })).toBeInTheDocument()
  })

  test('no match keeps every other block: the summary, the actions, All entries and Archived (N)', async () => {
    renderApp(VARIETIES)
    await tapStock()
    await screen.findByText('Sir Jack')
    const summary = summaryLine()?.textContent

    await type('zzz')

    expect(noMatch()).toBeInTheDocument()
    expect(summaryLine()?.textContent).toBe(summary)
    expect(screen.getByRole('link', { name: '+ Stock entry' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Take from stock/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /All entries/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Archived \(1\)/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Publish catalog' })).not.toBeInTheDocument()
  })

  test('Archived Products are never shown, even by their exact name', async () => {
    renderApp(VARIETIES)
    await tapStock()
    await screen.findByText('Sir Jack')

    await type('zebra')

    expect(screen.queryByText(/Zebra Haze/)).not.toBeInTheDocument()
    expect(noMatch()).toBeInTheDocument()
  })
})

describe('how long the text lasts', () => {
  test('survives a switch between Catalog and Stock', async () => {
    renderApp(VARIETIES)
    await screen.findByText('Sir Jack')
    await type('mango')

    await tapStock()
    expect(field()).toHaveValue('mango')
    expect(screen.getByRole('link', { name: /Mango Bomb/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Catalog' }))
    expect(field()).toHaveValue('mango')
    expect(screen.queryByRole('link', { name: /Sir Jack/ })).not.toBeInTheDocument()
  })

  test('survives a trip to a Product page and back', async () => {
    const { router } = renderApp(VARIETIES)
    await screen.findByText('Sir Jack')
    await type('gold')
    await userEvent.click(screen.getByRole('link', { name: /Café Gold/ }))
    await waitFor(() => expect(router.state.location.pathname).toBe(pathTo(VARIETY, { id: 1 })))

    await act(() => router.navigate(-1))

    expect(await screen.findByRole('searchbox', { name: 'Search products' })).toHaveValue('gold')
    expect(screen.queryByRole('link', { name: /Sir Jack/ })).not.toBeInTheDocument()
  })

  test('a Product that left the list (archived on its page) gives the no-match line when its name is searched', async () => {
    renderApp(VARIETIES, {
      answers: {
        'GET /api/products': () =>
          json(
            200,
            PRODUCTS.filter((v) => v.id !== 1),
          ),
      },
    })
    await screen.findByText('Sir Jack')
    await type('cafe')
    expect(noMatch()).toBeInTheDocument()
  })

  test('is cleared by another tab', async () => {
    const { router } = renderApp(VARIETIES)
    await screen.findByText('Sir Jack')
    await type('mango')

    await userEvent.click(
      within(screen.getAllByRole('navigation', { name: 'Navigation' }).at(-1) as HTMLElement).getByRole('link', { name: 'Home' }),
    )
    await waitFor(() => expect(router.state.location.pathname).not.toBe(VARIETIES))
    await act(() => router.navigate(-1))

    expect(await screen.findByRole('searchbox', { name: 'Search products' })).toHaveValue('')
    expect(await screen.findByRole('link', { name: /Sir Jack/ })).toBeInTheDocument()
  })

  test('is cleared by a tap on the Products tab', async () => {
    renderApp(VARIETIES)
    await screen.findByText('Sir Jack')
    await type('mango')

    await userEvent.click(tapTarget())

    await waitFor(() => expect(field()).toHaveValue(''))
    expect(screen.getByRole('link', { name: /Sir Jack/ })).toBeInTheDocument()
  })

  test('is cleared by a reload', async () => {
    const first = renderApp(VARIETIES)
    await screen.findByText('Sir Jack')
    await type('mango')
    first.view.unmount()
    vi.unstubAllGlobals()

    renderApp(VARIETIES)

    await screen.findByText('Sir Jack')
    expect(field()).toHaveValue('')
  })

  test('is never kept in history state, the path or device storage', async () => {
    const { router } = renderApp(VARIETIES)
    await screen.findByText('Sir Jack')
    await type('mango')

    expect(JSON.stringify(router.state.location)).not.toContain('mango')
    expect(JSON.stringify(window.history.state)).not.toContain('mango')
    expect(JSON.stringify({ ...window.localStorage, ...window.sessionStorage })).not.toContain('mango')
  })
})

describe('the Clear control', () => {
  test('empties the field and keeps the focus on it', async () => {
    renderApp(VARIETIES)
    await screen.findByText('Sir Jack')
    await type('mango')

    await userEvent.click(screen.getByRole('button', { name: 'Clear' }))

    expect(field()).toHaveValue('')
    expect(field()).toHaveFocus()
    expect(screen.getByRole('link', { name: /Sir Jack/ })).toBeInTheDocument()
  })
})

describe('the states with no list to filter', () => {
  test('no Products with text typed shows the empty state, never the no-match line', async () => {
    renderApp(VARIETIES, {
      answers: {
        'GET /api/products': () => json(200, []),
        'GET /stock': () => json(200, { total: 0, products: [], entries: [] }),
      },
    })
    expect(await screen.findByText(EMPTY_TITLE)).toBeInTheDocument()

    await type('zzz')

    expect(screen.getByText(EMPTY_TITLE)).toBeInTheDocument()
    expect(screen.getByText(EMPTY_DETAIL)).toBeInTheDocument()
    expect(noMatch()).not.toBeInTheDocument()
  })

  test('while loading the field is drawn and the no-match line is not', async () => {
    renderApp(VARIETIES, {
      answers: { 'GET /stock': () => new Promise<Response>(() => undefined) },
    })
    await screen.findByRole('searchbox', { name: 'Search products' })

    await type('zzz')

    expect(field()).toHaveValue('zzz')
    expect(noMatch()).not.toBeInTheDocument()
    expect(screen.queryByText(EMPTY_TITLE)).not.toBeInTheDocument()
  })

  test('after a failure the field is drawn and the no-match line is not', async () => {
    renderApp(VARIETIES, {
      answers: { 'GET /stock': () => json(500, { code: 'unknown' }) },
    })
    await screen.findByText('Something went wrong. Try again.')

    await type('zzz')

    expect(field()).toBeInTheDocument()
    expect(noMatch()).not.toBeInTheDocument()
  })
})

describe('the computer layout', () => {
  test('has no search field', async () => {
    renderApp(VARIETIES, { computer: true })
    await screen.findByText('Sir Jack')
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  })
})
