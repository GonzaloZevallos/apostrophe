/**
 * "Publish catalog" on Products at the fetch seam: `PublishCatalog` rendered with
 * `usePublishFromProducts` under a router and a query client, the API faked at `fetch`.
 * Every case reads the screen by role, accessible name or visible text.
 */

import { QueryClient, QueryClientProvider, onlineManager, useQueryClient } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter, RouterProvider, createMemoryRouter, useLocation } from 'react-router'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { firstRunQuery } from '../../api/firstRun'
import { keys } from '../../api/keys'
import { readPinnedCatalog } from '../../api/pinnedCatalog'
import type { FirstRunAnswer } from '../../api/firstRun'
import type { PinnedCatalog } from '../../api/pinnedCatalog'
import AvisoExito from '../../components/AvisoExito'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { SETTINGS_INTEGRATIONS, STOCK as STOCK_ENTRIES, VARIETIES } from '../../routes'
import { router as appRouter } from '../../router'
import { renderWithViewport } from '../../test-viewport'
import PublishCatalog from './PublishCatalog'
import { withSegment } from './productsSegment'
import { FIRST_RUN_WAIT_MS, READINESS_WAIT_MS, usePublishFromProducts } from './usePublishFromProducts'
import { aProduct } from '../../test/products'

type Reply = Response | Promise<Response> | Error

const READINESS_PATH = '/pinned-catalog'
const FIRST_RUN_PATH = '/first-run'
const PUBLISH_PATH = '/pinned-catalog/publish'

/** Values a screen must never print: a token, a chat id, a bot name. */
const SECRETS = ['bot-token-4411', '5550001', '-1009990001', 'catalog_helper_bot']

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function readiness(over: Partial<PinnedCatalog> = {}): PinnedCatalog {
  return {
    token_saved_on: '2026-09-01',
    own_chat: '5550001',
    channel_chat: '-1009990001',
    can_publish: true,
    publish_blocked_by: null,
    status: null,
    ...over,
  }
}

const NOT_TESTED = readiness({ can_publish: false, publish_blocked_by: 'not_tested' })
const NO_CHANNEL = readiness({ can_publish: false, publish_blocked_by: 'channel_missing' })

function firstRun(over: Partial<FirstRunAnswer> = {}): FirstRunAnswer {
  return { kind: 'none', checklist: [], import_notice: false, nothing_qualifies: false, ...over }
}

const NOTHING_QUALIFIES = firstRun({ kind: 'checklist', nothing_qualifies: true })

function deferred(): { reply: Promise<Response>; resolve: (r: Response) => void } {
  let resolve: (r: Response) => void = () => undefined
  const reply = new Promise<Response>((r) => {
    resolve = r
  })
  return { reply, resolve }
}

interface Server {
  readiness: () => Reply
  firstRun: () => Reply
  publish: () => Reply
  count: (method: string, path: string) => number
}

function startServer(): Server {
  const calls: string[] = []
  const server: Server = {
    readiness: () => json(200, readiness()),
    firstRun: () => json(200, firstRun()),
    publish: () => json(200, readiness()),
    count: (method, path) => calls.filter((c) => c === `${method} ${path}`).length,
  }
  vi.stubGlobal(
    'fetch',
    vi.fn((path: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      calls.push(`${method} ${path}`)
      const handler =
        path === FIRST_RUN_PATH
          ? server.firstRun
          : path === PUBLISH_PATH
            ? server.publish
            : path === READINESS_PATH
              ? server.readiness
              : () => json(404, {})
      const reply = handler()
      return reply instanceof Error ? Promise.reject(reply) : Promise.resolve(reply)
    }),
  )
  return server
}

function Harness() {
  const queryClient = useQueryClient()
  const { tap, pending, line, toast } = usePublishFromProducts(() => queryClient.fetchQuery(firstRunQuery))
  return (
    <>
      {toast !== null && <AvisoExito texto={toast} />}
      <PublishCatalog pending={pending} line={line} onTap={() => void tap()} />
    </>
  )
}

function Where() {
  const { pathname } = useLocation()
  return <div role="region" aria-label="Location">{pathname}</div>
}

