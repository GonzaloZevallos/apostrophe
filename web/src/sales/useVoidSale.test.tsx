/** `useVoidSale` at the hook seam: the real router handle and QueryClient, `fetch` faked. */

import {
  CancelledError,
  type FetchStatus,
  onlineManager,
  QueryClient,
  QueryClientProvider,
  QueryObserver,
} from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { type ReactNode, StrictMode } from 'react'
import { createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import SALE from '../api/fixtures/sale-detail.json'
import { ApiError, NetworkError } from '../api/client'
import { keys } from '../api/keys'
import { SheetRouterProvider } from '../components/useSheetStack'
import { queryClient } from '../queryClient'
import { HOME, pathTo, SALE as SALE_ROUTE, SALES } from '../routes'
import { deletionOf, useVoidSale } from './useVoidSale'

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

interface Page {
  saleId: string
  saleNumber: number | undefined
  readError: Error | null
  fetchStatus: FetchStatus
  /** The history entry the page was rendered for: it changes only through `show`. */
  entry: string
}
const PAGE: Omit<Page, 'entry'> = { saleId: '10', saleNumber: SALE.number, readError: null, fetchStatus: 'idle' }

function renderVoid({ client = new QueryClient(), strict = true, fromAccount = false } = {}) {
  const router = createMemoryRouter([{ path: '*', element: null }], { initialEntries: [SALES] })
  const callbacks = { onGone: vi.fn(), onOffline: vi.fn(), onFailed: vi.fn(), onDeleted: vi.fn(), onDeletedLate: vi.fn() }
  const wrapper = ({ children }: { children: ReactNode }) => {
    const tree = (
      <QueryClientProvider client={client}>
        <SheetRouterProvider router={router}>{children}</SheetRouterProvider>
      </QueryClientProvider>
    )
    return strict ? <StrictMode>{tree}</StrictMode> : tree
  }
  const page: Page = { ...PAGE, entry: router.state.location.key }
  // The page's own read: not one of `callbacks`, so `called()` does not list it.
  const refetch = vi.fn()
  // What every render was told to hold, so a value that lasts one commit is still seen.
  const holdings: boolean[] = []
  const hook = renderHook(
    ({ saleId, saleNumber, readError, fetchStatus, entry }: Page) => {
      const voiding = useVoidSale(
        saleId,
        saleNumber,
        { customerId: SALE.customer.id, readError, fetchStatus, entry, refetch, fromAccount },
        callbacks,
      )
      holdings.push(voiding.holding)
      return voiding
    },
    { wrapper, initialProps: page },
  )
  const ask = (): boolean => {
    let accepted = false
    act(() => {
      accepted = hook.result.current.ask()
    })
    return accepted
  }
  const show = (changes: Partial<Page>) => hook.rerender({ ...page, ...changes })
  const tap = (action: 'confirmVoid' | 'undo') => act(async () => hook.result.current[action]())
  const called = () => Object.entries(callbacks).flatMap(([name, spy]) => spy.mock.calls.map(() => name))
  const cached = () => client.getQueryCache().find({ queryKey: keys.voidRead('10'), exact: true })
  return { ...hook, client, router, callbacks, refetch, holdings, ask, show, tap, called, cached }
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

describe('the deletion', () => {
  const deleted: Ending = () => answer(200, { returned: [] })
  const unauthorized: Ending = () => answer(401, { code: 'auth.required' })
  const sent = () => vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === 'DELETE')
  const stale = (screen: Screen, key: readonly unknown[]) => screen.client.getQueryState(key)?.isInvalidated
  /** Ends a held DELETE and waits until the hook has rendered its outcome. */
  async function finish(screen: Screen, end: ReturnType<typeof holdRead>, ending: Ending) {
    await end(ending)
    await waitFor(() => expect(screen.client.isMutating()).toBe(0))
    await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
  }
  /** A query on screen, already loaded, with a spy that counts its reads. */
  async function watch(client: QueryClient, queryKey: readonly unknown[]) {
    const read = vi.fn(async () => 'read')
    new QueryObserver(client, { queryKey, queryFn: read }).subscribe(() => undefined)
    await waitFor(() => expect(client.getQueryData(queryKey)).toBe('read'))
    read.mockClear()
    return read
  }

  /** A query on screen with no cache, each of whose reads ends when the test says. */
  function firstLoad(client: QueryClient, queryKey: readonly unknown[], options: { gcTime?: number; staleTime?: number } = {}) {
    const releases: ((value: string) => void)[] = []
    const read = vi.fn(() => new Promise<string>((resolve) => releases.push(resolve)))
    const shown: unknown[] = []
    new QueryObserver(client, { queryKey, queryFn: read, ...options }).subscribe(({ data }) => shown.push(data))
    /** Ends the latest read first, so an older one that is still kept would answer last. */
    const release = (...values: string[]) =>
      act(async () => {
        const ends = values.map((value, index) => () => releases[index]?.(value))
        ends.reverse().forEach((end) => end())
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
    return { read, shown, release }
  }

  /** The options of the reads outside every resource prefix, at their real call sites. */
  const frozen = { gcTime: 0, staleTime: Infinity }
  const frozenReads: [string, readonly unknown[]][] = [
    ['Home', keys.panel()],
    ['an Analysis', keys.analysis('2026-12')],
    ['a Record payment preview', keys.paymentPreview('1', '2026-12-26', 5000)],
  ]
  const firstLoads: [string, readonly unknown[], (typeof frozen)?][] = [
    ['a Sales list', keys.sales('2026-12-01', '2026-12-31')],
    ['Stock', keys.stock()],
    ['a Customer', keys.customer('1')],
    ["a Customer's account", keys.customerAccount('1')],
    ['search', keys.search('ana')],
    ['Catalog', keys.catalog()],
    ["another Sale's page", keys.sale('11')],
    ...frozenReads.map(([name, key]): [string, readonly unknown[], typeof frozen] => [name, key, frozen]),
  ]
  test.each(firstLoads)('%s still on its first load at the success is read again', async (_name, queryKey, options) => {
    vi.mocked(fetch).mockResolvedValueOnce(deleted())
    const screen = renderVoid()
    const query = firstLoad(screen.client, queryKey, options)

    await screen.tap('undo')
    await waitFor(() => expect(query.read).toHaveBeenCalledTimes(2))
    await query.release('before', 'after')

    expect(screen.client.getQueryData(queryKey)).toBe('after')
    expect(query.shown).not.toContain('before')
    expect(query.read).toHaveBeenCalledTimes(2)
  })

  test("the deleted Sale's own first load is left running", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(deleted())
    const screen = renderVoid()
    const query = firstLoad(screen.client, keys.sale('10'))

    await screen.tap('undo')
    await waitFor(() => expect(screen.called()).toEqual(['onDeleted']))
    await query.release('own')

    expect(screen.client.getQueryData(keys.sale('10'))).toBe('own')
    expect(query.read).toHaveBeenCalledTimes(1)
  })

  test('a Home, an Analysis and a preview that already have their figures are not read again', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(deleted())
    const screen = renderVoid()
    const reads = await Promise.all(frozenReads.map(([, key]) => watch(screen.client, key)))

    await screen.tap('undo')
    await waitFor(() => expect(screen.called()).toEqual(['onDeleted']))

    reads.forEach((read) => expect(read).not.toHaveBeenCalled())
  })

  test.each(['confirmVoid', 'undo'] as const)('%s sends one DELETE, also with two taps in one tick', async (action) => {
    vi.mocked(fetch).mockResolvedValueOnce(fresh())
    const screen = renderVoid()
    screen.ask()
    await waitFor(() => expect(screen.result.current.question).not.toBeNull())
    const end = holdRead()

    await act(async () => {
      screen.result.current[action]()
      screen.result.current[action]()
    })

    expect(screen.result.current).toMatchObject({ question: null, deleting: true, busy: true, outcome: null })
    expect(screen.ask()).toBe(false)
    expect(sent()).toEqual([[pathTo(SALE_ROUTE, { id: 10 }), expect.anything()]])
    await finish(screen, end, deleted)
  })

  test.each([
    ['pending read', false],
    ['open question', true],
  ])('Undo drops a %s', async (_name, answered) => {
    const endRead = holdRead()
    const screen = renderVoid()
    screen.ask()
    if (answered) await endRead(fresh)
    holdRead()

    await screen.tap('undo')
    if (!answered) await endRead(fresh)

    expect(screen.result.current.question).toBeNull()
    expect(sent()).toHaveLength(1)
  })

  test.each<[string, Ending, unknown[][]]>([
    ['gone', notFound, [['onGone']]],
    ['offline', networkDown, [['onOffline', 'deletion']]],
    ['in a failure', serverError, [['onFailed', 'deletion']]],
    ['with a 401', unauthorized, []],
  ])('ending %s, it tells the page that sent it and frees both actions', async (_name, ending, expected) => {
    const end = holdRead()
    const screen = renderVoid()
    const sale = await watch(screen.client, keys.sale('10'))

    await screen.tap('confirmVoid')
    await finish(screen, end, ending)

    const calls = Object.entries(screen.callbacks).flatMap(([name, spy]) => spy.mock.calls.map((args) => [name, ...args]))
    expect(calls).toEqual(expected)
    expect(screen.result.current).toMatchObject({ deleting: false, busy: false, outcome: null })
    expect(stale(screen, keys.sale('10'))).toBe(true)
    expect(sale).not.toHaveBeenCalled()
    expect(screen.ask()).toBe(true)
  })

  test('offline, it fails at once and sends nothing on reconnect', async () => {
    onlineManager.setOnline(false)
    vi.mocked(fetch).mockImplementation(async () => networkDown())
    const screen = renderVoid()

    await screen.tap('undo')
    await waitFor(() => expect(screen.called()).toEqual(['onOffline']))
    await act(async () => onlineManager.setOnline(true))

    expect(sent()).toHaveLength(1)
  })

  const outcomes: [string, Ending][] = [['deleted', deleted], ...endings.slice(1), ['with a 401', unauthorized]]
  test.each(
    drops.slice(1).flatMap(([leave, run]) => outcomes.map(([name, end]) => [leave, name, run, end] as const)),
  )('left by %s before it ends %s, it calls nothing', async (_leave, _name, run, ending) => {
    const end = holdRead()
    const screen = renderVoid()
    await screen.tap('undo')

    await run(screen)
    await finish(screen, end, ending)

    expect(screen.called()).toEqual([])
    expect(sent()).toHaveLength(1)
  })

  test.each(endings.slice(1))('left and come back to, a deletion ending %s calls nothing', async (_name, ending) => {
    const end = holdRead()
    const screen = renderVoid()
    await screen.tap('undo')

    await act(() => screen.router.navigate(HOME))
    await act(() => screen.router.navigate(-1))
    await finish(screen, end, ending)

    expect(screen.called()).toEqual([])
  })

  test('success refetches the Sales list and Customer on screen, not the Sale, and stales Stock', async () => {
    const screen = renderVoid()
    const list = await watch(screen.client, keys.sales('2026-12-01', '2026-12-31'))
    const sale = await watch(screen.client, keys.sale('10'))
    // Staled with `sales` already, so only the `customers` step reads it again.
    const customer = await watch(screen.client, keys.customer('1'))
    screen.client.setQueryData(keys.stock(), [])
    vi.mocked(fetch).mockResolvedValueOnce(deleted())

    await screen.tap('confirmVoid')

    await waitFor(() => expect(screen.callbacks.onDeleted).toHaveBeenCalledWith({ reason: 'void', announce: true }))
    expect(list).toHaveBeenCalledTimes(1)
    expect(customer).toHaveBeenCalledTimes(1)
    expect(sale).not.toHaveBeenCalled()
    expect([keys.sale('10'), keys.stock()].map((key) => stale(screen, key))).toEqual([true, true])
  })

  test("another Sale's Void read in flight at the success still opens its question", async () => {
    const endDeletion = holdRead()
    const screen = renderVoid()
    await screen.tap('undo')
    screen.show({ saleId: '11', saleNumber: SALE.number + 1 })
    const endRead = holdRead()
    screen.ask()

    await finish(screen, endDeletion, deleted)
    await endRead(() => answer(200, { ...SALE, id: 11, number: SALE.number + 1 }))

    expect(screen.result.current.question).toMatchObject({ id: 11 })
  })

  test.each([true, false])('leaves once per deletion, StrictMode %s', async (strict) => {
    const end = holdRead()
    const screen = renderVoid({ strict })
    await screen.tap('undo')
    await finish(screen, end, deleted)
    screen.show({})
    screen.show({})

    expect(screen.result.current.outcome).toBe('leaving')
    expect(screen.callbacks.onDeleted.mock.calls).toEqual([[{ reason: 'undo', announce: true }]])
  })

  test('leaves even if the answer arrives before a render shows the deletion pending', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(deleted())
    const screen = renderVoid()

    await act(async () => {
      screen.result.current.undo()
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    expect(screen.callbacks.onDeleted).toHaveBeenCalledTimes(1)
  })

  test('another page of that Sale sees it running, sends nothing and leaves with its reason', async () => {
    const end = holdRead()
    const first = renderVoid()
    await first.tap('confirmVoid')
    first.unmount()
    const reopened = renderVoid({ client: first.client })

    expect(reopened.result.current).toMatchObject({ deleting: true, busy: true })
    expect(reopened.ask()).toBe(false)
    await reopened.tap('undo')
    await finish(reopened, end, deleted)

    expect(sent()).toHaveLength(1)
    expect(reopened.callbacks.onDeleted.mock.calls).toEqual([[{ reason: 'void', announce: true }]])
    expect(first.called()).toEqual([])
  })

  test('another Sale number on the same id is not touched by it', async () => {
    const end = holdRead()
    const screen = renderVoid()
    await screen.tap('undo')
    screen.show({ saleNumber: SALE.number + 1 })

    expect(screen.result.current.deleting).toBe(false)
    await finish(screen, end, deleted)
    expect(screen.called()).toEqual([])
  })

  test('from Sale 10 to 11 and back to 10, it leaves with no late toast', async () => {
    const end = holdRead()
    const screen = renderVoid()
    await screen.tap('undo')

    screen.show({ saleId: '11' })
    await finish(screen, end, deleted)
    screen.show({})

    expect(screen.result.current.outcome).toBe('leaving')
    expect(screen.callbacks.onDeleted.mock.calls).toEqual([[{ reason: 'undo', announce: false }]])
  })

  test.each([true, false])('an instance mounted after the success leaves without announcing, StrictMode %s', async (strict) => {
    const end = holdRead()
    const first = renderVoid()
    await first.tap('undo')
    first.unmount()
    await finish(first, end, deleted)

    const later = renderVoid({ client: first.client, strict })

    expect(later.result.current.outcome).toBe('leaving')
    expect(later.callbacks.onDeleted.mock.calls).toEqual([[{ reason: 'undo', announce: false }]])
  })

  test('two pages that saw it running announce it once between them', async () => {
    const end = holdRead()
    const first = renderVoid()
    await first.tap('undo')
    const second = renderVoid({ client: first.client })

    await finish(first, end, deleted)

    const announced = [first, second].flatMap((screen) => screen.callbacks.onDeleted.mock.calls.map(([call]) => call.announce))
    expect(announced.sort()).toEqual([false, true])
  })

  test.each([
    ['while it was pending', true],
    ['only after the success', false],
  ])('moved to a second entry of that Sale rendered %s, it leaves once, announcing %s', async (_name, pending) => {
    const end = holdRead()
    const screen = renderVoid()
    await screen.tap('undo')
    await act(() => screen.router.navigate(SALES, { state: { sheet: 1 } }))
    const entry = screen.router.state.location.key
    if (pending) screen.show({ entry })

    await finish(screen, end, deleted)
    screen.show({ entry })

    expect(screen.callbacks.onDeleted.mock.calls).toEqual([[{ reason: 'undo', announce: pending }]])
  })

  test.each<[string, Partial<Page>, 'leaving' | null, number]>([
    ['being fetched again holds the toast', { fetchStatus: 'fetching' }, 'leaving', 0],
    ['paused does not hold it', { fetchStatus: 'paused' }, 'leaving', 1],
    ['that found the Sale gone does not hold it', { readError: new ApiError(404, 'sale.not_found') }, 'leaving', 1],
    ['that failed otherwise keeps the page', { readError: new NetworkError() }, null, 0],
  ])("the page's own read %s", async (_name, page, outcome, calls) => {
    const end = holdRead()
    const screen = renderVoid()
    await screen.tap('undo')
    screen.show(page)

    await finish(screen, end, deleted)

    expect(screen.result.current.outcome).toBe(outcome)
    expect(screen.callbacks.onDeleted).toHaveBeenCalledTimes(calls)
  })

  test('after a failure, a retry deletes and leaves', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(serverError()).mockResolvedValueOnce(deleted())
    const screen = renderVoid()

    await screen.tap('confirmVoid')
    await waitFor(() => expect(screen.called()).toEqual(['onFailed']))
    await screen.tap('undo')

    await waitFor(() => expect(screen.called()).toEqual(['onFailed', 'onDeleted']))
    expect(screen.callbacks.onDeleted).toHaveBeenCalledWith({ reason: 'undo', announce: true })
    expect(sent()).toHaveLength(2)
  })

  test.each([true, false])('ending gone, a reopened page reads the Sale again once, StrictMode %s', async (strict) => {
    const end = holdRead()
    const first = renderVoid()
    await first.tap('undo')
    first.unmount()
    const reopened = renderVoid({ client: first.client, strict })

    await finish(reopened, end, notFound)
    reopened.show({})

    expect(reopened.refetch).toHaveBeenCalledTimes(1)
    expect(reopened.called()).toEqual([])
    expect(first.refetch).not.toHaveBeenCalled()
  })

  test('ending gone, the page that started it is told and reads nothing again', async () => {
    const end = holdRead()
    const screen = renderVoid()
    await screen.tap('undo')

    await finish(screen, end, notFound)

    expect(screen.called()).toEqual(['onGone'])
    expect(screen.refetch).not.toHaveBeenCalled()
  })

  test('ending gone, a reopened page whose own read already answered gone reads nothing again', async () => {
    const end = holdRead()
    const first = renderVoid()
    await first.tap('undo')
    first.unmount()
    const reopened = renderVoid({ client: first.client })
    reopened.show({ readError: new ApiError(404, 'sale.not_found') })

    await finish(reopened, end, notFound)

    expect(reopened.refetch).not.toHaveBeenCalled()
  })

  test.each([
    ['come back to', true, 1],
    ['still away', false, 0],
  ])('left and %s, a deletion ending gone calls nothing and rereads accordingly', async (_name, back, reads) => {
    const end = holdRead()
    const screen = renderVoid()
    await screen.tap('undo')

    await act(() => screen.router.navigate(HOME))
    if (back) await act(() => screen.router.navigate(-1))
    await finish(screen, end, notFound)

    expect(screen.called()).toEqual([])
    expect(screen.refetch).toHaveBeenCalledTimes(reads)
  })

  test.each<[string, Ending, boolean]>([
    ['a success', deleted, true],
    ['a gone answer', notFound, false],
    ['a failure', serverError, false],
  ])('a reopened page holds a gone read while the deletion is pending, and after %s: %s', async (_name, ending, held) => {
    const end = holdRead()
    const first = renderVoid()
    expect(first.result.current.holding).toBe(false)
    await first.tap('undo')
    first.unmount()
    const reopened = renderVoid({ client: first.client })
    expect(reopened.result.current.holding).toBe(true)

    await finish(reopened, end, ending)

    expect(reopened.result.current.holding).toBe(held)
  })

  test('on the page that started it, no render stops holding once the deletion ends gone', async () => {
    const end = holdRead()
    const screen = renderVoid()
    await screen.tap('undo')
    const before = screen.holdings.length

    await finish(screen, end, notFound)

    expect(screen.holdings.length).toBeGreaterThan(before)
    expect(screen.holdings.slice(before)).not.toContain(false)
  })

  test('after a failure, leaving and reopening holds, tells and reads nothing', async () => {
    const end = holdRead()
    const first = renderVoid()
    await first.tap('undo')
    await finish(first, end, serverError)
    first.unmount()

    const reopened = renderVoid({ client: first.client })
    reopened.show({ readError: new ApiError(404, 'sale.not_found') })

    expect(reopened.result.current).toMatchObject({ holding: false, deleting: false, outcome: null })
    expect(reopened.called()).toEqual([])
    expect(reopened.refetch).not.toHaveBeenCalled()
  })

  describe('on a page opened from the Account', () => {
    const account = (options: Parameters<typeof renderVoid>[0] = {}) => renderVoid({ ...options, fromAccount: true })
    const goneRead = new ApiError(404, 'sale.not_found')
    const nextEntry = (screen: Screen) => act(() => screen.router.navigate(SALES, { state: { sheet: 1 } }))

    test.each<[string, Partial<Page>]>([
      ['idle', {}],
      ['being fetched again', { fetchStatus: 'fetching' }],
      ['broken for another reason', { readError: new NetworkError() }],
    ])('the page that sent the deletion is told to leave at once, its own read %s', async (_name, page) => {
      const end = holdRead()
      const screen = account()
      await screen.tap('confirmVoid')
      screen.show(page)

      await finish(screen, end, deleted)
      screen.show(page)

      expect(screen.result.current).toMatchObject({ outcome: 'leaving', deleted: true })
      expect(screen.callbacks.onDeleted.mock.calls).toEqual([[{ reason: 'void', announce: true, outcome: 'leaving' }]])
    })

    test('a reopened page with its read in flight waits, and once that read ends gone is told once, the notice already raised', async () => {
      const end = holdRead()
      const first = account()
      await first.tap('confirmVoid')
      first.unmount()
      const reopened = account({ client: first.client })
      reopened.show({ fetchStatus: 'fetching' })

      await finish(reopened, end, deleted)

      expect(reopened.result.current).toMatchObject({ outcome: 'leaving', deleted: true })
      expect(reopened.callbacks.onDeleted).not.toHaveBeenCalled()

      reopened.show({ readError: goneRead })
      reopened.show({ readError: goneRead, fetchStatus: 'fetching' })
      reopened.show({ readError: goneRead })

      expect(reopened.result.current.outcome).toBe('gone')
      expect(reopened.callbacks.onDeleted.mock.calls).toEqual([[{ reason: 'void', announce: false, outcome: 'gone' }]])
      // The sender had closed, so its teller told it.
      expect(first.called()).toEqual(['onDeletedLate'])
    })

    test('a page mounted after the success is gone, with nothing to announce', async () => {
      const end = holdRead()
      const first = account()
      await first.tap('confirmVoid')
      first.unmount()
      await finish(first, end, deleted)

      const later = account({ client: first.client })

      expect(later.result.current.outcome).toBe('gone')
      expect(later.callbacks.onDeleted.mock.calls).toEqual([[{ reason: 'void', announce: false, outcome: 'gone' }]])
    })

    test('a reopened page whose own read broke keeps its error and is told nothing', async () => {
      const end = holdRead()
      const first = account()
      await first.tap('confirmVoid')
      first.unmount()
      const reopened = account({ client: first.client })
      reopened.show({ readError: new NetworkError() })

      await finish(reopened, end, deleted)

      expect(reopened.result.current).toMatchObject({ outcome: null, deleted: true })
      expect(reopened.callbacks.onDeleted).not.toHaveBeenCalled()
    })

    test.each([
      ['another entry', false],
      ['that entry again', true],
    ])('once its record closed, the sending instance on %s is never told to leave', async (_name, back) => {
      const end = holdRead()
      const screen = account()
      const first = screen.router.state.location.key
      await screen.tap('confirmVoid')
      await nextEntry(screen)
      screen.show({ entry: screen.router.state.location.key })
      if (back) {
        await act(() => screen.router.navigate(-1))
        screen.show({ entry: first })
      }

      await finish(screen, end, deleted)

      expect(screen.result.current.outcome).toBe('gone')
      expect(screen.callbacks.onDeleted.mock.calls).toEqual([[{ reason: 'void', announce: false, outcome: 'gone' }]])
      expect(screen.callbacks.onDeletedLate).toHaveBeenCalledTimes(1)
    })

    test('sent while the router is ahead of the page, it sends one DELETE and never tells the page to leave', async () => {
      const end = holdRead()
      const screen = account()
      await nextEntry(screen)
      await screen.tap('confirmVoid')

      await finish(screen, end, deleted)

      expect(sent()).toHaveLength(1)
      expect(screen.callbacks.onDeleted).not.toHaveBeenCalled()

      screen.show({ entry: screen.router.state.location.key })

      expect(screen.callbacks.onDeleted.mock.calls).toEqual([[{ reason: 'void', announce: false, outcome: 'gone' }]])
    })

    test.each<[string, boolean, string[], number]>([
      ['with its record open it is told', false, ['onGone'], 0],
      ['with the router ahead it is not, and the Sale is read again', true, [], 1],
    ])('a deletion ending gone: %s', async (_name, ahead, expected, reads) => {
      const end = holdRead()
      const screen = account()
      await screen.tap('confirmVoid')
      if (ahead) await nextEntry(screen)

      await finish(screen, end, notFound)
      // The page catches up with the router: only then does it read.
      screen.show({ entry: screen.router.state.location.key })

      expect(screen.called()).toEqual(expected)
      expect(screen.refetch).toHaveBeenCalledTimes(reads)
    })

    test.each<[string, Ending]>([
      ['gone', notFound],
      ['another Sale number', () => answer(200, { ...SALE, number: SALE.number + 1 })],
    ])('a Void tapped while the router is ahead, its read ending %s, reads the Sale again instead', async (_name, ending) => {
      const end = holdRead()
      const screen = account()
      await nextEntry(screen)

      expect(screen.ask()).toBe(true)
      await end(ending)

      expect(fetch).toHaveBeenCalledTimes(1)
      expect(screen.called()).toEqual([])
      expect(screen.refetch).toHaveBeenCalledTimes(1)
      expect(screen.result.current.busy).toBe(false)
    })

    test('a Void read ending gone on the page itself is told', async () => {
      const end = holdRead()
      const screen = account()

      screen.ask()
      await end(notFound)

      expect(screen.called()).toEqual(['onGone'])
      expect(screen.refetch).not.toHaveBeenCalled()
    })

    /** Home, an Analysis and a payment preview on screen with their figures. */
    const watchFrozen = async (screen: Screen) => Promise.all(frozenReads.map(([, key]) => watch(screen.client, key)))
    const leave = (screen: Screen) => act(() => screen.router.navigate(HOME))

    test.each(drops.slice(1))('left by %s, a later success tells once and reads the frozen figures again', async (leaving, run) => {
      const end = holdRead()
      const screen = account()
      const reads = await watchFrozen(screen)
      await screen.tap('confirmVoid')
      await run(screen)
      // Another entry closes the record only once the page renders it.
      if (leaving !== 'unmount') screen.show({ entry: screen.router.state.location.key })

      await finish(screen, end, deleted)

      expect(screen.callbacks.onDeletedLate).toHaveBeenCalledTimes(1)
      reads.forEach((read) => expect(read).toHaveBeenCalledTimes(1))
    })

    test.each<[string, boolean]>([
      ['before the page renders the new entry', true],
      ['after it', false],
    ])('sent with the router ahead and answered %s, it sends one DELETE and tells once', async (_name, before) => {
      const end = holdRead()
      const screen = account()
      await nextEntry(screen)
      await screen.tap('confirmVoid')
      const commit = () => screen.show({ entry: screen.router.state.location.key })

      if (!before) commit()
      await finish(screen, end, deleted)
      if (before) {
        expect(screen.callbacks.onDeletedLate).not.toHaveBeenCalled()
        commit()
      }

      expect(sent()).toHaveLength(1)
      expect(screen.callbacks.onDeletedLate).toHaveBeenCalledTimes(1)
      expect(screen.callbacks.onDeleted.mock.calls.map(([call]) => call.announce)).not.toContain(true)
    })

    test('a late success is told once, however often the page renders and moves', async () => {
      const end = holdRead()
      const screen = account()
      await screen.tap('confirmVoid')
      await leave(screen)
      screen.show({ entry: screen.router.state.location.key })
      await finish(screen, end, deleted)

      await nextEntry(screen)
      screen.show({ entry: screen.router.state.location.key })
      act(() => screen.unmount())

      expect(screen.callbacks.onDeletedLate).toHaveBeenCalledTimes(1)
    })

    test('a late gone answer refreshes what is on screen and says nothing', async () => {
      const end = holdRead()
      const screen = account()
      const reads = await watchFrozen(screen)
      const list = await watch(screen.client, keys.sales('2026-12-01', '2026-12-31'))
      const customer = await watch(screen.client, keys.customer('1'))
      const sale = await watch(screen.client, keys.sale('10'))
      await screen.tap('confirmVoid')
      screen.unmount()

      await finish(screen, end, notFound)

      expect(screen.called()).toEqual([])
      expect([...reads, list, customer].map((read) => read.mock.calls.length > 0)).toEqual([true, true, true, true, true])
      expect(sale).not.toHaveBeenCalled()
    })

    test('a late gone answer replaces a first load still running, once', async () => {
      const end = holdRead()
      const screen = account()
      const query = firstLoad(screen.client, keys.panel(), frozen)
      await screen.tap('confirmVoid')
      screen.unmount()

      await finish(screen, end, notFound)
      await query.release('before', 'after')

      expect(screen.client.getQueryData(keys.panel())).toBe('after')
      expect(query.read).toHaveBeenCalledTimes(2)
    })

    test.each<[string, Ending]>([
      ['offline', networkDown],
      ['in a failure', serverError],
    ])('a late answer %s reads nothing again and says nothing', async (_name, ending) => {
      const end = holdRead()
      const screen = account()
      const reads = await watchFrozen(screen)
      const list = await watch(screen.client, keys.sales('2026-12-01', '2026-12-31'))
      await screen.tap('confirmVoid')
      screen.unmount()

      await finish(screen, end, ending)

      expect(screen.called()).toEqual([])
      for (const read of [...reads, list]) expect(read).not.toHaveBeenCalled()
    })

    test.each<[string, Ending]>([
      ['deleted', deleted],
      ['gone', notFound],
    ])('an answer of %s heard on the page reads no frozen figure again, also once the page leaves', async (_name, ending) => {
      const end = holdRead()
      const screen = account()
      const reads = await watchFrozen(screen)
      await screen.tap('confirmVoid')
      await finish(screen, end, ending)

      await leave(screen)
      screen.show({ entry: screen.router.state.location.key })

      expect(screen.callbacks.onDeletedLate).not.toHaveBeenCalled()
      for (const read of reads) expect(read).not.toHaveBeenCalled()
    })

    test('a deletion that fails on the page is not told late by a later move', async () => {
      const end = holdRead()
      const screen = account()
      await screen.tap('confirmVoid')
      await finish(screen, end, serverError)

      await leave(screen)
      screen.show({ entry: screen.router.state.location.key })

      expect(screen.called()).toEqual(['onFailed'])
    })

    test.each([
      ['stays, and hears the answer itself', false],
      ['leaves, and the teller it sent with tells', true],
    ])('given a new teller after the send, the page %s', async (_name, leaves) => {
      const end = holdRead()
      const screen = account()
      const teller = screen.callbacks.onDeletedLate
      await screen.tap('confirmVoid')
      const newer = vi.fn()
      screen.callbacks.onDeletedLate = newer
      // A new callback closes nothing by itself.
      screen.show({})
      if (leaves) screen.unmount()

      await finish(screen, end, deleted)

      expect(newer).not.toHaveBeenCalled()
      expect(teller).toHaveBeenCalledTimes(leaves ? 1 : 0)
      expect(screen.callbacks.onDeleted).toHaveBeenCalledTimes(leaves ? 0 : 1)
    })
  })

  describe('a page not opened from the Account, after a late notice', () => {
    test('is told the notice follows it, and announces nothing', async () => {
      const end = holdRead()
      const sender = renderVoid({ fromAccount: true })
      await sender.tap('confirmVoid')
      sender.unmount()
      const reopened = renderVoid({ client: sender.client })

      await finish(reopened, end, deleted)

      expect(sender.callbacks.onDeletedLate).toHaveBeenCalledTimes(1)
      expect(reopened.callbacks.onDeletedLate).not.toHaveBeenCalled()
      expect(reopened.callbacks.onDeleted.mock.calls).toEqual([[{ reason: 'void', announce: false, noticeFollows: true }]])
    })

    test('reached after the success, is told so too', async () => {
      const end = holdRead()
      const sender = renderVoid({ fromAccount: true })
      await sender.tap('confirmVoid')
      sender.unmount()
      await finish(sender, end, deleted)

      const later = renderVoid({ client: sender.client })

      expect(later.callbacks.onDeleted.mock.calls).toEqual([[{ reason: 'void', announce: false, noticeFollows: true }]])
    })

    test('an Account page reached after it announces nothing and has no such field', async () => {
      const end = holdRead()
      const sender = renderVoid({ fromAccount: true })
      await sender.tap('confirmVoid')
      sender.unmount()
      await finish(sender, end, deleted)

      const later = renderVoid({ client: sender.client, fromAccount: true })

      expect(later.callbacks.onDeleted.mock.calls).toEqual([[{ reason: 'void', announce: false, outcome: 'gone' }]])
    })

    test('a sender not opened from the Account tells nothing late and reads no frozen figure again', async () => {
      const end = holdRead()
      const sender = renderVoid()
      const reads = await Promise.all(frozenReads.map(([, key]) => watch(sender.client, key)))
      await sender.tap('confirmVoid')
      sender.unmount()

      await finish(sender, end, deleted)

      expect(sender.called()).toEqual([])
      for (const read of reads) expect(read).not.toHaveBeenCalled()
    })
  })
})

describe('deletionOf', () => {
  const variables = { saleId: '10', saleNumber: SALE.number, customerId: null, reason: 'void' }
  async function deletion(client: QueryClient, end: Promise<unknown>): Promise<void> {
    const mutation = client.getMutationCache().build(client, {
      mutationKey: keys.saleDeletion(),
      mutationFn: (_variables: typeof variables) => end,
    })
    void mutation.execute(variables).catch(() => undefined)
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
  const running = () => new Promise<never>(() => undefined)
  const failure = () => Promise.reject(new ApiError(404, 'sale.not_found'))

  test.each<[string, (() => Promise<unknown>)[], 'success' | 'pending' | undefined]>([
    ['no deletion', [], undefined],
    ['one running', [running], 'pending'],
    ['one that failed', [failure], undefined],
    ['a failed one and then a successful retry', [failure, async () => 'deleted'], 'success'],
    ['a failed one and then a running retry', [failure, running], 'pending'],
    ['a running one before a successful one', [running, async () => 'deleted'], 'success'],
  ])('with %s, answers %s', async (_name, deletions, expected) => {
    const client = new QueryClient()
    for (const end of deletions) await deletion(client, end())

    expect(deletionOf(client, '10', SALE.number)).toBe(expected)
  })

  test.each([
    ['another Sale number', '10', SALE.number + 1],
    ['another Sale', '11', SALE.number],
  ])('asked about %s, it knows of no deletion', async (_name, saleId, saleNumber) => {
    const client = new QueryClient()
    await deletion(client, Promise.resolve('deleted'))

    expect(deletionOf(client, saleId, saleNumber)).toBeUndefined()
  })
})

// The sender knows there is a Session by `me` in the app's own cache, not the test's client.
describe('the reports', () => {
  // The stack of an error thrown under test names files that are not the app's, so it would be
  // ignored as foreign (see `errorReports/report.test.ts`).
  const stackTraceLimit = Error.stackTraceLimit
  beforeEach(() => {
    Error.stackTraceLimit = 0
    queryClient.setQueryData(keys.me(), { email: 'ana@x.com' })
  })
  afterEach(() => {
    Error.stackTraceLimit = stackTraceLimit
    queryClient.clear()
  })

  /** Every write and read answers nothing, so `api/client.ts` throws a real `TypeError`. */
  function answersNothing(): void {
    vi.mocked(fetch).mockImplementation(async (url) =>
      url === '/error-reports' ? new Response(null, { status: 204 }) : (undefined as unknown as Response),
    )
  }
  const reports = () => vi.mocked(fetch).mock.calls.filter(([url]) => url === '/error-reports')
  const kinds = () => reports().map(([, init]) => (JSON.parse(String(init?.body)) as { kind: unknown }).kind)
  const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))

  test('an unexpected failure of the read sends one report', async () => {
    answersNothing()
    const { ask, called } = renderVoid()

    ask()

    await waitFor(() => expect(called()).toEqual(['onFailed']))
    expect(kinds()).toEqual(['TypeError'])
  })

  test('a read the app cancels sends no report', async () => {
    const end = holdRead()
    const screen = renderVoid()
    const fetchQuery = vi.spyOn(screen.client, 'fetchQuery')
    screen.ask()
    const read = fetchQuery.mock.results[0]?.value as Promise<unknown>
    const rejected = expect(read).rejects.toBeInstanceOf(CancelledError)

    act(() => screen.result.current.cancel())
    await rejected
    await settle()
    await end(fresh)

    expect(reports()).toEqual([])
  })

  test('an unexpected failure of the deletion sends one report with the page open', async () => {
    answersNothing()
    const screen = renderVoid()

    await screen.tap('undo')

    await waitFor(() => expect(screen.called()).toEqual(['onFailed']))
    expect(kinds()).toEqual(['TypeError'])
  })

  test('an unexpected failure of the deletion sends one report after leaving the page', async () => {
    let release: () => void = () => undefined
    const held = new Promise<void>((resolve) => (release = resolve))
    vi.mocked(fetch).mockImplementation(async (url) => {
      if (url === '/error-reports') return new Response(null, { status: 204 })
      await held
      return undefined as unknown as Response
    })
    const screen = renderVoid()
    await screen.tap('undo')
    await act(() => screen.router.navigate(HOME))
    act(() => screen.unmount())

    release()

    await waitFor(() => expect(screen.client.isMutating()).toBe(0))
    await settle()
    expect(kinds()).toEqual(['TypeError'])
    expect(screen.called()).toEqual([])
  })
})
