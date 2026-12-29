/**
 * `Catalogo` at the screen seam (plan, "Front"): the preview built only from
 * `telegramPreview(text)`, "What does not go out and why" told by one word per variety, the
 * links out, and the one-off edit (`edited-message.md`). Unedited, Share and Copy hand out the
 * API's text without its paired `**` and wait for the open's fetch; edited, they hand out the
 * draft exactly. It edits no product attribute (that is the variety's own page). The API is faked
 * at `fetch`, never mocked deeper (CODING_STANDARDS §10).
 */

import { CATALOG as CATALOG_PATH, SETTINGS_CATALOG_MESSAGE, VARIETIES, VARIETY } from '../routes'
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Outlet, RouterProvider, createMemoryRouter, useLocation } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import type { Me } from '../api/me'
import { SHOWN_EN } from '../test/shownLanguage'
import * as clipboard from '../clipboard'
import * as share from '../share'
import Shell from '../shell/Shell'
import Catalogo from './Catalogo'
import { iconAndTextProblems } from '../test/iconAndTextRule'
import { baselineText } from '../i18n/testing'
import { MoneyFormatProvider } from '../format/MoneyFormatProvider'

const PREVIEW = 'How it looks in Telegram'
const preview = () => screen.getByRole('button', { name: PREVIEW })
const field = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: PREVIEW })
const backToTheOriginal = () => screen.queryByRole('button', { name: 'Back to the original' })
const copy = () => screen.getByRole('button', { name: 'Copy' })
const shareButton = () => screen.getByRole('button', { name: 'Share' })
const publishLine = () => screen.queryByText("Publish sends the app's text, not your edit.")

const EMPTY_STATE_TITLE = baselineText('catalog.ts:EMPTY_STATE_TITLE')
const EMPTY_STATE_DETAIL = baselineText('catalog.ts:EMPTY_STATE_DETAIL')

vi.mock('../clipboard', () => ({ copyText: vi.fn().mockResolvedValue(true) }))
vi.mock('../share', () => ({
  canShare: vi.fn(() => true),
  shareText: vi.fn().mockResolvedValue('shared'),
}))

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function VarietyLanding() {
  const location = useLocation()
  return (
    <div>
      Aterrizaste en {location.pathname}
      {location.hash}
    </div>
  )
}

const ME: Me = { email: 'vos@lahuerta.com', business_name: 'La Huerta', today: '2026-10-02', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }

function Provide() {
  return <MoneyFormatProvider format={ME.money}><Outlet context={ME} /></MoneyFormatProvider>
}

function renderCatalogo(
  fetchMock: ReturnType<typeof vi.fn>,
  queryClient: QueryClient = new QueryClient(),
): QueryClient & { unmount: () => void; router: ReturnType<typeof createMemoryRouter> } {
  vi.stubGlobal('fetch', fetchMock)
  const router = createMemoryRouter(
    [
      {
        element: <Provide />,
        children: [
          { path: CATALOG_PATH, element: <Catalogo /> },
          { path: VARIETIES, element: <div>Aterrizaste en Variedades</div> },
          { path: VARIETY, element: <VarietyLanding /> },
          { path: SETTINGS_CATALOG_MESSAGE, element: <div>Aterrizaste en el mensaje del catálogo</div> },
        ],
      },
    ],
    { initialEntries: [CATALOG_PATH] },
  )
  const { unmount } = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return Object.assign(queryClient, { unmount, router })
}

afterEach(() => {
  onlineManager.setOnline(true)
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  vi.mocked(share.canShare).mockReturnValue(true)
})

// `CATALOG.text` with its paired `**` removed by hand: what Copiar and Compartir hand out.
const CATALOG_PLAIN =
  '🌿 CATÁLOGO 🌿\n\n🥇 24K Gold\n• 60% índica / 40% sativa\n• Aroma/flavor: cítrico\n• Precio x gramo: $11.000\n• From 10 g: $10.000 c/u\n\n📩 Consultas y pedidos por privado.'

