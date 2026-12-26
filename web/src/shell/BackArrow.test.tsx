/**
 * `BackArrow` and `useBackParent` at the shell seam: a real data router, `Shell`, and stand-in
 * screens that load a variety through `fetch` and then declare their back word the way a
 * record-labelled screen does. Nothing waits on a timer (ADR-0038): a fetch is held open by a
 * deferred promise, and `findBy*` waits for what it settles.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { createMemoryRouter, MemoryRouter, Outlet, RouterProvider, useParams, type InitialEntry, type RouteObject } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import type { Me } from '../api/me'
import { SHOWN_EN } from '../test/shownLanguage'
import {
  ANALYSIS,
  ARCHIVED_VARIETIES,
  SALE,
  SALES,
  SCREENS,
  SETTINGS,
  SETTINGS_PAYMENTS,
  SETTINGS_PAYMENT_METHODS,
  VARIETIES,
  VARIETY,
  VARIETY_ENTRIES,
  VARIETY_PRICES,
  pathTo,
  type RecordLabelledScreen,
} from '../routes'
import BackArrow from './BackArrow'
import Shell from './Shell'
import { BackParentContext, useBackParent } from './useBackParent'
import { MoneyFormatProvider } from '../format/MoneyFormatProvider'

const ME: Me = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-03', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }

interface Detail {
  id: number
  name: string
  archived: boolean
}

interface Deferred {
  promise: Promise<Response>
  settle: (response: Response) => void
}

function deferred(): Deferred {
  let settle: (response: Response) => void = () => undefined
  const promise = new Promise<Response>((resolve) => {
    settle = resolve
  })
  return { promise, settle }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** The API faked at `fetch`: `GET /api/products/{id}` answers what `answers[id]` holds. */
function fakeApi(answers: Record<number, Response | Deferred>) {
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    const id = Number(String(input).slice(pathTo(VARIETY, { id: '' }).length))
    const answer = answers[id]
    if (answer === undefined) return Promise.resolve(json({ detail: 'not found' }, 404))
    return 'promise' in answer ? answer.promise : Promise.resolve(answer.clone())
  })
  vi.stubGlobal('fetch', fetchMock)
}

/** Declares the back word once the record is known: the archived page goes to Archivadas, any
 * other says its name. */
function Declare({ screen: id, detail }: { screen: RecordLabelledScreen; detail: Detail }) {
  useBackParent(id, detail.archived ? { parent: 'varieties-archived' } : { title: detail.name })
  return <p>{`Cargada ${detail.name}`}</p>
}

/** A record screen: it asks the API for its variety and shows "Loading" while it waits, also
 * when the route's `:id` changes under it (a query under a new key is pending again). A 404
 * declares nothing. */
function RecordStub({ screen: id }: { screen: RecordLabelledScreen }) {
  const { id: param } = useParams<{ id: string }>()
  const [loaded, setLoaded] = useState<{ param: string | undefined; detail: Detail | null }>()
  useEffect(() => {
    let current = true
    void fetch(pathTo(VARIETY, { id: param ?? '' })).then(async (response) => {
      const detail = response.ok ? ((await response.json()) as Detail) : null
      if (current) setLoaded({ param, detail })
    })
    return () => {
      current = false
    }
  }, [param])
  const shown = loaded?.param === param ? loaded : undefined
  if (shown === undefined) return <p>Loading</p>
  return shown.detail === null ? <p>That is gone.</p> : <Declare screen={id} detail={shown.detail} />
}

/** The shell asks `GET /first-run` on a computer, on every screen but a form, so it needs a client;
 * the read fails here and the shell draws normally. */