function Screen() {
  const [shown, setShown] = useState(true)
  return (
    <>
      <Where />
      <button type="button" onClick={() => setShown(false)}>
        Leave Products
      </button>
      {shown && <Harness />}
    </>
  )
}

function renderProducts() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/products']}>
        <Screen />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const button = () => screen.getByRole('button', { name: /^Publish/ })
const location = () => screen.getByRole('region', { name: 'Location' }).textContent

/** The button after a tap has ended: idle label, not busy, not disabled. */
function expectFreeButton() {
  const free = screen.getByRole('button', { name: 'Publish catalog' })
  expect(free.getAttribute('aria-busy')).toBe('false')
  expect(free.hasAttribute('disabled')).toBe(false)
}

/** Lets the mount read of the readiness settle before a test changes what the next one answers. */
async function readinessSettled(server: Server) {
  await waitFor(() => expect(server.count('GET', READINESS_PATH)).toBe(1))
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

function tapOnce() {
  fireEvent.click(button())
}

function expectNoSecrets() {
  for (const secret of SECRETS) expect(document.body.textContent).not.toContain(secret)
}

const realSetTimeout = globalThis.setTimeout

/** Lets pending promises settle on the real clock, so a faked clock does not move. */
async function flush() {
  await act(async () => {
    await new Promise((resolve) => realSetTimeout(resolve, 20))
  })
}

const networkFailure = () => new TypeError('Failed to fetch')

afterEach(() => {
  cleanup()
  onlineManager.setOnline(true)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Publish catalog on Products', () => {
  test('a tap re-reads the readiness while the mount read is cached, so the phone walk can hold that re-read', async () => {
    const server = startServer()
    renderProducts()
    await readinessSettled(server)

    tapOnce()

    expect(await screen.findByText('Catalog published')).toBeTruthy()
    expect(server.count('GET', READINESS_PATH)).toBeGreaterThanOrEqual(2)
  })

  test('a tap that publishes sends one POST, shows the toast and no line', async () => {
    const server = startServer()
    renderProducts()
    await readinessSettled(server)

    tapOnce()

    expect(await screen.findByText('Catalog published')).toBeTruthy()
    expect(server.count('POST', PUBLISH_PATH)).toBe(1)
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getAllByRole('status').map((s) => s.textContent)).toEqual(['Catalog published'])
    expect(location()).toBe('/products')
    expectNoSecrets()
  })

  test('the toast leaves 3000 ms after the first success even when a second lands inside', async () => {
    const server = startServer()
    renderProducts()
    await readinessSettled(server)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

    tapOnce()
    await flush()
    expect(screen.getByText('Catalog published')).toBeTruthy()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })
    tapOnce()
    await flush()
    expect(server.count('POST', PUBLISH_PATH)).toBe(2)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(999)
    })
    expect(screen.getByText('Catalog published')).toBeTruthy()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })
    expect(screen.queryByText('Catalog published')).toBeNull()
  })

  test('a refused Publish shows the reason as the one line', async () => {
    const server = startServer()
    server.publish = () => json(409, { code: 'pinned_catalog.bot_cannot_post' })
    renderProducts()
    await readinessSettled(server)

    tapOnce()

    expect((await screen.findByRole('alert')).textContent).toBe('The bot cannot post in the channel')
    expect(screen.queryByText('Catalog published')).toBeNull()
    expectNoSecrets()
  })

  test("a NetworkError on the POST shows the offline line", async () => {
    const server = startServer()
    server.publish = () => new TypeError('Failed to fetch')
    renderProducts()
    await readinessSettled(server)

    tapOnce()

    expect(await screen.findByText("You're offline")).toBeTruthy()
    expect(server.count('POST', PUBLISH_PATH)).toBe(1)
    expect(button().textContent).toBe('Publish catalog')
  })

  test.each([
    ['not_tested', NOT_TESTED, 'No bot is set up for the catalog: add it in Integrations.'],
    ['channel_missing', NO_CHANNEL, 'The catalog channel is not set up: add it in Integrations.'],
  ])('%s shows its line with no tap, and a tap goes to Integrations with no POST', async (_name, answer, text) => {
    const server = startServer()
    server.readiness = () => json(200, answer)
    renderProducts()

    expect((await screen.findByRole('status')).textContent).toBe(text)
    expect(button().hasAttribute('disabled')).toBe(false)
    expectNoSecrets()

    tapOnce()

    await waitFor(() => expect(location()).toBe(SETTINGS_INTEGRATIONS))
    expect(server.count('POST', PUBLISH_PATH)).toBe(0)
  })

  test('nothing_qualifies on the checklist shows the nothing-to-offer line and sends no POST', async () => {
    const server = startServer()
    server.firstRun = () => json(200, NOTHING_QUALIFIES)
    renderProducts()
    await readinessSettled(server)

    tapOnce()

    expect((await screen.findByRole('status')).textContent).toBe('Add a product with a price and its stock')
    expect(server.count('POST', PUBLISH_PATH)).toBe(0)
    expect(location()).toBe('/products')
    expect(button().textContent).toBe('Publish catalog')
  })

  test('a /first-run that fails does not stop the tap', async () => {
    const server = startServer()
    server.firstRun = () => json(500, {})
    renderProducts()
    await readinessSettled(server)

    tapOnce()

    expect(await screen.findByText('Catalog published')).toBeTruthy()
    expect(server.count('POST', PUBLISH_PATH)).toBe(1)
  })

  test('a /first-run held past FIRST_RUN_WAIT_MS does not stop the tap', async () => {
    const server = startServer()
    const held = deferred()
    server.firstRun = () => held.reply
    renderProducts()
    await readinessSettled(server)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

    tapOnce()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(FIRST_RUN_WAIT_MS - 1)
    })
    expect(server.count('POST', PUBLISH_PATH)).toBe(0)
    expect(button().getAttribute('aria-busy')).toBe('true')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(server.count('POST', PUBLISH_PATH)).toBe(1)
    held.resolve(json(200, NOTHING_QUALIFIES))
  })

  test('a /first-run answer that is not the checklist does not stop the tap', async () => {
    const server = startServer()
    server.firstRun = () => json(200, firstRun({ kind: 'onboarding', nothing_qualifies: true }))
    renderProducts()
    await readinessSettled(server)

    tapOnce()

    expect(await screen.findByText('Catalog published')).toBeTruthy()
    expect(server.count('POST', PUBLISH_PATH)).toBe(1)
  })

  test('a tap before the readiness answers reads Publishing… with aria-busy, until the POST settles', async () => {
    const server = startServer()
    renderProducts()
    await readinessSettled(server)
    const readinessHeld = deferred()
    const publishHeld = deferred()
    server.readiness = () => readinessHeld.reply
    server.publish = () => publishHeld.reply

    tapOnce()

    const busy = await screen.findByRole('button', { name: 'Publishing…' })
    expect(busy.getAttribute('aria-busy')).toBe('true')
    expect(busy.hasAttribute('disabled')).toBe(false)
    expect(server.count('POST', PUBLISH_PATH)).toBe(0)

    await act(async () => {
      readinessHeld.resolve(json(200, readiness()))
    })
    await waitFor(() => expect(server.count('POST', PUBLISH_PATH)).toBe(1))
    expect(screen.getByRole('button', { name: 'Publishing…' }).getAttribute('aria-busy')).toBe('true')

    await act(async () => {
      publishHeld.resolve(json(200, readiness()))
    })
    const idle = await screen.findByRole('button', { name: 'Publish catalog' })
    expect(idle.getAttribute('aria-busy')).toBe('false')
    expect(screen.getByText('Catalog published')).toBeTruthy()
  })

  test('a failed readiness read after a tap shows the connection line, sends no POST and goes nowhere', async () => {
    const server = startServer()
    renderProducts()
    await readinessSettled(server)
    server.readiness = () => new TypeError('Failed to fetch')

    tapOnce()

    expect(await screen.findByText("You're offline")).toBeTruthy()
    expect(button().textContent).toBe('Publish catalog')
    expect(server.count('POST', PUBLISH_PATH)).toBe(0)
    expect(location()).toBe('/products')
  })

  test('a readiness read that fails for another reason shows the generic refusal', async () => {
    const server = startServer()
    renderProducts()
    await readinessSettled(server)
    server.readiness = () => json(500, {})

    tapOnce()

    expect((await screen.findByRole('alert')).textContent).toBe('Check the details and try again.')
    expect(server.count('POST', PUBLISH_PATH)).toBe(0)
    expect(location()).toBe('/products')
  })

  test('a failed read with no tap shows no line', async () => {
    const server = startServer()
    server.readiness = () => new TypeError('Failed to fetch')
    renderProducts()
    await readinessSettled(server)

    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.queryByText("You're offline")).toBeNull()
    expect(button().textContent).toBe('Publish catalog')
  })

  test('two taps in one act send one POST', async () => {
    const server = startServer()
    renderProducts()
    await readinessSettled(server)
    const publishHeld = deferred()
    server.publish = () => publishHeld.reply

    await act(async () => {
      fireEvent.click(button())
      fireEvent.click(button())
    })
    await waitFor(() => expect(server.count('POST', PUBLISH_PATH)).toBe(1))
    fireEvent.click(screen.getByRole('button', { name: 'Publishing…' }))
    await act(async () => {
      publishHeld.resolve(json(200, readiness()))
    })

    await screen.findByText('Catalog published')
    expect(server.count('POST', PUBLISH_PATH)).toBe(1)
  })

  test('a refused line, then nothing to offer, then a success leave no stale line', async () => {
    const server = startServer()
    server.publish = () => json(409, { code: 'pinned_catalog.bot_cannot_post' })
    renderProducts()
    await readinessSettled(server)

    tapOnce()
    await screen.findByRole('alert')

    server.firstRun = () => json(200, NOTHING_QUALIFIES)
    tapOnce()
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect((await screen.findByRole('status')).textContent).toBe('Add a product with a price and its stock')

    server.firstRun = () => json(200, firstRun())
    server.publish = () => json(200, readiness())
    tapOnce()
    await screen.findByText('Catalog published')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getAllByRole('status').map((s) => s.textContent)).toEqual(['Catalog published'])
    expect(server.count('POST', PUBLISH_PATH)).toBe(2)
  })

  test('leaving Products while the readiness is held: can_publish false goes nowhere', async () => {
    const server = startServer()
    renderProducts()
    await readinessSettled(server)
    const held = deferred()
    server.readiness = () => held.reply

    tapOnce()
    await screen.findByRole('button', { name: 'Publishing…' })
    fireEvent.click(screen.getByRole('button', { name: 'Leave Products' }))
    await act(async () => {
      held.resolve(json(200, NOT_TESTED))
    })

    expect(location()).toBe('/products')
    expect(server.count('POST', PUBLISH_PATH)).toBe(0)
  })

  test('leaving Products while the readiness is held: can_publish true sends no POST', async () => {
    const server = startServer()
    renderProducts()
    await readinessSettled(server)
    const held = deferred()
    server.readiness = () => held.reply

    tapOnce()
    await screen.findByRole('button', { name: 'Publishing…' })
    fireEvent.click(screen.getByRole('button', { name: 'Leave Products' }))
    await act(async () => {
      held.resolve(json(200, readiness()))
    })
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    expect(server.count('POST', PUBLISH_PATH)).toBe(0)
    expect(location()).toBe('/products')
  })

  test('the button is never disabled and no state prints a token, chat id or bot name', async () => {
    const server = startServer()
    server.readiness = () => json(200, NOT_TESTED)
    renderProducts()
    await screen.findByRole('status')
    expect(button().hasAttribute('disabled')).toBe(false)

    const held = deferred()
    server.readiness = () => held.reply
    tapOnce()
    expect(screen.getByRole('button', { name: 'Publishing…' }).hasAttribute('disabled')).toBe(false)
    expectNoSecrets()
    await act(async () => {
      held.resolve(json(200, NOT_TESTED))
    })
    await waitFor(() => expect(location()).toBe(SETTINGS_INTEGRATIONS))
    expectNoSecrets()
    expect(screen.getByRole('button', { name: 'Publish catalog' }).hasAttribute('disabled')).toBe(false)
  })
})

