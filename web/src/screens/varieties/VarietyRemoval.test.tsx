/**
 * A live variety's removal action at the screen seam (`varieties.md`, "Deleting and
 * archiving"): `VarietyPage` through Testing Library, the real router and flash provider,
 * `fetch` faked. The page shows the one action `GET /api/products/{id}` says (`removal`), asks
 * first, and leaves by the toast and the route the PRD names; it never invents a name or an
 * amount in a toast, the console or storage.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Outlet, RouterProvider, createMemoryRouter, useLocation } from 'react-router'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { keys } from '../../api/keys'
import type { Me } from '../../api/me'
import { SHOWN_EN } from '../../test/shownLanguage'
import FlashProvider from '../../flash/FlashProvider'
import { HOME, VARIETIES, VARIETY, pathTo, relative } from '../../routes'
import VarietyPage from './VarietyPage'
import VarietyRemoval from './VarietyRemoval'
import VarietyRoute from './VarietyRoute'
import { withProductsSearch } from './renderVarieties'
import { readSegment, withSegment } from './productsSegment'
import ContentArea from '../../components/ContentArea'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { aProduct } from '../../test/products'
import type { Variety } from '../Variedades'

const ME: Me = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-02', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }
const GONE_TEXT = 'That is gone. The list is up to date.'
const ARCHIVE_DETAIL =
  'You have 12 g left. If you archive it, they stop showing on Home and in the lists, but the stock is kept.'

function variety(id: number, name: string, removal: 'delete' | 'archive' | null = 'archive') {
  return { ...aProduct({ id, name }), removal }
}

function stockOf(grams: number, unit = 'gram') {
  const row = { product_id: 2, unit, quantity: grams, status: 'ok', sold_out_since: null, threshold: null, days_left: null }
  return { total: grams, products: [row], entries: [] }
}

const CATALOG = { text: '', header: '', footer: '', products: [] }

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

type Answers = Record<string, () => Response>

function defaults(removal: 'delete' | 'archive' | null, grams: number): Answers {
  return {
    'GET /api/products/2': () => json(200, variety(2, 'Blue Dream', removal)),
    'GET /api/products/2/prices': () => json(200, []),
    'GET /stock': () => json(200, stockOf(grams)),
    'GET /catalog': () => json(200, CATALOG),
  }
}

function Where() {
  const location = useLocation()
  return <output aria-label="ubicación">{location.pathname}</output>
}

function setComputer(matches: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }),
  })
}

interface Options {
  removal?: 'delete' | 'archive' | null
  grams?: number
  overrides?: Answers
  /** The list the left pane would have cached, as `GET /api/products` answered it. */
  list?: Variety[]
  computer?: boolean
  /** The state of the Products entry under the page: the segment the seller left it on. */
  listState?: unknown
}

function renderPage({ removal = 'archive', grams = 12, overrides = {}, list, computer = false, listState }: Options = {}) {
  setComputer(computer)
  const answers = { ...defaults(removal, grams), ...overrides }
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    const answer = answers[`${init?.method ?? 'GET'} ${url}`]
    if (answer === undefined) return Promise.reject(new Error(`unexpected request: ${init?.method ?? 'GET'} ${url}`))
    return Promise.resolve(answer())
  })
  vi.stubGlobal('fetch', fetchMock)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  if (list !== undefined) queryClient.setQueryData<Variety[]>(keys.varieties(), list)
  const router = createMemoryRouter(
    [
      {
        element: (
          <QueryClientProvider client={queryClient}>
            <FlashProvider>
              <MoneyFormatProvider format={ME.money}>{withProductsSearch(<Outlet context={ME} />)}</MoneyFormatProvider>
              <Where />
            </FlashProvider>
          </QueryClientProvider>
        ),
        children: [
          { path: relative(VARIETIES), element: <ContentArea as="main">Products screen</ContentArea> },
          {
            path: relative(VARIETY),
            element: <VarietyRoute render={(varietyId) => <VarietyPage varietyId={varietyId} />} />,
          },
        ],
      },
    ],
    { initialEntries: [{ pathname: VARIETIES, state: listState }, pathTo(VARIETY, { id: 2 })], initialIndex: 1 },
  )
  render(<RouterProvider router={router} />)
  return { router, fetchMock, queryClient }
}

