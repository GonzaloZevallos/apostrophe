/** `useVoidSale` at the hook seam: the real router handle and QueryClient, `fetch` faked. */

import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { type ReactNode, StrictMode } from 'react'
import { createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import SALE from '../api/fixtures/sale-detail.json'
import { keys } from '../api/keys'
import { SheetRouterProvider } from '../components/useSheetStack'
import { HOME, SALES } from '../routes'
import { useVoidSale } from './useVoidSale'

const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
type Ending = () => Response
const fresh: Ending = () => answer(200, SALE)
const notFound: Ending = () => answer(404, { code: 'sale.not_found' })
const serverError: Ending = () => answer(500, {})
const networkDown: Ending = () => {
  throw new TypeError('Failed to fetch')
}

/** The next GET, held until the test says how it ends. */
function holdRead(): (ending: Ending) => Promise<void> {
  let release: (ending: Ending) => void = () => undefined
  const held = new Promise<Ending>((resolve) => (release = resolve))
  vi.mocked(fetch).mockImplementationOnce(async () => (await held)())
  return (ending) =>
    act(async () => {
      release(ending)
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
}

function renderVoid() {
  const client = new QueryClient()
  const router = createMemoryRouter([{ path: '*', element: null }], { initialEntries: [SALES] })
  const callbacks = { onGone: vi.fn(), onOffline: vi.fn(), onFailed: vi.fn() }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <StrictMode>
      <QueryClientProvider client={client}>
        <SheetRouterProvider router={router}>{children}</SheetRouterProvider>
      </QueryClientProvider>
    </StrictMode>
  )
  const hook = renderHook(() => useVoidSale('10', SALE.number, callbacks), { wrapper })
  const ask = (): boolean => {
    let accepted = false
    act(() => {
      accepted = hook.result.current.ask()
    })
    return accepted
  }
  const called = () => Object.entries(callbacks).flatMap(([name, spy]) => spy.mock.calls.map(() => name))
  const cached = () => client.getQueryCache().find({ queryKey: keys.voidRead('10'), exact: true })
  return { ...hook, client, router, ask, called, cached }
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  onlineManager.setOnline(true)
  vi.unstubAllGlobals()
})

test('one tap sends one GET and opens the question with its answer; more taps are ignored until it closes', async () => {
  const end = holdRead()
  const { result, ask } = renderVoid()

  expect(ask()).toBe(true)
  expect(ask()).toBe(false)
  expect(result.current.busy).toBe(true)
  await end(fresh)

  expect(result.current.question).toEqual(SALE)
  expect(result.current.busy).toBe(false)
  expect(ask()).toBe(false)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch).toHaveBeenCalledWith('/sales/10', expect.objectContaining({ method: 'GET' }))

  act(() => result.current.close())
  expect(result.current.question).toBeNull()
  vi.mocked(fetch).mockResolvedValueOnce(fresh())
  expect(ask()).toBe(true)
  await waitFor(() => expect(result.current.question).not.toBeNull())
  expect(fetch).toHaveBeenCalledTimes(2)
})

test.each<[string, Ending, string[]]>([
  ['gone', notFound, ['onGone']],
  ['another Sale number', () => answer(200, { ...SALE, number: SALE.number + 1 }), ['onGone']],
  ['another failure', serverError, ['onFailed']],
  ['a 401', () => answer(401, { code: 'auth.required' }), []],
])('a read ending %s opens no question', async (_name, ending, expected) => {
  const end = holdRead()
  const { result, ask, called } = renderVoid()

  ask()
  await end(ending)

  expect(called()).toEqual(expected)
  expect(result.current.question).toBeNull()
  expect(result.current.busy).toBe(false)
})

test('offline, the read fails at once and nothing is sent when the connection returns', async () => {
  const { result, ask, called } = renderVoid()
  onlineManager.setOnline(false)
  vi.mocked(fetch).mockImplementation(async () => networkDown())

  ask()
  await waitFor(() => expect(called()).toEqual(['onOffline']))
  await act(async () => onlineManager.setOnline(true))

  expect(result.current.question).toBeNull()
  expect(result.current.busy).toBe(false)
  expect(fetch).toHaveBeenCalledTimes(1)
})

type Screen = ReturnType<typeof renderVoid>
const drops: [string, (screen: Screen) => unknown][] = [
  ['cancel()', ({ result }) => act(() => result.current.cancel())],
  ['a new history entry', ({ router }) => act(() => router.navigate(SALES, { state: { sheet: 1 } }))],
  ['another page', ({ router }) => act(() => router.navigate(HOME))],
  ['unmount', ({ unmount }) => act(() => unmount())],
]
const endings: [string, Ending][] = [
  ['with the Sale', fresh],
  ['gone', notFound],
  ['offline', networkDown],
  ['in a failure', serverError],
]

test.each(drops.flatMap(([drop, run]) => endings.map(([ending, end]) => [drop, ending, run, end] as const)))(
  'a read dropped by %s stays silent when it ends %s',
  async (_drop, _ending, run, ending) => {
    const end = holdRead()
    const screen = renderVoid()

    screen.ask()
    await run(screen)
    expect(screen.cached()).toBeUndefined()
    await end(ending)

    expect(screen.called()).toEqual([])
    expect(screen.result.current.question).toBeNull()
  },
)

test.each(drops.slice(0, 3))('after a drop by %s, the next tap sends a new GET', async (_drop, run) => {
  holdRead()
  const screen = renderVoid()
  screen.ask()
  await run(screen)
  expect(screen.result.current.busy).toBe(false)
  vi.mocked(fetch).mockResolvedValueOnce(fresh())

  expect(screen.ask()).toBe(true)

  await waitFor(() => expect(screen.result.current.question).not.toBeNull())
  expect(fetch).toHaveBeenCalledTimes(2)
})

test.each(drops.slice(0, 3))('%s closes an open question', async (_drop, run) => {
  const screen = renderVoid()
  vi.mocked(fetch).mockResolvedValueOnce(fresh())
  screen.ask()
  await waitFor(() => expect(screen.result.current.question).not.toBeNull())

  await run(screen)

  expect(screen.result.current.question).toBeNull()
  expect(screen.called()).toEqual([])
})