describe('An offline tap on Publish catalog never publishes later', () => {
  test('offline from the start: the read is attempted, the tap ends at once and reconnecting never publishes', async () => {
    const server = startServer()
    server.readiness = networkFailure
    server.firstRun = networkFailure
    onlineManager.setOnline(false)
    renderProducts()
    await flush()
    expect(server.count('GET', READINESS_PATH)).toBeGreaterThanOrEqual(1)

    tapOnce()
    await flush()

    expect(screen.getAllByText("You're offline")).toHaveLength(1)
    expect(server.count('POST', PUBLISH_PATH)).toBe(0)
    expect(location()).toBe('/products')
    expectFreeButton()

    server.readiness = () => json(200, readiness())
    server.firstRun = () => json(200, firstRun())
    const readsWhileOffline = server.count('GET', READINESS_PATH)
    act(() => onlineManager.setOnline(true))
    await waitFor(() => expect(server.count('GET', READINESS_PATH)).toBeGreaterThan(readsWhileOffline))
    await flush()
    expect(server.count('POST', PUBLISH_PATH)).toBe(0)

    tapOnce()

    expect(await screen.findByText('Catalog published')).toBeTruthy()
    expect(server.count('POST', PUBLISH_PATH)).toBe(1)
  })

  test('a tap does not join a mount read that started before it, and that read never publishes', async () => {
    const server = startServer()
    const held = deferred()
    server.readiness = () => held.reply
    renderProducts()
    await readinessSettled(server)
    server.readiness = networkFailure
    server.firstRun = networkFailure
    onlineManager.setOnline(false)

    tapOnce()
    await flush()

    expect(screen.getAllByText("You're offline")).toHaveLength(1)
    expectFreeButton()

    await act(async () => {
      held.resolve(json(200, readiness()))
    })
    await flush()
    expect(server.count('POST', PUBLISH_PATH)).toBe(0)
    expect(location()).toBe('/products')
  })

  test('the last read said not ready: an offline tap keeps that line, with no Offline notice', async () => {
    const server = startServer()
    server.readiness = () => json(200, NOT_TESTED)
    renderProducts()
    await screen.findByRole('status')
    server.readiness = networkFailure
    server.firstRun = networkFailure
    onlineManager.setOnline(false)

    tapOnce()
    await flush()

    expect(screen.getByRole('status').textContent).toBe('No bot is set up for the catalog: add it in Integrations.')
    expect(screen.queryByText("You're offline")).toBeNull()
    expect(server.count('POST', PUBLISH_PATH)).toBe(0)
    expect(location()).toBe('/products')
    expectFreeButton()
  })
})