function writes(fetchMock: ReturnType<typeof vi.fn>): string[] {
  return fetchMock.mock.calls
    .map(([url, init]) => ({ url: url as string, method: (init as RequestInit | undefined)?.method ?? 'GET' }))
    .filter(({ method }) => method !== 'GET')
    .map(({ url, method }) => `${method} ${url}`)
}

function reads(fetchMock: ReturnType<typeof vi.fn>, call: string): number {
  return fetchMock.mock.calls.filter(
    ([url, init]) => `${(init as RequestInit | undefined)?.method ?? 'GET'} ${url as string}` === call,
  ).length
}

afterEach(() => {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(window, 'matchMedia')
})

describe('the action the page offers', () => {
  test.each([
    ['delete', 'Delete product', 'Archive product'],
    ['archive', 'Archive product', 'Delete product'],
  ] as const)('removal "%s" offers "%s" and never "%s"', async (removal, offered, refused) => {
    renderPage({ removal })

    expect(await screen.findByRole('button', { name: offered })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: refused })).not.toBeInTheDocument()
  })

  test('"Delete product" is an icon + text critical action, not a filled button; only the dialog fills', async () => {
    const user = userEvent.setup()
    renderPage({ removal: 'delete' })

    const trigger = await screen.findByRole('button', { name: 'Delete product' })
    expect(trigger.textContent).toBe('Delete product')
    expect(trigger.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(trigger).toHaveClass('boton--critico')
    expect(trigger).not.toHaveClass('boton--destructivo')
    expect(trigger).not.toHaveClass('boton-icono')
    expect(document.querySelectorAll('.boton--destructivo')).toHaveLength(0)

    await user.click(trigger)

    const confirm = screen.getByRole('button', { name: 'Yes, delete it' })
    expect(confirm).toHaveClass('boton--destructivo')
    expect(document.querySelectorAll('.boton--destructivo')).toHaveLength(1)
  })

  test('"Archive product" keeps its non-destructive look', async () => {
    renderPage({ removal: 'archive' })

    const trigger = await screen.findByRole('button', { name: 'Archive product' })
    expect(trigger).toHaveClass('boton--suave')
    expect(trigger).not.toHaveClass('boton--critico')
  })

  test('a page that offers no removal shows neither action', async () => {
    renderPage({ removal: null })

    await screen.findByRole('heading', { name: 'Blue Dream' })
    expect(screen.queryByRole('button', { name: /^(Delete|Archive) product$/ })).not.toBeInTheDocument()
  })
})

