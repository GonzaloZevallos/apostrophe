/**
 * The floating result, with the real `ScrollSync` over a scroller driven by hand. jsdom lays
 * nothing out: a box is its `data-box="top bottom"`, a protected button's in page coordinates and a
 * notice's in viewport ones, and the result's natural height is `page.notice`.
 */

import { act, cleanup, render, screen } from '@testing-library/react'
import { StrictMode, useSyncExternalStore } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import ScrollSync from '../shell/ScrollSync'
import { servePageScroll } from '../shell/pageScrollRequest'
import { SETTLED_MS } from '../shell/scroller'
import { fakeScroller, VIEWPORT_HEIGHT } from '../test/fakeScroller'
import FloatingResult, { type FloatingResultValue } from './FloatingResult'

const SAVED: FloatingResultValue = { id: 1, kind: 'success', text: 'common:customerSaved' }

let fake = fakeScroller()
const page = { height: 2000, notice: 60 }

/** The room the hook has added at the end of the page: the spacer it appends to the body. */
const spacer = () => document.querySelector<HTMLElement>('body > div[aria-hidden="true"]')
const room = () => Number.parseFloat(spacer()?.style.height ?? '') || 0

function boxOf(element: Element): DOMRect {
  let [top = 0, bottom = 0] = (element.getAttribute('data-box') ?? '').split(' ').map(Number)
  if (element.hasAttribute('data-protected')) [top, bottom] = [top - fake.y, bottom - fake.y]
  // The wrapper around the result is measured at its natural height.
  if (element.firstElementChild?.matches('[role="status"], [role="alert"]')) bottom = page.notice
  return { top, bottom, width: 300, height: bottom - top } as DOMRect
}

class FakeResizeObserver {
  static live = new Set<FakeResizeObserver>()
  targets = new Set<Element>()
  callback: () => void
  constructor(callback: () => void) {
    this.callback = callback
  }
  observe(target: Element) {
    this.targets.add(target)
    FakeResizeObserver.live.add(this)
  }
  disconnect() {
    this.targets.clear()
    FakeResizeObserver.live.delete(this)
  }
  static resize(target: Element) {
    for (const observer of FakeResizeObserver.live) if (observer.targets.has(target)) observer.callback()
  }
}

function addToPage(html: string): HTMLElement {
  const holder = document.createElement('div')
  holder.innerHTML = html
  const element = holder.firstElementChild as HTMLElement
  document.body.append(element)
  return element
}
/** A protected button at `box`, in page coordinates. */
const button = (box: string) => addToPage(`<button data-protected data-box="${box}">Publish</button>`)
/** Another floating notice at `box`, in viewport coordinates. */
const banner = (box: string) => addToPage(`<p class="aviso-flotante" data-box="${box}">Banner</p>`)

/** The result's layer: the parent of the wrapper around what is announced. */
const layer = () => (screen.queryByRole('status') ?? screen.getByRole('alert')).parentElement?.parentElement as HTMLElement
/** Where the layer is, as its two edges. */
const place = () => ({ top: layer().style.top, bottom: layer().style.bottom })
const atTop = (px: number) => ({ top: `${px}px`, bottom: 'auto' })
const atBottom = (px: number) => ({ top: 'auto', bottom: `${px}px` })

async function elapse(ms = SETTLED_MS) {
  await act(async () => fake.elapse(ms))
}
/** A change of the page is heard by the observers, and then the page settles. */
async function settle() {
  await act(async () => undefined)
  await elapse()
}

/** What the screen passes, changed under a router that stays on the same history entry. */
function screenProps(result: FloatingResultValue | null) {
  let props = { result, screenOffline: false }
  const listeners = new Set<() => void>()
  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  }
  return {
    Screen: () => <FloatingResult {...useSyncExternalStore(subscribe, () => props)} />,
    set(next: typeof props) {
      props = next
      listeners.forEach((listener) => listener())
    },
  }
}