const CATALOG = {
  text: '🌿 **CATÁLOGO** 🌿\n\n🥇 **24K Gold**\n• 60% índica / 40% sativa\n• Aroma/flavor: cítrico\n• Precio x gramo: $11.000\n• From 10 g: $10.000 c/u\n\n📩 Consultas y pedidos por privado.',
  header: '🌿 **CATÁLOGO** 🌿',
  footer: '📩 Consultas y pedidos por privado.',
  products: [
    {
      product_id: 1,
      name: '24K Gold',
      emoji: '🥇',
      indica_share: 60,
      aroma: 'cítrico',
      shown: true,
      state: 'in',
    },
    {
      product_id: 2,
      name: 'Sir Jack',
      emoji: '👑',
      indica_share: null,
      aroma: null,
      shown: false,
      state: 'hidden',
    },
  ],
}

// Every test but the ones that build `withPinnedCatalog` explicitly leaves the bot
// section's own fetch (`GET /pinned-catalog`) unmocked: this fallback answers it with
// "nothing saved yet" so the catalog-only tests above don't have to know the bot
// section exists, the same way they never had to mock `/catalog/products` twice.
const DEFAULT_PINNED_CATALOG = {
  token_saved_on: null,
  own_chat: null,
  channel_chat: null,
  can_publish: false,
  publish_blocked_by: 'not_tested',
  status: null,
}

function defaultResponse(url: string): Response {
  return jsonResponse(200, url === '/pinned-catalog' ? DEFAULT_PINNED_CATALOG : CATALOG)
}