describe('archiving', () => {
  test('asks first, naming the grams on hand, and nothing is sent until it is confirmed', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderPage({ overrides: { 'POST /api/products/2/archive': () => json(200, {}) } })

    await user.click(await screen.findByRole('button', { name: 'Archive product' }))

    expect(screen.getByRole('alertdialog')).toHaveTextContent(ARCHIVE_DETAIL)
    expect(writes(fetchMock)).toEqual([])
  })

  test('with zero stock it simply asks, with no grams', async () => {
    const user = userEvent.setup()
    renderPage({ grams: 0 })

    await user.click(await screen.findByRole('button', { name: 'Archive product' }))

    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'If you archive it, they stop showing on Home and in the lists, but the stock is kept.',
    )
    expect(screen.getByRole('alertdialog')).not.toHaveTextContent('You have')
  })

  test('with negative stock it says the shortfall, not "You have"', async () => {
    const user = userEvent.setup()
    renderPage({ grams: -5 })

    await user.click(await screen.findByRole('button', { name: 'Archive product' }))

    expect(screen.getByRole('alertdialog')).toHaveTextContent('It has a shortfall of 5 g.')
    expect(screen.getByRole('alertdialog')).not.toHaveTextContent('You have')
  })

  test.each([
    ['kilogram', 2, 'You have 2 kg left.'],
    ['kilogram', -1.5, 'It has a shortfall of 1,5 kg.'],
    ['unit', 5, 'You have 5 u left.'],
    ['unit', -3, 'It has a shortfall of 3 u.'],
    ['gram', 1250, 'You have 1.250 g left.'],
    ['gram', -500, 'It has a shortfall of 500 g.'],
  ])('a Product in %s with %s on hand reads "%s"', async (unit, quantity, sentence) => {
    const user = userEvent.setup()
    renderPage({ overrides: { 'GET /stock': () => json(200, stockOf(quantity, unit)) } })

    await user.click(await screen.findByRole('button', { name: 'Archive product' }))

    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent(`${sentence} If you archive it, they stop showing on Home and in the lists, but the stock is kept.`)
    if (unit !== 'gram') expect(dialog).not.toHaveTextContent(/\d g\b/)
  })

  test('a Stock answer with a Unit outside the seven is refused whole: the page offers no Archive and writes no figure', async () => {
    renderPage({ overrides: { 'GET /stock': () => json(200, stockOf(3, 'pound')) } })

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Archive product' })).not.toBeInTheDocument()
    expect(screen.queryByText(/\d g\b/)).not.toBeInTheDocument()
  })

  test('a stock answer without the Product\'s row asks with the generic sentence, with Archive enabled', async () => {
    const user = userEvent.setup()
    renderPage({ overrides: { 'GET /stock': () => json(200, { total: 0, products: [], entries: [] }) } })

    const archive = await screen.findByRole('button', { name: 'Archive product' })
    expect(archive).toBeEnabled()
    await user.click(archive)

    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'If you archive it, they stop showing on Home and in the lists, but the stock is kept.',
    )
    expect(screen.getByRole('alertdialog')).not.toHaveTextContent('You have')
  })

  test('"No, keep it" closes the dialog and sends nothing', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderPage()
    await user.click(await screen.findByRole('button', { name: 'Archive product' }))

    await user.click(screen.getByRole('button', { name: 'No, keep it' }))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(writes(fetchMock)).toEqual([])
  })

  test('confirming archives, goes back to Variedades and says "Product archived"', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderPage({ overrides: { 'POST /api/products/2/archive': () => json(200, {}) } })
    await user.click(await screen.findByRole('button', { name: 'Archive product' }))

    await user.click(screen.getByRole('button', { name: 'Yes, archive it' }))

    expect(await screen.findByText('Products screen')).toBeInTheDocument()
    expect(await screen.findByText('Product archived')).toBeInTheDocument()
    expect(writes(fetchMock)).toEqual(['POST /api/products/2/archive'])
  })
})

/**
 * `readStock` refuses a Unit outside the seven for the whole answer (see the test above), so the page never
 * holds such a row and the unknown-Unit sentences cannot be reached through `VarietyPage`: they are shown
 * here with `VarietyRemoval` mounted as the page mounts it, the stock prop being the one thing it is given.
 */
describe('archiving a Product whose Unit cannot be read', () => {
  function renderRemoval(stock: { quantity: unknown; unit: unknown }) {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const router = createMemoryRouter(
      [
        {
          path: HOME,
          element: (
            <QueryClientProvider client={queryClient}>
              <FlashProvider>
                <MoneyFormatProvider format={ME.money}>
                  <VarietyRemoval varietyId={2} removal="archive" stock={stock} />
                </MoneyFormatProvider>
              </FlashProvider>
            </QueryClientProvider>
          ),
        },
      ],
      { initialEntries: [HOME] },
    )
    render(<RouterProvider router={router} />)
  }

  test.each([
    [3, 'pound', 'It still has stock.'],
    [-4, 'pound', 'It has a shortfall.'],
    [3, null, 'It still has stock.'],
    [-4, undefined, 'It has a shortfall.'],
    [Number.POSITIVE_INFINITY, 'kilogram', 'It still has stock.'],
  ])('%s of Unit %s reads "%s", with no figure and no unit', async (quantity, unit, sentence) => {
    const user = userEvent.setup()
    renderRemoval({ quantity, unit })

    await user.click(await screen.findByRole('button', { name: 'Archive product' }))

    const dialog = screen.getByRole('alertdialog')
    expect(dialog).toHaveTextContent(`${sentence} If you archive it, they stop showing on Home and in the lists, but the stock is kept.`)
    expect(dialog).not.toHaveTextContent(/\d/)
    expect(dialog).not.toHaveTextContent(/\bg\b/)
    expect(dialog).not.toHaveTextContent('You have')
  })
})