function mount(initial: FloatingResultValue | null) {
  const { Screen, set } = screenProps(initial)
  const element = (
    <>
      <ScrollSync scroller={fake.scroller} />
      <Screen />
    </>
  )
  const router = createMemoryRouter([{ path: '*', element }])
  const view = render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  )
  return {
    unmount: view.unmount,
    async show(result: FloatingResultValue | null, screenOffline = false) {
      await act(async () => set({ result, screenOffline }))
    },
  }
}

beforeEach(() => {
  fake = fakeScroller()
  page.height = 2000
  page.notice = 60
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }))
  vi.stubGlobal('innerHeight', VIEWPORT_HEIGHT)
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return boxOf(this)
  })
  const scrollHeight = () => page.height + room()
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: scrollHeight })
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => fake.y })
  fake.scroller.maxY = () => Math.max(0, scrollHeight() - VIEWPORT_HEIGHT)
  document.documentElement.style.setProperty('--espacio-md', '12px')
})

afterEach(() => {
  cleanup()
  const { held, disconnect } = servePageScroll(() => undefined)
  held.settled.clear()
  held.move = null
  disconnect()
  document.body.innerHTML = ''
  document.documentElement.removeAttribute('style')
  Reflect.deleteProperty(document.documentElement, 'scrollHeight')
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 })
  FakeResizeObserver.live.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('each kind has its role and its text, and null draws nothing', async () => {
  const view = mount(null)
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()

  await view.show(SAVED)
  expect(screen.getByRole('status')).toHaveTextContent('Customer saved')

  await view.show({ id: 2, kind: 'attention', text: 'The catalog was not published' })
  expect(screen.getByRole('alert')).toHaveTextContent('The catalog was not published')
  expect(screen.queryByRole('status')).not.toBeInTheDocument()

  await view.show({ id: 3, kind: 'offline' })
  expect(screen.getByRole('status')).toHaveTextContent("You're offline")
  expect(screen.getByRole('status')).toHaveTextContent('apostrophe needs a connection.')
  expect(screen.queryByRole('button')).not.toBeInTheDocument()

  await view.show(null)
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

test('a repeated text with a new id is a new element, and only one is drawn', async () => {
  const view = mount(SAVED)
  const first = screen.getByRole('status')

  await view.show({ ...SAVED, id: 2 })

  expect(screen.getAllByRole('status')).toHaveLength(1)
  expect(screen.getByRole('status')).not.toBe(first)
})

test('an offline result is spent once another offline notice shows, and the next id shows', async () => {
  const view = mount({ id: 1, kind: 'offline' })
  expect(screen.getByRole('status')).toBeInTheDocument()

  await view.show({ id: 1, kind: 'offline' }, true)
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  await view.show({ id: 1, kind: 'offline' })
  expect(screen.queryByRole('status')).not.toBeInTheDocument()

  await view.show({ id: 2, kind: 'offline' })
  expect(screen.getByRole('status')).toHaveTextContent("You're offline")
})

test('with the browser offline the offline result is not drawn, and the other kinds are', async () => {
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  const view = mount({ id: 1, kind: 'offline' })
  expect(screen.queryByRole('status')).not.toBeInTheDocument()

  await view.show(SAVED, true)
  expect(screen.getByRole('status')).toHaveTextContent('Customer saved')

  online.mockReturnValue(true)
  await act(async () => window.dispatchEvent(new Event('online')))
  await view.show({ id: 1, kind: 'offline' })
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

test('on first appearance it shows at once on the usual edge', () => {
  mount(SAVED)

  expect(place()).toEqual(atBottom(12))
})

test('on first appearance it takes the edge that covers no protected button, and the page stays', () => {
  button('740 790')
  mount(SAVED)

  expect(place()).toEqual(atTop(12))
  expect(fake.smoothMoves).toEqual([])
})

test('nothing moves under a finger or before the page settles; then one new placement follows', async () => {
  mount(SAVED)
  await settle()
  fake.fingers(1)
  banner('700 790')
  await settle()
  await elapse(10 * SETTLED_MS)
  expect(place()).toEqual(atBottom(12))

  fake.fingers(0)
  await elapse(SETTLED_MS - 1)
  expect(place()).toEqual(atBottom(12))
  await elapse(1)

  expect(place()).toEqual(atBottom(112))
})

test('a newer result keeps the edge and the distance until the page settles', async () => {
  const view = mount(SAVED)
  await settle()
  button('740 790')

  await view.show({ ...SAVED, id: 2 })
  expect(place()).toEqual(atBottom(12))
  await settle()
  expect(place()).toEqual(atTop(12))

  // The space at that edge changes: the distance follows only once the page is settled.
  banner('0 100')
  await view.show({ ...SAVED, id: 3 })
  expect(place()).toEqual(atTop(12))
  await settle()
  expect(place()).toEqual(atTop(112))
})

test('a result after a spent one is placed as a first appearance', async () => {
  const publish = button('740 790')
  const view = mount(SAVED)
  expect(place()).toEqual(atTop(12))
  await view.show({ id: 2, kind: 'offline' }, true)
  publish.remove()

  await view.show({ ...SAVED, id: 3 })

  expect(place()).toEqual(atBottom(12))
})

test('room for a protected button is in the page before it moves, never shrinks and goes on unmount', async () => {
  page.height = VIEWPORT_HEIGHT
  button('20 60')
  const publish = button('740 790')
  const roomAtMove: number[] = []
  const { smoothTo } = fake.scroller
  fake.scroller.smoothTo = (top) => {
    roomAtMove.push(room())
    smoothTo(top)
  }
  const view = mount(SAVED)
  expect(spacer()).not.toBeInTheDocument()
  expect(fake.smoothMoves).toEqual([])

  await settle()
  expect(roomAtMove).toEqual([62])
  expect(fake.smoothMoves).toEqual([62])
  expect(spacer()?.parentElement).toBe(document.body)

  // The plans caused by the move and by the room itself move nothing.
  await act(async () => {
    fake.stepSmooth()
    window.dispatchEvent(new Event('scroll'))
    FakeResizeObserver.resize(document.body)
  })
  await settle()
  await settle()
  expect(place()).toEqual(atBottom(12))
  expect(fake.smoothMoves).toEqual([62])
  expect(room()).toBe(62)

  // Back at the top with one button less, the next plan asks for no room.
  publish.remove()
  await act(async () => {
    fake.userScroll(0)
    window.dispatchEvent(new Event('scroll'))
  })
  await settle()
  expect(room()).toBe(62)

  await view.show(null)
  expect(room()).toBe(62)
  view.unmount()
  expect(spacer()).not.toBeInTheDocument()
})

test('a text that does not fit is capped, and only then', async () => {
  const view = mount(SAVED)
  expect(layer()).not.toHaveAttribute('data-capped')
  expect(layer().style.maxHeight).toBe('')

  page.notice = 900
  await view.show({ id: 2, kind: 'attention', text: 'A very long reason' })
  expect(layer()).toHaveAttribute('data-capped')
  expect(layer().style.maxHeight).toBe('776px')

  // Planned again from the natural height, it stays capped.
  await settle()
  expect(layer().style.maxHeight).toBe('776px')

  page.notice = 60
  await act(async () => FakeResizeObserver.resize(layer().firstElementChild as Element))
  await settle()
  expect(layer()).not.toHaveAttribute('data-capped')
  expect(layer().style.maxHeight).toBe('')
})

test('a banner that appears or leaves causes one new placement; an unrelated change, none', async () => {
  mount(SAVED)
  await settle()
  const publish = button('740 790')
  addToPage('<p>Unrelated</p>')
  await settle()
  expect(place()).toEqual(atBottom(12))

  publish.remove()
  const notice = banner('700 790')
  await settle()
  expect(place()).toEqual(atBottom(112))

  notice.remove()
  await settle()
  // The edge it is on is still clear, and its distance follows the space that is free again.
  expect(place()).toEqual(atBottom(12))
})

test.each([
  ['a scroll', () => window.dispatchEvent(new Event('scroll'))],
  ['a resize', () => window.dispatchEvent(new Event('resize'))],
  ['a change of the page’s size', () => FakeResizeObserver.resize(document.body)],
  ['a change of the notice’s size', () => FakeResizeObserver.resize(layer().firstElementChild as Element)],
])('%s causes one new placement', async (_, trigger) => {
  mount(SAVED)
  await settle()
  button('740 790')

  await act(async () => void trigger())
  expect(place()).toEqual(atBottom(12))
  await settle()

  expect(place()).toEqual(atTop(12))
})

test('a change of another notice’s size causes one new placement', async () => {
  const notice = banner('700 790')
  mount(SAVED)
  await settle()
  notice.setAttribute('data-box', '600 790')

  await act(async () => FakeResizeObserver.resize(notice))
  await settle()

  expect(place()).toEqual(atBottom(212))
})

test('on a computer the usual edge is the top', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }))
  mount(SAVED)

  expect(place()).toEqual(atTop(12))
})