test('neither Compartir nor Copiar is rendered while the first fetch is pending', async () => {
  const pending = new Promise<Response>(() => {})
  renderCatalogo(
    vi.fn((url: string) =>
      url === '/pinned-catalog' ? Promise.resolve(jsonResponse(200, DEFAULT_PINNED_CATALOG)) : pending,
    ),
  )

  await screen.findByRole('button', { name: 'Publish' })
  expect(screen.queryByRole('button', { name: 'Copy' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Share' })).not.toBeInTheDocument()
})

test("with the cache already holding a catalog, both buttons stay disabled until this mount's own fetch resolves", async () => {
  const queryClient = new QueryClient()
  queryClient.setQueryData(['catalog'], { ...CATALOG, text: 'texto viejo' })
  let resolveFetch: (value: Response) => void = () => {}
  const pending = new Promise<Response>((resolve) => {
    resolveFetch = resolve
  })
  renderCatalogo(
    vi.fn((url: string) =>
      url === '/pinned-catalog' ? Promise.resolve(jsonResponse(200, DEFAULT_PINNED_CATALOG)) : pending,
    ),
    queryClient,
  )

  expect(await screen.findByRole('button', { name: 'Copy' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Share' })).toBeDisabled()

  resolveFetch(jsonResponse(200, CATALOG))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Copy' })).toBeEnabled())
  expect(screen.getByRole('button', { name: 'Share' })).toBeEnabled()
})

test('opening the screen again after another reader unmounted asks the server again', async () => {
  const fetchMock = vi.fn((url: string) => Promise.resolve(defaultResponse(url)))
  const first = renderCatalogo(fetchMock)
  await screen.findByRole('button', { name: 'Copy' })
  first.unmount()

  renderCatalogo(fetchMock, first)
  await screen.findByRole('button', { name: 'Copy' })

  const catalogCalls = fetchMock.mock.calls.filter(([url]) => url === '/catalog')
  expect(catalogCalls).toHaveLength(2)
})

test('the preview reads bold where ** pairs sit, with the markers hidden', async () => {
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  await screen.findByRole('button', { name: 'Copy' })
  const bold = within(preview()).getByText('24K Gold')
  expect(bold.tagName).toBe('STRONG')
  expect(within(preview()).queryByText('**24K Gold**')).not.toBeInTheDocument()
})

test('shows the empty state and no Copiar when nothing qualifies', async () => {
  renderCatalogo(
    vi.fn((url: string) =>
      Promise.resolve(
        url === '/pinned-catalog'
          ? jsonResponse(200, DEFAULT_PINNED_CATALOG)
          : jsonResponse(200, { ...CATALOG, text: null }),
      ),
    ),
  )

  expect(await screen.findByText(EMPTY_STATE_TITLE)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Copy' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Share' })).not.toBeInTheDocument()
})

function catalogFetch(catalog: unknown): ReturnType<typeof vi.fn> {
  return vi.fn((url: string) =>
    Promise.resolve(
      url === '/pinned-catalog' ? jsonResponse(200, DEFAULT_PINNED_CATALOG) : jsonResponse(200, catalog),
    ),
  )
}

function variety(id: number, name: string, state: string) {
  return { product_id: id, name, emoji: null, indica_share: null, aroma: null, shown: true, state }
}

function reasonsSection(): HTMLElement {
  const heading = screen.getByText('What does not go out and why')
  return heading.parentElement as HTMLElement
}

test('"What does not go out and why" lists every variety out of the catalog with its one word, and none that goes out', async () => {
  renderCatalogo(
    catalogFetch({
      ...CATALOG,
      products: [
        variety(1, '24K Gold', 'in'),
        variety(2, 'Sir Jack', 'hidden'),
        variety(3, 'Mango Bomb', 'no_price'),
        variety(4, 'Golden Cookies', 'sold_out'),
        variety(5, 'Lemon Haze', 'no_entries'),
      ],
    }),
  )

  await screen.findByText('What does not go out and why')
  const rows = within(reasonsSection()).getAllByRole('listitem')
  expect(rows.map((row) => row.textContent)).toEqual([
    'Sir Jackhidden',
    'Mango Bombno price',
    'Golden Cookiessold out',
    'Lemon Hazeno entries',
  ])
  expect(within(reasonsSection()).queryByText('24K Gold')).not.toBeInTheDocument()
})

test('with nothing out of the catalog the reasons section is not drawn', async () => {
  renderCatalogo(catalogFetch({ ...CATALOG, products: [variety(1, '24K Gold', 'in')] }))

  await screen.findByRole('button', { name: 'Copy' })
  expect(screen.queryByText('What does not go out and why')).not.toBeInTheDocument()
})

test('a variety left out opens its "In the catalog" section on its page', async () => {
  renderCatalogo(catalogFetch({ ...CATALOG, products: [variety(7, 'Sir Jack', 'hidden')] }))

  await userEvent.click(await screen.findByRole('link', { name: 'Sir Jack' }))

  expect(await screen.findByText('Aterrizaste en /varieties/7#en-el-catalogo')).toBeInTheDocument()
})

test('the shell\'s "‹ Products" is the only back and goes to the list, by history and with none', async () => {
  vi.stubGlobal('fetch', vi.fn((url: string) => Promise.resolve(defaultResponse(url))))
  const router = createMemoryRouter(
    [
      {
        element: <Provide />,
        children: [
          {
            element: <Shell />,
            children: [
              { path: CATALOG_PATH, element: <Catalogo />, handle: { screen: 'catalog' } },
              { path: VARIETIES, element: <div>Aterrizaste en Variedades</div>, handle: { screen: 'varieties' } },
            ],
          },
        ],
      },
    ],
    { initialEntries: [CATALOG_PATH] },
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )

  const backs = await screen.findAllByRole('button', { name: /^‹ / })
  expect(backs.map((back) => back.textContent)).toEqual(['‹ Products'])
  await userEvent.click(backs[0]!)

  expect(await screen.findByText('Aterrizaste en Variedades')).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(VARIETIES)
})

test('Compartir hands the share sheet the API text without its paired markers, line breaks and spaces kept, and shows nothing after', async () => {
  const text = '🌿 **CATÁLOGO** 🌿\n\n  🥇 **24K Gold**  \n• Precio x gramo: $11.000\n\n'
  renderCatalogo(catalogFetch({ ...CATALOG, text }))

  await userEvent.click(await screen.findByRole('button', { name: 'Share' }))

  expect(share.shareText).toHaveBeenCalledTimes(1)
  expect(vi.mocked(share.shareText).mock.calls[0]?.[0]).toBe(
    '🌿 CATÁLOGO 🌿\n\n  🥇 24K Gold  \n• Precio x gramo: $11.000\n\n',
  )
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.queryByText('Catalog copied')).not.toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

test('a cancelled share shows nothing at all', async () => {
  vi.mocked(share.shareText).mockResolvedValueOnce('cancelled')
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  await userEvent.click(await screen.findByRole('button', { name: 'Share' }))

  await waitFor(() => expect(share.shareText).toHaveBeenCalled())
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.queryByText('Could not share.')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Copy' })).toBeEnabled()
})

test('a failed share shows only the fixed message and leaves Copiar available', async () => {
  vi.mocked(share.shareText).mockResolvedValueOnce('failed')
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  await userEvent.click(await screen.findByRole('button', { name: 'Share' }))

  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent(/^Could not share\.$/)
  expect(screen.getByRole('button', { name: 'Copy' })).toBeEnabled()
  await userEvent.click(screen.getByRole('button', { name: 'Copy' }))
  expect(clipboard.copyText).toHaveBeenCalledWith(CATALOG_PLAIN)
})

test('where the browser cannot share, Compartir is not shown and Copiar remains', async () => {
  vi.mocked(share.canShare).mockReturnValue(false)
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  expect(await screen.findByRole('button', { name: 'Copy' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Share' })).not.toBeInTheDocument()
})

test('sharing and copying write nothing to the console or to browser storage', async () => {
  vi.mocked(share.shareText).mockResolvedValueOnce('failed')
  vi.mocked(clipboard.copyText).mockResolvedValueOnce(false)
  const spies = (['log', 'warn', 'error', 'info', 'debug'] as const).map((method) =>
    vi.spyOn(globalThis.console, method).mockImplementation(() => {}),
  )
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  await userEvent.click(await screen.findByRole('button', { name: 'Share' }))
  await userEvent.click(screen.getByRole('button', { name: 'Copy' }))
  await screen.findAllByRole('alert')

  for (const spy of spies) expect(spy).not.toHaveBeenCalled()
  expect(window.localStorage.length).toBe(0)
  expect(window.sessionStorage.length).toBe(0)
  vi.restoreAllMocks()
})

test('Copiar copies the API text without its paired markers through copyText and shows the toast', async () => {
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  await userEvent.click(await screen.findByRole('button', { name: 'Copy' }))

  expect(clipboard.copyText).toHaveBeenCalledTimes(1)
  expect(clipboard.copyText).toHaveBeenCalledWith(CATALOG_PLAIN)
  expect(await screen.findByText('Catalog copied')).toBeInTheDocument()
})

test('Compartir hands out the same plain text as Copiar while the preview still reads bold', async () => {
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  await userEvent.click(await screen.findByRole('button', { name: 'Share' }))

  expect(share.shareText).toHaveBeenCalledWith(CATALOG_PLAIN)
  expect(within(preview()).getByText('24K Gold').tagName).toBe('STRONG')
})

test('a failed copy shows the fixed message and no toast', async () => {
  vi.mocked(clipboard.copyText).mockResolvedValueOnce(false)
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  await userEvent.click(await screen.findByRole('button', { name: 'Copy' }))

  expect(await screen.findByText('Could not copy.')).toBeInTheDocument()
  expect(screen.queryByText('Catalog copied')).not.toBeInTheDocument()
})

test('the catalog screen offers no header or footer editing, only the link out', async () => {
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  expect(await screen.findByRole('link', { name: 'Edit header and footer' })).toBeInTheDocument()
  expect(screen.queryByLabelText('Header')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Footer')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Save the message' })).not.toBeInTheDocument()
})

test('the catalog screen still shows the preview, Copiar, the pin status and Publicar', async () => {
  const published = {
    ...DEFAULT_PINNED_CATALOG,
    can_publish: true,
    publish_blocked_by: null,
    status: { state: 'up_to_date', reason: null, last_published_on: '2026-10-01' },
  }
  renderCatalogo(
    vi.fn((url: string) =>
      Promise.resolve(jsonResponse(200, url === '/pinned-catalog' ? published : CATALOG)),
    ),
  )

  expect(await screen.findByText('How it looks in Telegram')).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Copy' })).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Publish' })).toBeInTheDocument()
  expect(await screen.findByText('Up to date')).toBeInTheDocument()
})

test('"Edit header and footer" opens Settings → Catalog message', async () => {
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  await userEvent.click(await screen.findByRole('link', { name: 'Edit header and footer' }))

  expect(await screen.findByText('Aterrizaste en el mensaje del catálogo')).toBeInTheDocument()
})

test('the catalog screen offers no bot settings: they live in Integraciones', async () => {
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  await screen.findByRole('button', { name: 'Publish' })
  expect(screen.queryByLabelText('Bot token')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Test it' })).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Your chat', { exact: false })).not.toBeInTheDocument()
})

test('the catalog screen edits no product attribute: no Editar button and no field', async () => {
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  await screen.findByRole('link', { name: 'Edit header and footer' })
  expect(screen.queryByRole('button', { name: /^Editar / })).not.toBeInTheDocument()
  expect(screen.queryByText('Atributos en el catálogo')).not.toBeInTheDocument()
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
})

test('Publicar is icon + text: the icon is hidden, so the name stays the word', async () => {
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  const publish = await screen.findByRole('button', { name: 'Publish' })
  const icon = publish.querySelector('svg')
  expect(icon).not.toBeNull()
  expect(icon).toHaveAttribute('aria-hidden', 'true')
})

test('"Edit header and footer" is a text link with no icon', async () => {
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  const link = await screen.findByRole('link', { name: 'Edit header and footer' })
  expect(link.querySelector('svg')).toBeNull()
})

test('the empty state shows the registered title and line, each within its limit', async () => {
  renderCatalogo(
    vi.fn((url: string) =>
      Promise.resolve(jsonResponse(200, url === '/pinned-catalog' ? DEFAULT_PINNED_CATALOG : { ...CATALOG, text: null })),
    ),
  )

  expect(await screen.findByText(EMPTY_STATE_TITLE)).toBeInTheDocument()
  expect(screen.getByText(EMPTY_STATE_DETAIL)).toBeInTheDocument()
  expect(Array.from(EMPTY_STATE_TITLE).length).toBeLessThanOrEqual(40)
  expect(Array.from(EMPTY_STATE_DETAIL).length).toBeLessThanOrEqual(80)
})

test('Compartir keeps its word and Copiar is icon + text, the icons hidden; "Edit header and footer" stays a text link', async () => {
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  const share = await screen.findByRole('button', { name: 'Share' })
  const copy = screen.getByRole('button', { name: 'Copy' })

  for (const button of [share, copy]) {
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(button).not.toHaveClass('boton-icono')
  }
  expect(share).toHaveTextContent('Share')
  expect(copy).toHaveTextContent('Copy')
  const edit = screen.getByRole('link', { name: 'Edit header and footer' })
  expect(edit.querySelector('svg')).toBeNull()
  expect(screen.queryByText('Volver')).not.toBeInTheDocument()
  // The product name links of "What does not go out and why" are plain row links, not controls of the rule.
  const problems = iconAndTextProblems(document.body, { optionClasses: ['catalog-message__preview'] }).filter(
    (problem) => !problem.includes('catalogo__fila-nombre'),
  )
  expect(problems).toEqual([])
})

// A share or copy promise the test settles by hand: what the iOS sheet that spins forever
// (never) or that closes late (later) looks like from the screen.
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => {}
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

test('a share that never settles holds neither Compartir nor Copiar, and another tap shares again', async () => {
  vi.mocked(share.shareText)
    .mockReturnValueOnce(new Promise(() => {}))
    .mockReturnValueOnce(new Promise(() => {}))
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  await userEvent.click(await screen.findByRole('button', { name: 'Share' }))

  expect(screen.getByRole('button', { name: 'Share' })).toBeEnabled()
  expect(screen.getByRole('button', { name: 'Copy' })).toBeEnabled()
  await userEvent.click(screen.getByRole('button', { name: 'Share' }))
  expect(share.shareText).toHaveBeenCalledTimes(2)
  expect(vi.mocked(share.shareText).mock.calls.map(([text]) => text)).toEqual([CATALOG_PLAIN, CATALOG_PLAIN])
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('an earlier share that fails after a newer one shared shows nothing', async () => {
  const first = deferred<'shared' | 'cancelled' | 'failed'>()
  vi.mocked(share.shareText).mockReturnValueOnce(first.promise).mockResolvedValueOnce('shared')
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  await userEvent.click(await screen.findByRole('button', { name: 'Share' }))
  await userEvent.click(screen.getByRole('button', { name: 'Share' }))
  first.resolve('failed')
  await act(async () => {
    await first.promise
  })

  expect(share.shareText).toHaveBeenCalledTimes(2)
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('an earlier share that shares after a newer one failed leaves the alert shown', async () => {
  const first = deferred<'shared' | 'cancelled' | 'failed'>()
  vi.mocked(share.shareText).mockReturnValueOnce(first.promise).mockResolvedValueOnce('failed')
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  await userEvent.click(await screen.findByRole('button', { name: 'Share' }))
  await userEvent.click(screen.getByRole('button', { name: 'Share' }))
  expect(await screen.findByRole('alert')).toHaveTextContent(/^Could not share\.$/)
  first.resolve('shared')
  await act(async () => {
    await first.promise
  })

  expect(screen.getByRole('alert')).toHaveTextContent(/^Could not share\.$/)
})

test('with a share pending, Copiar copies the plain text and shows the toast', async () => {
  vi.mocked(share.shareText).mockReturnValueOnce(new Promise(() => {}))
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  await userEvent.click(await screen.findByRole('button', { name: 'Share' }))
  await userEvent.click(screen.getByRole('button', { name: 'Copy' }))

  expect(clipboard.copyText).toHaveBeenCalledWith(CATALOG_PLAIN)
  expect(await screen.findByText('Catalog copied')).toBeInTheDocument()
})

test('a copy that never settles holds nothing, and the next copy shows its toast', async () => {
  vi.mocked(clipboard.copyText).mockReturnValueOnce(new Promise(() => {})).mockResolvedValueOnce(true)
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  await userEvent.click(await screen.findByRole('button', { name: 'Copy' }))
  expect(screen.getByRole('button', { name: 'Copy' })).toBeEnabled()
  await userEvent.click(screen.getByRole('button', { name: 'Copy' }))

  expect(clipboard.copyText).toHaveBeenCalledTimes(2)
  expect(await screen.findByText('Catalog copied')).toBeInTheDocument()
})

test('an earlier copy that fails after a newer one succeeded shows no error', async () => {
  const first = deferred<boolean>()
  vi.mocked(clipboard.copyText).mockReturnValueOnce(first.promise).mockResolvedValueOnce(true)
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))

  await userEvent.click(await screen.findByRole('button', { name: 'Copy' }))
  await userEvent.click(screen.getByRole('button', { name: 'Copy' }))
  expect(await screen.findByText('Catalog copied')).toBeInTheDocument()
  first.resolve(false)
  await act(async () => {
    await first.promise
  })

  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByText('Catalog copied')).toBeInTheDocument()
})

test('Compartir calls shareText inside the tap itself, before any await', async () => {
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))
  const button = await screen.findByRole('button', { name: 'Share' })

  fireEvent.click(button)

  expect(share.shareText).toHaveBeenCalledTimes(1)
})

test('Copiar calls copyText inside the tap itself, before any await', async () => {
  renderCatalogo(vi.fn((url: string) => Promise.resolve(defaultResponse(url))))
  const button = await screen.findByRole('button', { name: 'Copy' })

  fireEvent.click(button)

  expect(clipboard.copyText).toHaveBeenCalledTimes(1)
})

// The edit (`edited-message.md`): a server whose next answer to `GET /catalog` the test picks.

type Answer = () => Promise<Response>

const reads = (catalog: unknown): Answer => () => Promise.resolve(jsonResponse(200, catalog))
const dropped: Answer = () => Promise.reject(new TypeError('offline'))
const answers = (status: number): Answer => () => Promise.resolve(jsonResponse(status, {}))

function renderEditable(queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  const server = { catalog: reads(CATALOG) }
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    void init
    return url === '/catalog' ? server.catalog() : Promise.resolve(defaultResponse(url))
  })
  const { router } = renderCatalogo(fetchMock, queryClient)
  const catalogReads = () => fetchMock.mock.calls.filter(([url]) => url === '/catalog').length
  return { server, fetchMock, queryClient, catalogReads, router }
}