describe('leaving the page by Delete from the Stock segment', () => {
  test.each([
    ['archives', 'archive', 'Archive product', 'Yes, archive it', { 'POST /api/products/2/archive': () => json(200, {}) }],
    ['deletes', 'delete', 'Delete product', 'Yes, delete it', { 'DELETE /api/products/2': () => new Response(null, { status: 204 }) }],
  ] as const)('confirming it %s and lands on Products opened on Catalog', async (_verb, removal, trigger, confirm, overrides) => {
    const user = userEvent.setup()
    const { router } = renderPage({ removal, overrides, listState: withSegment(null, 'stock') })
    await user.click(await screen.findByRole('button', { name: trigger }))

    await user.click(screen.getByRole('button', { name: confirm }))

    expect(await screen.findByText('Products screen')).toBeInTheDocument()
    expect(readSegment(router.state.location.state)).toBe('catalog')
  })
})

describe('deleting', () => {
  test('asks first in a destructive dialog, then deletes, goes back and says "Product deleted"', async () => {
    const user = userEvent.setup()
    const { fetchMock } = renderPage({
      removal: 'delete',
      overrides: { 'DELETE /api/products/2': () => new Response(null, { status: 204 }) },
    })
    await user.click(await screen.findByRole('button', { name: 'Delete product' }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent("This can't be undone.")
    expect(writes(fetchMock)).toEqual([])

    await user.click(screen.getByRole('button', { name: 'Yes, delete it' }))

    expect(await screen.findByText('Products screen')).toBeInTheDocument()
    expect(await screen.findByText('Product deleted')).toBeInTheDocument()
    expect(writes(fetchMock)).toEqual(['DELETE /api/products/2'])
  })

  test('history that appeared after the page loaded: no toast, the page is read again and offers "Archive product"', async () => {
    const user = userEvent.setup()
    let removal: 'delete' | 'archive' = 'delete'
    const { fetchMock } = renderPage({
      removal: 'delete',
      overrides: {
        'GET /api/products/2': () => json(200, variety(2, 'Blue Dream', removal)),
        'DELETE /api/products/2': () => {
          removal = 'archive'
          return json(409, { code: 'variety.has_history' })
        },
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Delete product' }))

    await user.click(screen.getByRole('button', { name: 'Yes, delete it' }))

    expect(await screen.findByRole('button', { name: 'Archive product' })).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.queryByText(/^Product (deleted|archived)$/)).not.toBeInTheDocument()
    expect(reads(fetchMock, 'GET /api/products/2')).toBe(2)
  })
})

describe('a variety that is already gone', () => {
  test.each(['variety.not_found', 'variety.archived'])(
    'a confirm answered "%s" closes the dialog, refreshes and says the generic notice',
    async (code) => {
      const user = userEvent.setup()
      const { fetchMock } = renderPage({
        removal: 'delete',
        // The page itself stays readable, so the notice is on screen, not the gone screen.
        overrides: { 'DELETE /api/products/2': () => json(404, { code }) },
      })
      await user.click(await screen.findByRole('button', { name: 'Delete product' }))

      await user.click(screen.getByRole('button', { name: 'Yes, delete it' }))

      expect(await screen.findByText(GONE_TEXT)).toBeInTheDocument()
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
      expect(screen.queryByText('Product deleted')).not.toBeInTheDocument()
      await waitFor(() => expect(reads(fetchMock, 'GET /api/products/2')).toBeGreaterThan(1))
    },
  )
})

describe('a dropped network or a failure', () => {
  test('offline keeps the page and says so, with no toast', async () => {
    const user = userEvent.setup()
    renderPage({
      overrides: {
        'POST /api/products/2/archive': () => {
          throw new TypeError('Failed to fetch')
        },
      },
    })
    await user.click(await screen.findByRole('button', { name: 'Archive product' }))

    await user.click(screen.getByRole('button', { name: 'Yes, archive it' }))

    expect(await screen.findByText(/offline/i)).toBeInTheDocument()
    expect(screen.queryByText(/^Product (deleted|archived)$/)).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Blue Dream' })).toBeInTheDocument()
  })
})

describe('the computer', () => {
  const LIST = [variety(1, 'Amnesia'), variety(2, 'Blue Dream'), variety(3, 'Critical')]

  test('removing the selected variety selects the next one by name', async () => {
    const user = userEvent.setup()
    renderPage({ computer: true, list: LIST, overrides: { 'POST /api/products/2/archive': () => json(200, {}) } })
    await user.click(await screen.findByRole('button', { name: 'Archive product' }))

    await user.click(screen.getByRole('button', { name: 'Yes, archive it' }))

    await waitFor(() => expect(screen.getByLabelText('ubicación')).toHaveTextContent(pathTo(VARIETY, { id: 3 })))
  })

  test('the last one by name selects the previous one', async () => {
    const user = userEvent.setup()
    renderPage({
      computer: true,
      list: [variety(1, 'Amnesia'), variety(2, 'Blue Dream')],
      overrides: { 'POST /api/products/2/archive': () => json(200, {}) },
    })
    await user.click(await screen.findByRole('button', { name: 'Archive product' }))

    await user.click(screen.getByRole('button', { name: 'Yes, archive it' }))

    await waitFor(() => expect(screen.getByLabelText('ubicación')).toHaveTextContent(pathTo(VARIETY, { id: 1 })))
  })

  test('the only one left goes to the list with nothing selected', async () => {
    const user = userEvent.setup()
    const { queryClient } = renderPage({
      computer: true,
      removal: 'delete',
      list: [variety(2, 'Blue Dream', 'delete')],
      overrides: { 'DELETE /api/products/2': () => new Response(null, { status: 204 }) },
    })
    await user.click(await screen.findByRole('button', { name: 'Delete product' }))

    await user.click(screen.getByRole('button', { name: 'Yes, delete it' }))

    await waitFor(() => expect(screen.getByLabelText('ubicación')).toHaveTextContent(/^\/varieties$/))
    expect(queryClient.getQueryData(keys.varieties())).toEqual([])
  })

  test('a phone goes back to Variedades, whatever the list holds', async () => {
    const user = userEvent.setup()
    renderPage({ list: LIST, overrides: { 'POST /api/products/2/archive': () => json(200, {}) } })
    await user.click(await screen.findByRole('button', { name: 'Archive product' }))

    await user.click(screen.getByRole('button', { name: 'Yes, archive it' }))

    await waitFor(() => expect(screen.getByLabelText('ubicación')).toHaveTextContent(/^\/varieties$/))
  })
})

describe('what is never written down', () => {
  test('no name or amount reaches a toast, the console or storage', async () => {
    const user = userEvent.setup()
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) => vi.spyOn(console, method))
    renderPage({ overrides: { 'POST /api/products/2/archive': () => json(200, {}) } })
    await user.click(await screen.findByRole('button', { name: 'Archive product' }))

    await user.click(screen.getByRole('button', { name: 'Yes, archive it' }))

    const toast = (await screen.findByText('Product archived')).closest('.aviso-exito')
    expect(toast).not.toBeNull()
    expect(toast).not.toHaveTextContent('Blue Dream')
    expect(toast).not.toHaveTextContent('12')
    for (const spy of spies) expect(spy).not.toHaveBeenCalled()
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toMatch(/Blue Dream|12/)
    vi.restoreAllMocks()
  })
})