function Client({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

function renderAt(entries: InitialEntry[]) {
  const leaf = (path: string, id: string): RouteObject => {
    const marked = id === 'variety' || id === 'variety-prices' || id === 'variety-entries'
    return {
      path,
      handle: { screen: id },
      element: marked ? <RecordStub screen={id} /> : <p>{id}</p>,
    }
  }
  const router = createMemoryRouter(
    [
      {
        element: <MoneyFormatProvider format={ME.money}><Outlet context={ME} /></MoneyFormatProvider>,
        children: [{ element: <Shell />, children: SCREENS.map((entry) => leaf(entry.path, entry.id)) }],
      },
    ],
    { initialEntries: entries },
  )
  const view = render(
    <Client>
      <RouterProvider router={router} />
    </Client>,
  )
  return { router, ...view }
}

const backs = (): string[] => screen.queryAllByRole('button', { name: /^‹ / }).map((back) => back.textContent ?? '')

afterEach(() => {
  vi.unstubAllGlobals()
})

test('a marked leaf shows no back, and no placeholder word, until its screen declares one', async () => {
  const pending = deferred()
  fakeApi({ 1: pending })
  renderAt([pathTo(VARIETY_PRICES, { id: 1 })])

  expect(await screen.findByText('Loading')).toBeInTheDocument()
  expect(backs()).toEqual([])
  expect(screen.queryByText('‹')).not.toBeInTheDocument()
  expect(screen.queryByText(/Product$/)).not.toBeInTheDocument()

  await act(async () => pending.settle(json({ id: 1, name: '24K Gold', archived: false })))
  expect(await screen.findAllByRole('button', { name: /^‹ / })).toHaveLength(1)
  expect(backs()).toEqual(['‹ 24K Gold'])
})

test('the accessible name is the visible text', async () => {
  fakeApi({ 1: json({ id: 1, name: '24K Gold', archived: false }) })
  renderAt([pathTo(VARIETY_ENTRIES, { id: 1 })])

  const back = await screen.findByRole('button', { name: '‹ 24K Gold' })
  expect(back).toHaveTextContent('‹ 24K Gold')
  expect(back).not.toHaveAttribute('aria-label')
  expect(screen.queryByRole('button', { name: 'Volver' })).not.toBeInTheDocument()
})

test("a record's own name that looks like a key is drawn verbatim, never resolved", async () => {
  fakeApi({ 1: json({ id: 1, name: 'common:save', archived: false }) })
  renderAt([pathTo(VARIETY_ENTRIES, { id: 1 })])

  expect(await screen.findByRole('button', { name: '‹ common:save' })).toHaveTextContent('‹ common:save')
  expect(screen.queryByText('‹ Save')).not.toBeInTheDocument()
})

test("from variety A's prices to variety B's entries, '‹ A' is gone while B loads and exactly '‹ B' shows after", async () => {
  const b = deferred()
  fakeApi({ 1: json({ id: 1, name: 'Alpha', archived: false }), 2: b })
  const { router } = renderAt([pathTo(VARIETY_PRICES, { id: 1 })])
  expect(await screen.findByRole('button', { name: '‹ Alpha' })).toBeInTheDocument()

  await act(async () => router.navigate(pathTo(VARIETY_ENTRIES, { id: 2 })))
  expect(await screen.findByText('Loading')).toBeInTheDocument()
  expect(backs()).toEqual([])

  await act(async () => b.settle(json({ id: 2, name: 'Beta', archived: false })))
  expect(await screen.findByRole('button', { name: '‹ Beta' })).toBeInTheDocument()
  expect(backs()).toEqual(['‹ Beta'])
})

test("from variety A to variety B on the same screen, '‹ A' is gone while B loads and exactly '‹ B' shows after", async () => {
  const b = deferred()
  fakeApi({ 1: json({ id: 1, name: 'Alpha', archived: false }), 2: b })
  const { router } = renderAt([pathTo(VARIETY, { id: 1 })])
  expect(await screen.findByRole('button', { name: '‹ Alpha' })).toBeInTheDocument()

  await act(async () => router.navigate(pathTo(VARIETY, { id: 2 })))
  expect(await screen.findByText('Loading')).toBeInTheDocument()
  expect(backs()).toEqual([])

  await act(async () => b.settle(json({ id: 2, name: 'Beta', archived: false })))
  expect(await screen.findByRole('button', { name: '‹ Beta' })).toBeInTheDocument()
  expect(backs()).toEqual(['‹ Beta'])
})

test("an archived variety shows only '‹ Archived', never a flash of '‹ Products'", async () => {
  const pending = deferred()
  fakeApi({ 5: pending })
  const seen: string[] = []
  const watch = new MutationObserver(() => {
    for (const back of screen.queryAllByRole('button', { name: /^‹ / })) seen.push(back.textContent ?? '')
  })
  watch.observe(document.body, { childList: true, subtree: true, characterData: true })
  renderAt([pathTo(VARIETY, { id: 5 })])
  expect(await screen.findByText('Loading')).toBeInTheDocument()

  await act(async () => pending.settle(json({ id: 5, name: 'Vieja', archived: true })))
  expect(await screen.findByRole('button', { name: '‹ Archived' })).toBeInTheDocument()
  watch.disconnect()

  expect(backs()).toEqual(['‹ Archived'])
  expect(seen.filter((word) => word !== '‹ Archived')).toEqual([])
})

/** Writes the slot for product 1 once and never clears it: a declaration left behind. */
function LeftBehind({ screen: id }: { screen: RecordLabelledScreen }) {
  const write = useContext(BackParentContext)?.write
  useLayoutEffect(() => write?.({ screen: id, param: '1', override: { title: 'Alpha' } }), [write, id])
  return <p>Left behind</p>
}

test("a declaration for another record or another screen is ignored, even if it was left in the slot", async () => {
  const router = createMemoryRouter(
    [
      {
        element: <MoneyFormatProvider format={ME.money}><Outlet context={ME} /></MoneyFormatProvider>,
        children: [
          {
            element: <Shell />,
            children: [
              { path: VARIETY, handle: { screen: 'variety' }, element: <LeftBehind screen="variety" /> },
              { path: VARIETY_PRICES, handle: { screen: 'variety-prices' }, element: <p>Prices</p> },
            ],
          },
        ],
      },
    ],
    { initialEntries: [pathTo(VARIETY, { id: 1 })] },
  )
  render(
    <Client>
      <RouterProvider router={router} />
    </Client>,
  )
  expect(await screen.findByRole('button', { name: '‹ Alpha' })).toBeInTheDocument()

  await act(async () => router.navigate(pathTo(VARIETY, { id: 2 })))
  expect(await screen.findByText('Left behind')).toBeInTheDocument()
  expect(backs()).toEqual([])

  await act(async () => router.navigate(pathTo(VARIETY_PRICES, { id: 1 })))
  expect(await screen.findByText('Prices')).toBeInTheDocument()
  expect(backs()).toEqual([])
})

test('a marked screen whose fetch answers 404 shows no back', async () => {
  fakeApi({})
  renderAt([pathTo(VARIETY_ENTRIES, { id: 9 })])

  expect(await screen.findByText('That is gone.')).toBeInTheDocument()
  expect(backs()).toEqual([])
})

test("back with no history goes to the parent's path with its params filled, never ':id'", async () => {
  const user = userEvent.setup()
  fakeApi({ 1: json({ id: 1, name: '24K Gold', archived: false }) })
  const { router } = renderAt([pathTo(VARIETY_PRICES, { id: 1 })])

  await user.click(await screen.findByRole('button', { name: '‹ 24K Gold' }))

  expect(router.state.location.pathname).toBe(pathTo(VARIETY, { id: 1 }))
})

test("an archived variety's back with no history goes to Archivadas; an active page's to Variedades", async () => {
  const user = userEvent.setup()
  fakeApi({
    5: json({ id: 5, name: 'Vieja', archived: true }),
    6: json({ id: 6, name: 'Nueva', archived: false }),
  })
  const first = renderAt([pathTo(VARIETY, { id: 5 })])
  await user.click(await screen.findByRole('button', { name: '‹ Archived' }))
  expect(first.router.state.location.pathname).toBe(ARCHIVED_VARIETIES)
  first.unmount()

  const second = renderAt([pathTo(VARIETY, { id: 6 })])
  await user.click(await screen.findByRole('button', { name: '‹ Nueva' }))
  expect(second.router.state.location.pathname).toBe(VARIETIES)
})

test('an unmarked card still prints its registry parent, a tab root no back', () => {
  fakeApi({})
  const card = renderAt([pathTo(SALE, { id: 7 })])
  expect(backs()).toEqual(['‹ Sales'])
  card.unmount()
  renderAt([ANALYSIS])
  expect(backs()).toEqual([])
})


test('Payment methods entered from Settings reads "‹ Settings", and with no history a tap lands on Settings', async () => {
  const user = userEvent.setup()
  const { router } = renderAt([{ pathname: SETTINGS_PAYMENT_METHODS, state: { enteredFrom: 'settings' } }])
  expect(backs()).toEqual(['‹ Settings'])

  await user.click(screen.getByRole('button', { name: '‹ Settings' }))

  expect(router.state.location.pathname).toBe(SETTINGS)
})

test('Payment methods with no entry state reads "‹ Payments and expenses" and falls back to Payments', async () => {
  const user = userEvent.setup()
  const { router } = renderAt([SETTINGS_PAYMENT_METHODS])
  expect(backs()).toEqual(['‹ Payments and expenses'])

  await user.click(screen.getByRole('button', { name: '‹ Payments and expenses' }))

  expect(router.state.location.pathname).toBe(SETTINGS_PAYMENTS)
})

test('Payment methods entered from another screen keeps its registry parent', () => {
  renderAt([{ pathname: SETTINGS_PAYMENT_METHODS, state: { enteredFrom: 'sales' } }])
  expect(backs()).toEqual(['‹ Payments and expenses'])
})

test('a card that is not in the table keeps its registry word and fallback when entered from Settings', async () => {
  const user = userEvent.setup()
  const { router } = renderAt([{ pathname: pathTo(SALE, { id: 7 }), state: { enteredFrom: 'settings' } }])
  expect(backs()).toEqual(['‹ Sales'])

  await user.click(screen.getByRole('button', { name: '‹ Sales' }))

  expect(router.state.location.pathname).toBe(SALES)
})

test('the round look is its own root, with the same button name, the whole text kept and a hidden chevron beside it', () => {
  const round = render(
    <MemoryRouter>
      <BackArrow id="expenses" look="round" />
    </MemoryRouter>,
  )
  const back = screen.getByRole('button', { name: '‹ Analysis' })
  expect(back).toHaveTextContent('‹ Analysis')
  expect(back).not.toHaveAttribute('aria-label')
  expect(round.container.querySelectorAll('.flecha-atras--redonda')).toHaveLength(1)
  expect(round.container.querySelectorAll('.flecha-atras')).toHaveLength(0)
  expect(screen.getAllByRole('button')).toHaveLength(1)
  const chevron = back.querySelector('svg')
  expect(chevron).toHaveAttribute('aria-hidden', 'true')
  expect(back.querySelector('.flecha-atras__texto')).toHaveTextContent('‹ Analysis')
  round.unmount()

  const plain = render(
    <MemoryRouter>
      <BackArrow id="expenses" />
    </MemoryRouter>,
  )
  expect(screen.getByRole('button', { name: '‹ Analysis' })).toBe(plain.container.querySelector('button'))
  expect(plain.container.querySelectorAll('.flecha-atras')).toHaveLength(1)
  expect(plain.container.querySelectorAll('.flecha-atras--redonda')).toHaveLength(0)
  expect(plain.container.querySelector('svg')).toBeNull()
})

/** A Sale's screen as far as the arrow is concerned: it declares the Customer's name once the
 * held read answers, and nothing when it has none to declare. */
function SaleStub({ read }: { read: Promise<string | undefined> }) {
  const [name, setName] = useState<string>()
  useEffect(() => {
    void read.then(setName)
  }, [read])
  useBackParent('sale', name === undefined ? undefined : { title: name })
  return <p>{name === undefined ? 'No name' : `Named ${name}`}</p>
}

function renderSale(read: Promise<string | undefined>) {
  const router = createMemoryRouter(
    [
      {
        element: <MoneyFormatProvider format={ME.money}><Outlet context={ME} /></MoneyFormatProvider>,
        children: [
          {
            element: <Shell />,
            children: [
              { path: SALE, handle: { screen: 'sale' }, element: <SaleStub read={read} /> },
              { path: SALES, handle: { screen: 'sales' }, element: <p>Sales list</p> },
            ],
          },
        ],
      },
    ],
    { initialEntries: [pathTo(SALE, { id: 7 })] },
  )
  render(
    <Client>
      <RouterProvider router={router} />
    </Client>,
  )
  return router
}

test("a sale reads '‹ Sales' until its screen declares a name, then that name, falling back to Sales", async () => {
  const user = userEvent.setup()
  let settle: (name: string) => void = () => undefined
  const router = renderSale(new Promise((resolve) => (settle = resolve)))
  expect(backs()).toEqual(['‹ Sales'])

  await act(async () => settle('Ana Pérez'))

  expect(backs()).toEqual(['‹ Ana Pérez'])
  await user.click(screen.getByRole('button', { name: '‹ Ana Pérez' }))
  expect(router.state.location.pathname).toBe(SALES)
})

test("a sale whose screen declares nothing keeps '‹ Sales'", async () => {
  renderSale(Promise.resolve(undefined))

  expect(await screen.findByText('No name')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '‹ Sales' })).toHaveTextContent('‹ Sales')
  expect(backs()).toEqual(['‹ Sales'])
})
