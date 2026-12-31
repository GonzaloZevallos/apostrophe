/**
 * The floating result, with the real `ScrollSync` over a scroller driven by hand. jsdom lays
 * nothing out: a box is its `data-box="top bottom"`, a protected button's in page coordinates and a
 * notice's in viewport ones, and the result's natural height is `page.notice`.
 */

import { act, cleanup, render, screen } from '@testing-library/react'
import { StrictMode } from 'react'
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

function mount(initial: FloatingResultValue | null) {
  let props = { result: initial, screenOffline: false }
  let rerender: () => void = () => undefined
  const element = () => (
    <StrictMode>
      <RouterProvider
        router={createMemoryRouter([
          {
            path: '*',
            element: (
              <>
                <ScrollSync scroller={fake.scroller} />
                <FloatingResult {...props} />
              </>
            ),
          },
        ])}
      />
    </StrictMode>
  )
  const view = render(element())
  rerender = () => view.rerender(element())
  return {
    unmount: view.unmount,
    async show(result: FloatingResultValue | null, screenOffline = false) {
      props = { result, screenOffline }
      await act(async () => rerender())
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