/** Products (`Variedades`) over the app's route table: what the content area does while the readiness read is out. */
describe('Products waits for the publish readiness read, at most READINESS_WAIT_MS', () => {
  const ME = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-02', money: { symbol: '$', decimals: 0 } }
  const PRODUCTS = [aProduct({ id: 4, name: 'Sir Jack', archived: false, current_price: null })]
  const STOCK = {
    total: 0,
    products: [{ product_id: 4, unit: 'gram', quantity: 0, status: 'no_entries', sold_out_since: null, threshold: null, days_left: null }],
    entries: [],
  }
  const CATALOG = { text: '', header: '', footer: '', products: [] }

  /** `findByRole` waits on a timer that a faked clock never fires: poll on the real clock instead. */
  async function drawn(role: 'button' | 'status') {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const found = role === 'button' ? screen.queryByRole('button', { name: 'Publish catalog' }) : screen.queryByRole('status')
      if (found !== null) return found
      await flush()
    }
    throw new Error(`no ${role} was drawn: ${document.body.textContent}`)
  }

  async function advance(ms: number) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms)
    })
  }

  interface Opened {
    server: Server
    queryClient: QueryClient
    router: ReturnType<typeof createMemoryRouter>
  }

  function open({
    computer = false,
    segment = null,
    from = null,
    seed,
  }: { computer?: boolean; from?: string | null; segment?: 'stock' | null; seed?: (queryClient: QueryClient, server: Server) => Promise<void> } = {}): Opened {
    const server = startServer()
    const base = fetch
    vi.stubGlobal('fetch', (path: string, init?: RequestInit) => {
      if (path === '/auth/me') return Promise.resolve(json(200, ME))
      if (path === '/api/products') return Promise.resolve(json(200, PRODUCTS))
      if (path === '/stock') return Promise.resolve(json(200, STOCK))
      if (path === '/catalog') return Promise.resolve(json(200, CATALOG))
      return base(path, init)
    })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const entry = segment === null ? VARIETIES : { pathname: VARIETIES, state: withSegment(undefined, segment) }
    const router = createMemoryRouter(appRouter.routes, { initialEntries: [from ?? entry] })
    const mount = () =>
      renderWithViewport(computer ? 'computer' : 'phone', () =>
        render(
          <QueryClientProvider client={queryClient}>
            <SheetRouterProvider router={router}>
              <RouterProvider router={router} />
            </SheetRouterProvider>
          </QueryClientProvider>,
        ),
      )
    if (seed === undefined) mount()
    else void seed(queryClient, server).then(mount)
    return { server, queryClient, router }
  }

  const content = () => {
    const anchor = screen.queryByRole('button', { name: 'Publish catalog' }) ?? screen.getByRole('link', { name: /All entries/ })
    const area = anchor.closest('main')
    if (area === null) throw new Error('the Products content area is missing')
    return area
  }
  const busy = () => content().getAttribute('aria-busy') === 'true'
  const rows = () => screen.queryByText('Sir Jack')

  test('held readiness: the Catalog area stays busy, then the line and the rows appear together', async () => {
    const held = deferred()
    const { server } = open()
    server.readiness = () => held.reply
    await screen.findByRole('button', { name: 'Publish catalog' })
    await flush()

    expect(busy()).toBe(true)
    expect(rows()).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()

    await act(async () => {
      held.resolve(json(200, NOT_TESTED))
    })

    const line = await screen.findByRole('status')
    expect(line.textContent).toBe('No bot is set up for the catalog: add it in Integrations.')
    expect(rows()).toBeTruthy()
    expect(busy()).toBe(false)
  })

  test('a rejected readiness read releases the rows at once, with no line', async () => {
    const { server } = open()
    server.readiness = () => new TypeError('Failed to fetch')

    expect(await screen.findByText('Sir Jack')).toBeTruthy()
    expect(busy()).toBe(false)
    expect(screen.queryByRole('status')).toBeNull()
  })

  test('a read that never resolves releases the rows at READINESS_WAIT_MS with no line; a later not-ready answer shows the line', async () => {
    const held = deferred()
    const { server, router } = open({ from: STOCK_ENTRIES })
    server.readiness = () => held.reply
    await screen.findAllByRole('heading')
    // The app boots on the real clock; the visit to Products, and so its wait, starts on a faked one.
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    await act(async () => {
      await router.navigate(VARIETIES)
    })
    await drawn('button')
    await flush()

    expect(busy()).toBe(true)
    expect(rows()).toBeNull()

    await advance(READINESS_WAIT_MS)
    expect(busy()).toBe(false)
    expect(rows()).toBeTruthy()
    expect(screen.queryByRole('status')).toBeNull()

    await act(async () => {
      held.resolve(json(200, NO_CHANNEL))
    })
    await flush()
    await act(async () => {
      await vi.runOnlyPendingTimersAsync() // react-query notifies observers on a faked timer
    })
    expect((await drawn('status')).textContent).toBe('The catalog channel is not set up: add it in Integrations.')
    expect(busy()).toBe(false)
  })

  test('Stock with the readiness held is not busy once products and stock answer', async () => {
    const held = deferred()
    const { server } = open({ segment: 'stock' })
    server.readiness = () => held.reply

    expect(await screen.findByText('Sir Jack')).toBeTruthy()
    expect(busy()).toBe(false)
    expect(screen.queryByRole('button', { name: 'Publish catalog' })).toBeNull()
  })

  test.each([
    ['a success', async (queryClient: QueryClient) => queryClient.setQueryData(keys.pinnedCatalogReadiness(), readiness())],
    [
      'an error',
      async (queryClient: QueryClient) => {
        await queryClient
          .fetchQuery({ queryKey: keys.pinnedCatalogReadiness(), queryFn: readPinnedCatalog })
          .catch(() => undefined)
      },
    ],
  ])('a readiness cache already holding %s is never busy on arrival', async (_name, prepare) => {
    const held = deferred()
    open({
      seed: async (queryClient, server) => {
        server.readiness = () => new TypeError('Failed to fetch')
        await prepare(queryClient)
        server.readiness = () => held.reply
      },
    })

    expect(await screen.findByText('Sir Jack')).toBeTruthy()
    expect(busy()).toBe(false)
  })

  test('a success, then a tap whose readiness refetch fails, leaves the area released', async () => {
    const { server } = open()
    expect(await screen.findByText('Sir Jack')).toBeTruthy()
    server.readiness = () => json(500, {})

    fireEvent.click(button())

    expect((await screen.findByRole('alert')).textContent).toBe('Check the details and try again.')
    expect(busy()).toBe(false)
    expect(rows()).toBeTruthy()
  })

  test('on the computer layout, held means busy with the button visible; released shows the rows', async () => {
    const held = deferred()
    const { server } = open({ computer: true })
    server.readiness = () => held.reply
    await screen.findByRole('button', { name: 'Publish catalog' })
    await flush()

    expect(busy()).toBe(true)
    expect(rows()).toBeNull()
    expect(screen.queryByText('1 no entries')).toBeNull()

    await act(async () => {
      held.resolve(json(200, readiness()))
    })

    expect(busy()).toBe(false)
    expect(rows()).toBeTruthy()
    expect(screen.getByText('1 no entries')).toBeTruthy()
  })

  test('a segment switch right after a success keeps the Catalog published toast', async () => {
    const { server, router } = open()
    await screen.findByText('Sir Jack')

    fireEvent.click(button())
    expect(await screen.findByText('Catalog published')).toBeTruthy()
    expect(server.count('POST', PUBLISH_PATH)).toBe(1)

    fireEvent.click(screen.getByRole('button', { name: 'Stock' }))

    await waitFor(() => expect(screen.getByRole('button', { name: 'Stock' }).getAttribute('aria-pressed')).toBe('true'))
    expect(router.state.location.pathname).toBe(VARIETIES)
    expect(screen.getByText('Catalog published')).toBeTruthy()
  })

  test('not ready: the tap opens Settings, Integrations', async () => {
    const { server, router } = open()
    server.readiness = () => json(200, NOT_TESTED)
    await screen.findByRole('status')

    fireEvent.click(button())

    await waitFor(() => expect(router.state.location.pathname).toBe(SETTINGS_INTEGRATIONS))
    expect(server.count('POST', PUBLISH_PATH)).toBe(0)
  })

  test('nothing qualifies: the line says so and no POST is made', async () => {
    const { server } = open()
    server.readiness = () => json(200, readiness({ can_publish: true }))
    server.firstRun = () => json(200, NOTHING_QUALIFIES)
    await screen.findByText('Sir Jack')

    fireEvent.click(button())

    expect((await screen.findByRole('status')).textContent).toBe('Add a product with a price and its stock')
    expect(server.count('POST', PUBLISH_PATH)).toBe(0)
  })

  test('offline after the rows are drawn: the tap ends, the rows stay and only a new tap publishes', async () => {
    const { server } = open()
    await screen.findByText('Sir Jack')
    server.readiness = networkFailure
    server.firstRun = networkFailure
    onlineManager.setOnline(false)

    fireEvent.click(button())
    await flush()
    expect(screen.getAllByText("You're offline")).toHaveLength(1)
    expectFreeButton()
    expect(server.count('POST', PUBLISH_PATH)).toBe(0)
    expect(rows()).toBeTruthy()
    expect(busy()).toBe(false)

    server.readiness = () => json(200, readiness())
    server.firstRun = () => json(200, firstRun())
    const readsWhileOffline = server.count('GET', READINESS_PATH)
    act(() => onlineManager.setOnline(true))
    await waitFor(() => expect(server.count('GET', READINESS_PATH)).toBeGreaterThan(readsWhileOffline))
    await flush()
    expect(server.count('POST', PUBLISH_PATH)).toBe(0)
    expect(rows()).toBeTruthy()
    expect(busy()).toBe(false)

    fireEvent.click(button())

    expect(await screen.findByText('Catalog published')).toBeTruthy()
    expect(server.count('POST', PUBLISH_PATH)).toBe(1)
  })
})