async function edit(text: string): Promise<void> {
  await waitFor(() => expect(preview()).toBeEnabled())
  await userEvent.click(preview())
  fireEvent.change(field(), { target: { value: text } })
}

async function reread(queryClient: QueryClient): Promise<void> {
  await act(async () => {
    await queryClient.refetchQueries({ queryKey: ['catalog'] })
    // TanStack tells its observers on the next macrotask.
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

const leaveByTheLink = () => userEvent.click(screen.getByRole('link', { name: 'Edit header and footer' }))
const question = () => screen.queryByRole('alertdialog', { name: 'Discard the message?' })
const LANDED = 'Aterrizaste en el mensaje del catálogo'
const EDITED = 'Hola Ana\n**2x1** hoy'

test('an edit goes out exactly, by Copy and by Share, and stays; editing writes nothing', async () => {
  const stored = vi.spyOn(Storage.prototype, 'setItem')
  const spies = (['log', 'warn', 'error', 'info', 'debug'] as const).map((method) => vi.spyOn(globalThis.console, method))
  const { fetchMock, router } = renderEditable()
  await edit(EDITED)

  await userEvent.click(shareButton())
  await userEvent.click(copy())

  expect(share.shareText).toHaveBeenCalledWith(EDITED)
  expect(clipboard.copyText).toHaveBeenCalledWith(EDITED)
  expect(field()).toHaveValue(EDITED)
  expect(fetchMock.mock.calls.filter(([, init]) => (init?.method ?? 'GET') !== 'GET')).toEqual([])
  expect(fetchMock.mock.calls.some(([url, init]) => `${url}${String(init?.body ?? '')}`.includes('2x1'))).toBe(false)
  expect(stored).not.toHaveBeenCalled()
  // The memory router never writes `window.history`: a direct write shows there, a navigation's state in the router.
  expect(window.history.state).toBeNull()
  expect(router.state.location.state).toBeNull()
  for (const spy of spies) expect(spy).not.toHaveBeenCalled()
  vi.restoreAllMocks()
})

test('the line under Publish and Back follow the edit, and typing the original back ends it with the field still focused', async () => {
  renderEditable()
  await waitFor(() => expect(preview()).toBeEnabled())
  expect(publishLine()).not.toBeInTheDocument()
  expect(backToTheOriginal()).not.toBeInTheDocument()

  await edit(EDITED)
  expect(publishLine()).toBeInTheDocument()
  expect(backToTheOriginal()).toBeInTheDocument()

  fireEvent.change(field(), { target: { value: CATALOG_PLAIN } })
  expect(publishLine()).not.toBeInTheDocument()
  expect(backToTheOriginal()).not.toBeInTheDocument()
  expect(field()).toHaveFocus()
  await leaveByTheLink()
  expect(await screen.findByText(LANDED)).toBeInTheDocument()
})

test.each(['', '   ', ' \n\n '])('the blank message %j is an edit that neither Copy nor Share sends', async (blank) => {
  renderEditable()
  await edit(blank)

  expect(copy()).toBeDisabled()
  expect(shareButton()).toBeDisabled()
  expect(backToTheOriginal()).toBeInTheDocument()
})

test('a mount read that fails replaces the screen, even with a cached text', async () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  queryClient.setQueryData(['catalog'], CATALOG)
  renderCatalogo(
    vi.fn((url: string) => (url === '/catalog' ? dropped() : Promise.resolve(defaultResponse(url)))),
    queryClient,
  )

  await waitFor(() => expect(screen.queryByRole('heading', { name: 'Catalog' })).not.toBeInTheDocument())
  expect(screen.queryByRole('button', { name: PREVIEW })).not.toBeInTheDocument()
})

test('a mount read paused offline shows the cached text with the preview, Copy and Share disabled', async () => {
  const queryClient = new QueryClient()
  queryClient.setQueryData(['catalog'], CATALOG)
  onlineManager.setOnline(false)
  renderEditable(queryClient)

  expect(await screen.findByText('24K Gold', { selector: 'strong' })).toBeInTheDocument()
  expect(preview()).toBeDisabled()
  expect(copy()).toBeDisabled()
  expect(shareButton()).toBeDisabled()
})

test('a read paused offline after a successful one disables nothing', async () => {
  const { queryClient } = renderEditable()
  await waitFor(() => expect(copy()).toBeEnabled())

  onlineManager.setOnline(false)
  await reread(queryClient)

  expect(copy()).toBeEnabled()
  expect(preview()).toBeEnabled()
})

test.each([
  ['the network drops', dropped],
  ['the server answers 500', answers(500)],
])('Back returns the text, focuses the preview and reads again; when %s the last text stays', async (_name, failure) => {
  const { server, catalogReads } = renderEditable()
  await edit(EDITED)
  server.catalog = failure

  await userEvent.click(backToTheOriginal() as HTMLElement)

  expect(preview()).toHaveFocus()
  expect(catalogReads()).toBe(2)
  await waitFor(() => expect(copy()).toBeEnabled())
  expect(within(preview()).getByText('24K Gold')).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(publishLine()).not.toBeInTheDocument()
})

test('text typed while Back reads again is kept, and can be sent at once', async () => {
  const { server, queryClient } = renderEditable()
  await edit(EDITED)
  const read = deferred<Response>()
  server.catalog = () => read.promise

  await userEvent.click(backToTheOriginal() as HTMLElement)
  expect(copy()).toBeDisabled()
  await edit('otra cosa')
  expect(copy()).toBeEnabled()
  await act(async () => {
    read.resolve(jsonResponse(200, { ...CATALOG, text: 'texto nuevo' }))
    await vi.waitFor(() => expect(queryClient.getQueryData(['catalog'])).toMatchObject({ text: 'texto nuevo' }))
    // TanStack tells its observers on the next macrotask.
    await new Promise((resolve) => setTimeout(resolve, 0))
  })

  expect(field()).toHaveValue('otra cosa')
})

test.each([
  ['the network drops', dropped],
  ['the server answers 500', answers(500)],
])('an edit survives a later read where %s: no error screen, and leaving still asks', async (_name, failure) => {
  const { server, queryClient } = renderEditable()
  await edit(EDITED)
  server.catalog = failure

  await reread(queryClient)

  expect(field()).toHaveValue(EDITED)
  await leaveByTheLink()
  expect(question()).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Yes, discard it' }))
  expect(await screen.findByText(LANDED)).toBeInTheDocument()
})

test('with the cache cleared and the next read answering 401, the edit and the question stay', async () => {
  const { server, queryClient, catalogReads } = renderEditable()
  await edit(EDITED)
  await leaveByTheLink()
  server.catalog = answers(401)
  act(() => queryClient.clear())
  // The session boundary redraws the held screen; here a typed character does.
  fireEvent.change(field(), { target: { value: `${EDITED}!` } })
  await waitFor(() => expect(catalogReads()).toBeGreaterThan(1))

  expect(question()).toBeInTheDocument()
  expect(field()).toHaveValue(`${EDITED}!`)
  expect(copy()).toBeEnabled()
  expect(backToTheOriginal()).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Yes, discard it' }))
  expect(await screen.findByText(LANDED)).toBeInTheDocument()
})

test('a read equal to the edit ends it, and a different read after that shows as the preview', async () => {
  const { server, queryClient } = renderEditable()
  await edit('uno\ndos')
  act(() => field().blur())

  server.catalog = reads({ ...CATALOG, text: 'uno\r\ndos' })
  await reread(queryClient)
  expect(backToTheOriginal()).not.toBeInTheDocument()
  server.catalog = reads({ ...CATALOG, text: 'tres' })
  await reread(queryClient)

  expect(preview()).toHaveTextContent('tres')
  expect(backToTheOriginal()).not.toBeInTheDocument()
  await leaveByTheLink()
  expect(await screen.findByText(LANDED)).toBeInTheDocument()
})

test('an untouched open field closes when nothing qualifies, and a later text comes back closed', async () => {
  const { server, queryClient } = renderEditable()
  await waitFor(() => expect(preview()).toBeEnabled())
  await userEvent.click(preview())

  server.catalog = reads({ ...CATALOG, text: null })
  await reread(queryClient)
  expect(screen.getByText(EMPTY_STATE_TITLE)).toBeInTheDocument()
  server.catalog = reads(CATALOG)
  await reread(queryClient)

  expect(preview()).toBeInTheDocument()
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
})

test('nothing to offer keeps an edit and its buttons; Back from there shows the empty state', async () => {
  const { server, queryClient } = renderEditable()
  await edit(EDITED)
  server.catalog = reads({ ...CATALOG, text: null })

  await reread(queryClient)
  expect(field()).toHaveValue(EDITED)
  expect(copy()).toBeEnabled()
  expect(screen.queryByText(EMPTY_STATE_TITLE)).not.toBeInTheDocument()
  await userEvent.click(backToTheOriginal() as HTMLElement)

  expect(screen.getByText(EMPTY_STATE_TITLE)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Copy' })).not.toBeInTheDocument()
})

test('"No, keep editing" stays with the edit intact', async () => {
  renderEditable()
  await edit(EDITED)

  await leaveByTheLink()
  await userEvent.click(screen.getByRole('button', { name: 'No, keep editing' }))

  expect(question()).not.toBeInTheDocument()
  expect(field()).toHaveValue(EDITED)
  expect(screen.queryByText(LANDED)).not.toBeInTheDocument()
})
