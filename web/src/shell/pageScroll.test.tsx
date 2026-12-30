/**
 * What screens ask of the page's scroll owner through `pageScrollRequest.ts`: to be told when the
 * page is settled, and to move it (ADR-0069). `ScrollSync` is driven with the hand-stepped fake.
 */

import { act, cleanup, render } from '@testing-library/react'
import { StrictMode } from 'react'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { setJustRecorded } from '../justRecorded'
import { CUSTOMER, CUSTOMERS, pathTo } from '../routes'
import { fakeScroller, type Fake } from '../test/fakeScroller'
import { movePageTo, servePageScroll, whenPageSettled } from './pageScrollRequest'
import ScrollSync from './ScrollSync'
import { CEILING_MS, SETTLE_FRAMES, SETTLED_MS } from './scroller'

function mount(fake?: Fake, initial = '/a') {
  const router = createMemoryRouter(
    [{ path: '*', element: (<><ScrollSync scroller={fake?.scroller} /><Outlet /></>) }],
    { initialEntries: [initial] },
  )
  render(<StrictMode><RouterProvider router={router} /></StrictMode>)
  return router
}

async function elapse(fake: Fake, ms = SETTLED_MS) {
  await act(async () => fake.elapse(ms))
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }))
})

afterEach(() => {
  cleanup()
  // Nothing held by one test may reach the next.
  const { held, disconnect } = servePageScroll(() => undefined)
  held.settled.clear()
  held.move = null
  disconnect()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('a finger resting mid-drag is never settled; lifting it starts the quiet period', async () => {
  const fake = fakeScroller()
  mount(fake)
  const settled = vi.fn()
  fake.fingers(1)
  whenPageSettled(settled)
  await elapse(fake, 10 * SETTLED_MS)
  expect(settled).not.toHaveBeenCalled()

  fake.fingers(0)
  await elapse(fake, SETTLED_MS - 1)
  expect(settled).not.toHaveBeenCalled()
  await elapse(fake, 1)

  expect(settled).toHaveBeenCalledTimes(1)
})

test('momentum scroll events after the lift hold the signal back', async () => {
  const fake = fakeScroller()
  mount(fake)
  const settled = vi.fn()
  whenPageSettled(settled)

  for (const y of [40, 70, 90]) {
    await elapse(fake, SETTLED_MS - 1)
    fake.userScroll(y)
  }
  await elapse(fake, SETTLED_MS - 1)
  expect(settled).not.toHaveBeenCalled()
  await elapse(fake, 1)

  expect(settled).toHaveBeenCalledTimes(1)
})

test('a move asked for during momentum waits for the page to settle and runs once', async () => {
  const fake = fakeScroller()
  mount(fake)
  fake.userScroll(40)
  movePageTo(500)
  await elapse(fake, SETTLED_MS - 1)
  fake.userScroll(60)
  await elapse(fake, SETTLED_MS - 1)
  expect(fake.smoothMoves).toEqual([])

  await elapse(fake, 1)
  fake.stepSmooth()
  await elapse(fake)
  await elapse(fake)

  expect(fake.smoothMoves).toEqual([500])
  expect(fake.y).toBe(500)
  expect(fake.scrolls).toEqual([])
})

test('a queued move that is cancelled never runs, and cancelling a started one does nothing', async () => {
  const fake = fakeScroller()
  mount(fake)
  const settled = vi.fn()
  whenPageSettled(settled)
  movePageTo(500)()
  await elapse(fake)
  expect(fake.smoothMoves).toEqual([])
  expect(settled).toHaveBeenCalledTimes(1)

  const cancel = movePageTo(300)
  await elapse(fake)
  cancel()
  fake.stepSmooth()

  expect(fake.y).toBe(300)
})

test('reduced motion moves at once, never smoothly', async () => {
  const fake = fakeScroller()
  fake.preferReducedMotion()
  mount(fake)
  movePageTo(500)
  await elapse(fake)

  expect(fake.y).toBe(500)
  expect(fake.scrolls).toEqual([500])
  expect(fake.smoothMoves).toEqual([])
})

test('a move to the current offset and clamped ones still answer the callbacks, once', async () => {
  const fake = fakeScroller()
  mount(fake)
  for (const offset of [0, 9000, -40]) {
    const settled = vi.fn()
    movePageTo(offset)
    whenPageSettled(settled)
    await elapse(fake)
    expect(settled).not.toHaveBeenCalled()
    fake.stepSmooth()
    await elapse(fake)
    await elapse(fake)
    expect(settled).toHaveBeenCalledTimes(1)
  }
  expect(fake.smoothMoves).toEqual([0, 1200, 0])
})

test.each([
  ['a touch', (fake: Fake) => { fake.fingers(1); fake.touch(); fake.fingers(0) }],
  ['a wheel', (fake: Fake) => fake.touch()],
])('%s stops the running move where it is, and that place is remembered', async (_, input) => {
  const fake = fakeScroller()
  const router = mount(fake)
  const settled = vi.fn()
  movePageTo(800)
  await elapse(fake)
  whenPageSettled(settled)
  fake.stepSmooth(250)

  input(fake)
  fake.stepSmooth()
  expect(fake.y).toBe(250)
  expect(settled).not.toHaveBeenCalled()
  await elapse(fake)
  expect(settled).toHaveBeenCalledTimes(1)

  await act(async () => void (await router.navigate('/b')))
  await act(async () => void (await router.navigate(-1)))
  await act(async () => fake.runFrames(SETTLE_FRAMES + 1))
  expect(fake.y).toBe(250)
})

test('after a completed move the remembered offset is where the page is', async () => {
  const fake = fakeScroller()
  const router = mount(fake)
  movePageTo(800)
  await elapse(fake)
  fake.stepSmooth()
  await elapse(fake)

  await act(async () => void (await router.navigate('/b')))
  await act(async () => void (await router.navigate(-1)))
  await act(async () => fake.runFrames(SETTLE_FRAMES + 1))

  expect(fake.y).toBe(800)
})

test('a second move replaces a queued one and a running one', async () => {
  const fake = fakeScroller()
  mount(fake)
  movePageTo(100)
  movePageTo(800)
  await elapse(fake)
  fake.stepSmooth(300)

  movePageTo(500)
  fake.stepSmooth()
  expect(fake.y).toBe(300)
  await elapse(fake)
  fake.stepSmooth()

  expect(fake.smoothMoves).toEqual([800, 500])
  expect(fake.y).toBe(500)
})

test('callbacks registered during a move are answered once, when it ends', async () => {
  const fake = fakeScroller()
  mount(fake)
  movePageTo(800)
  await elapse(fake)
  const settled = vi.fn()
  whenPageSettled(settled)
  whenPageSettled(settled)
  await elapse(fake, SETTLED_MS - 1)
  fake.stepSmooth(400)
  await elapse(fake, SETTLED_MS - 1)
  expect(settled).not.toHaveBeenCalled()

  fake.stepSmooth()
  await elapse(fake)
  await elapse(fake)

  expect(settled).toHaveBeenCalledTimes(2)
})

test('a callback that asks for a move leaves the later ones for when the move ends', async () => {
  const fake = fakeScroller()
  mount(fake)
  const second = vi.fn()
  whenPageSettled(() => void movePageTo(500))
  whenPageSettled(second)

  await elapse(fake)
  expect(fake.smoothMoves).toEqual([500])
  expect(second).not.toHaveBeenCalled()
  fake.stepSmooth()
  await elapse(fake)

  expect(second).toHaveBeenCalledTimes(1)
})

test('a callback cancelled by an earlier one is never called, and one registered then waits', async () => {
  const fake = fakeScroller()
  mount(fake)
  const cancelled = vi.fn()
  const late = vi.fn()
  let cancel: () => void = () => undefined
  whenPageSettled(() => {
    cancel()
    whenPageSettled(late)
  })
  cancel = whenPageSettled(cancelled)

  await elapse(fake)
  expect(late).not.toHaveBeenCalled()
  await elapse(fake)

  expect(cancelled).not.toHaveBeenCalled()
  expect(late).toHaveBeenCalledTimes(1)
})

test('a callback that throws does not strand the others', async () => {
  const fake = fakeScroller()
  mount(fake)
  const second = vi.fn()
  whenPageSettled(() => {
    throw new Error('screen failed')
  })
  whenPageSettled(second)

  expect(() => fake.elapse(SETTLED_MS)).toThrow('screen failed')
  expect(second).not.toHaveBeenCalled()
  await elapse(fake)

  expect(second).toHaveBeenCalledTimes(1)
})

test('a callback that unmounts the owner leaves the later ones held for the next one', async () => {
  const fake = fakeScroller()
  mount(fake)
  const second = vi.fn()
  whenPageSettled(() => cleanup())
  whenPageSettled(second)

  await elapse(fake)
  expect(second).not.toHaveBeenCalled()
  expect(fake.listeners).toBe(0)
  expect(fake.pendingTimers).toBe(0)

  mount(fake)
  await elapse(fake)
  expect(second).toHaveBeenCalledTimes(1)
})

async function go(router: ReturnType<typeof mount>, to: string | number, state?: unknown) {
  await act(async () => void (await (typeof to === 'number' ? router.navigate(to) : router.navigate(to, { state }))))
}

async function frames(fake: Fake, count = SETTLE_FRAMES + 1) {
  await act(async () => fake.runFrames(count))
}

test('a move asked for during a pending restore is dropped; the callbacks are answered after it', async () => {
  const fake = fakeScroller()
  const router = mount(fake)
  fake.userScroll(300)
  await go(router, '/b')
  await go(router, -1)
  const settled = vi.fn()
  movePageTo(900)
  whenPageSettled(settled)
  await elapse(fake, 10 * SETTLED_MS)
  expect(settled).not.toHaveBeenCalled()

  await frames(fake)
  expect(fake.y).toBe(300)
  await elapse(fake)

  expect(settled).toHaveBeenCalledTimes(1)
  expect(fake.smoothMoves).toEqual([])
})

test.each([
  ['the seller\'s input', async (fake: Fake) => act(async () => fake.touch())],
  ['the ceiling', (fake: Fake) => elapse(fake, CEILING_MS)],
])('a pending restore ended by %s, which leaves the page still, answers the held callbacks', async (_, end) => {
  const fake = fakeScroller()
  const router = mount(fake)
  fake.userScroll(300)
  await go(router, '/b')
  await go(router, -1)
  const settled = vi.fn()
  whenPageSettled(settled)
  await elapse(fake, 10 * SETTLED_MS)
  expect(settled).not.toHaveBeenCalled()

  await end(fake)
  await elapse(fake)

  expect(fake.y).toBe(0)
  expect(settled).toHaveBeenCalledTimes(1)
})

test.each([
  ['a navigation to the top of another screen', (router: ReturnType<typeof mount>) => go(router, '/c')],
  ['a change of state alone', (router: ReturnType<typeof mount>) => go(router, '/a', { depth: 1 })],
])('a pending restore ended by %s still answers once, and a later move runs', async (_, leave) => {
  const fake = fakeScroller()
  const router = mount(fake)
  fake.userScroll(300)
  await go(router, '/b')
  await go(router, -1)
  const settled = vi.fn()
  whenPageSettled(settled)
  // The quiet timer fires during the wait and arms no other.
  await elapse(fake, 10 * SETTLED_MS)
  expect(settled).not.toHaveBeenCalled()

  await leave(router)
  await elapse(fake)
  expect(settled).toHaveBeenCalledTimes(1)

  movePageTo(500)
  await elapse(fake)
  fake.stepSmooth()
  expect(fake.y).toBe(500)
})

test.each([
  ['a sheet\'s depth, on the phone', false, '/a', '/a', { depth: 1 }],
  ['two panes, on a computer', true, CUSTOMERS, pathTo(CUSTOMER, { id: 3 }), undefined],
])('%s: a running move stops and a queued one is dropped, with the callbacks kept', async (_, computer, from, to, state) => {
  vi.stubGlobal('matchMedia', () => ({ matches: computer, addEventListener: () => undefined, removeEventListener: () => undefined }))
  for (const running of [true, false]) {
    const fake = fakeScroller()
    const router = mount(fake, from)
    const settled = vi.fn()
    movePageTo(800)
    if (running) {
      await elapse(fake)
      fake.stepSmooth(200)
    }
    whenPageSettled(settled)

    await go(router, to, state)
    fake.stepSmooth()
    await elapse(fake)

    expect(fake.y).toBe(running ? 200 : 0)
    expect(fake.smoothMoves).toEqual(running ? [800] : [])
    expect(settled).toHaveBeenCalledTimes(1)
    cleanup()
  }
})

test('with nothing requested no quiet timer is armed; after unmount no listener or timer remains', async () => {
  const fake = fakeScroller()
  const router = mount(fake)
  fake.userScroll(300)
  fake.fingers(1)
  fake.fingers(0)
  await go(router, '/b')
  expect(fake.pendingTimers).toBe(0)
  expect(fake.smoothMoves).toEqual([])
  expect(fake.scrolls).toEqual([0])

  await go(router, -1)
  whenPageSettled(vi.fn())
  movePageTo(100)
  cleanup()

  expect(fake.listeners).toBe(0)
  expect(fake.pendingTimers).toBe(0)
})

test('a pending reveal drops a move too, and answers the callbacks when it ends', async () => {
  const fake = fakeScroller()
  const router = mount(fake)
  setJustRecorded({ customerId: 9, kind: 'payment', id: 5 })
  await go(router, pathTo(CUSTOMER, { id: 9 }))
  const settled = vi.fn()
  movePageTo(900)
  whenPageSettled(settled)
  await elapse(fake, 10 * SETTLED_MS)
  expect(settled).not.toHaveBeenCalled()

  await act(async () => fake.touch())
  await elapse(fake)

  expect(settled).toHaveBeenCalledTimes(1)
  expect(fake.smoothMoves).toEqual([])
})

test('a queued move survives the seller\'s input', async () => {
  const fake = fakeScroller()
  mount(fake)
  movePageTo(500)
  fake.fingers(1)
  fake.touch()
  fake.fingers(0)
  await elapse(fake)

  expect(fake.smoothMoves).toEqual([500])
})

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

/** A real touch event's lists, which only their length is read from. */
function touchOn(target: Element, type: string, active: number, onTarget = active) {
  const event = new Event(type, { bubbles: true })
  Object.assign(event, { touches: { length: active }, targetTouches: { length: onTarget } })
  target.dispatchEvent(event)
}

test('on the window, a touch whose target left the page before the lift does not stay counted', async () => {
  vi.useFakeTimers()
  const button = document.body.appendChild(document.createElement('button'))
  mount()
  const settled = vi.fn()
  touchOn(button, 'touchstart', 1)
  touchOn(button, 'touchstart', 2)
  whenPageSettled(settled)
  // The first finger lifts while the button is there, the second after it is gone.
  touchOn(button, 'touchend', 1)
  button.remove()
  await act(async () => void vi.advanceTimersByTime(10 * SETTLED_MS))
  expect(settled).not.toHaveBeenCalled()

  touchOn(button, 'touchcancel', 0)
  await act(async () => void vi.advanceTimersByTime(SETTLED_MS - 1))
  expect(settled).not.toHaveBeenCalled()
  await act(async () => void vi.advanceTimersByTime(1))

  expect(settled).toHaveBeenCalledTimes(1)
})

test.each([
  ['smooth', 'the seller asked for nothing', () => false],
  ['instant', 'the seller asked for less motion', (query: string) => query === REDUCED_MOTION],
  ['smooth', 'the browser has no matchMedia', undefined],
])('on the window, a move is %s when %s', async (behavior, _, matches) => {
  vi.useFakeTimers()
  vi.stubGlobal(
    'matchMedia',
    matches && ((query: string) => ({ matches: matches(query), addEventListener: () => undefined, removeEventListener: () => undefined })),
  )
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(2000)
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
  mount()

  movePageTo(500)
  await act(async () => void vi.advanceTimersByTime(SETTLED_MS))

  expect(scrollTo.mock.calls).toEqual([[{ top: 500, left: 0, behavior }]])
})