test('with the keyboard open it stays inside the visible stretch', async () => {
  const viewport = Object.assign(new EventTarget(), { height: VIEWPORT_HEIGHT, offsetTop: 0, scale: 1 })
  vi.stubGlobal('visualViewport', viewport)
  mount(SAVED)
  await settle()
  expect(place()).toEqual(atBottom(12))

  viewport.height = 400
  await act(async () => void viewport.dispatchEvent(new Event('resize')))
  expect(place()).toEqual(atBottom(12))
  await settle()
  // The edge is kept, above what the keyboard hides.
  expect(place()).toEqual(atBottom(412))
})

test('with the keyboard already open the usual edge is the top', () => {
  vi.stubGlobal('visualViewport', Object.assign(new EventTarget(), { height: 400, offsetTop: 0, scale: 1 }))
  mount(SAVED)

  expect(place()).toEqual(atTop(12))
})

/** What is left watching: the window's scroll and resize listeners, and both kinds of observer. */
function watching() {
  const added = vi.spyOn(window, 'addEventListener')
  const removed = vi.spyOn(window, 'removeEventListener')
  const mutations = new Set<MutationObserver>()
  const { observe, disconnect } = MutationObserver.prototype
  vi.spyOn(MutationObserver.prototype, 'observe').mockImplementation(function (this: MutationObserver, target, options) {
    mutations.add(this)
    observe.call(this, target, options)
  })
  vi.spyOn(MutationObserver.prototype, 'disconnect').mockImplementation(function (this: MutationObserver) {
    mutations.delete(this)
    disconnect.call(this)
  })
  const count = (type: string) =>
    added.mock.calls.filter((call) => call[0] === type).length - removed.mock.calls.filter((call) => call[0] === type).length
  return () => ({
    scroll: count('scroll'),
    resize: count('resize'),
    mutations: mutations.size,
    sizes: FakeResizeObserver.live.size,
  })
}

const NOTHING = { scroll: 0, resize: 0, mutations: 0, sizes: 0 }

test.each([
  ['the result goes', (view: ReturnType<typeof mount>) => view.show(null)],
  ['the screen is left', async (view: ReturnType<typeof mount>) => view.unmount()],
])('nothing is left watching once %s', async (_, leave) => {
  const left = watching()
  const view = mount(null)
  // What the router and the component keep for their whole life.
  const idle = left()
  expect(idle).toMatchObject({ mutations: 0, sizes: 0 })
  await view.show(SAVED)
  expect(left()).not.toEqual(idle)
  // A plan is pending: a finger holds the page.
  fake.fingers(1)
  await act(async () => void window.dispatchEvent(new Event('resize')))

  await leave(view)

  const { held, disconnect } = servePageScroll(() => undefined)
  disconnect()
  expect(held.settled.size).toBe(0)
  expect(held.move).toBeNull()
  expect({ ...left(), resize: left().resize - idle.resize, scroll: left().scroll - idle.scroll }).toMatchObject(NOTHING)
})

test('where ResizeObserver does not exist it mounts, draws and is placed', async () => {
  vi.stubGlobal('ResizeObserver', undefined)
  button('740 790')
  mount(SAVED)

  await settle()

  expect(screen.getByRole('status')).toHaveTextContent('Customer saved')
  expect(place()).toEqual(atTop(12))
})
