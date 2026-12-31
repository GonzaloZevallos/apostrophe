/**
 * What the floating result's planner reads from the page. jsdom has no layout, so an element's box
 * is its `data-box="top bottom width"`, and the CSS tokens are set on the root element.
 */

import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { floatingTarget } from './floatingTarget'

const button = (box: string) => `<button data-protected data-box="${box}"></button>`
const notice = (box: string) => `<p class="aviso-flotante" data-box="${box}"></p>`
const BAR = '<nav class="bar-inferior" data-box="694 800"></nav>'
const TOKENS = {
  '--inset-arriba': '20px',
  '--inset-abajo': '34px',
  '--espacio-md': '12px',
  '--plus-lift': '10px',
  '--plus-ring': '4px',
}

beforeEach(() => {
  vi.stubGlobal('innerHeight', 800)
  vi.stubGlobal('scrollY', 300)
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 2000 })
  for (const [name, value] of Object.entries(TOKENS)) document.documentElement.style.setProperty(name, value)
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [top = 0, bottom = 0, width = 300] = (this.getAttribute('data-box') ?? '').split(' ').map(Number)
    return { top, bottom, width, height: bottom - top } as DOMRect
  })
})

afterEach(() => {
  document.documentElement.removeAttribute('style')
  Reflect.deleteProperty(document.documentElement, 'scrollHeight')
})

function read(page: string, room = 0) {
  document.body.innerHTML = page
  return floatingTarget(document.querySelector('[data-layer]'), room)
}

test('the measure of a page with a bar, a protected button and a notice', () => {
  expect(read(BAR + button('100 150') + notice('600 660'))).toEqual({
    viewport: 800,
    taken: { top: 20, bottom: 120 },
    gap: 12,
    protectedBoxes: [{ top: 100, bottom: 150 }],
    notices: [{ top: 600, bottom: 660 }],
    y: 300,
    maxY: 1200,
  })
})

test('a button is found only by the attribute', () => {
  const unmarked = '<button class="boton" aria-label="Publish" data-box="200 250">Publish</button>'

  expect(read(button('100 150') + unmarked).protectedBoxes).toEqual([{ top: 100, bottom: 150 }])
})

test('the result layer and what is inside it are skipped, another notice is kept', () => {
  const layer = `<div class="aviso-flotante" data-layer data-box="500 560">${button('510 550')}${notice('510 550')}</div>`
  const measure = read(layer + notice('600 660'))

  expect(measure.notices).toEqual([{ top: 600, bottom: 660 }])
  expect(measure.protectedBoxes).toEqual([])
})

test.each([
  ['inert', (inner: string) => `<div inert>${inner}</div>`],
  ['aria-hidden', (inner: string) => `<div aria-hidden="true">${inner}</div>`],
  ['visibility: hidden', (inner: string) => inner.replace('data-box', 'style="visibility: hidden" data-box')],
  ['inside a visibility: hidden parent', (inner: string) => `<div style="visibility: hidden">${inner}</div>`],
  ['of zero height', (inner: string) => inner.replace(/data-box="(\d+) \d+/, 'data-box="$1 $1')],
  ['of zero width', (inner: string) => inner.replace(/data-box="(\d+ \d+)/, 'data-box="$1 0')],
])('a button, a notice and a bar that are %s are ignored', (_, hide) => {
  const measure = read(hide(button('100 150')) + hide(notice('600 660')) + hide(BAR))

  expect(measure.protectedBoxes).toEqual([])
  expect(measure.notices).toEqual([])
  expect(measure.taken.bottom).toBe(34)
})

test('an off-screen notice and bar are ignored, an off-screen protected button is kept', () => {
  const offScreen = '<nav class="bar-inferior" data-box="800 900"></nav>' + notice('-60 0') + button('900 950')
  const measure = read(offScreen)

  expect(measure.notices).toEqual([])
  expect(measure.taken.bottom).toBe(34)
  expect(measure.protectedBoxes).toEqual([{ top: 900, bottom: 950 }])
})

test('an unreadable token counts as 0', () => {
  document.documentElement.style.setProperty('--espacio-md', 'wide')
  document.documentElement.style.removeProperty('--inset-arriba')
  const measure = read('')

  expect(measure.gap).toBe(0)
  expect(measure.taken.top).toBe(0)
})

test.each([
  [0, 1200],
  [200, 1000],
  [1500, 0],
])('with %d of room applied, the furthest offset of the page itself is %d', (room, maxY) => {
  expect(read('', room).maxY).toBe(maxY)
})

// The bar of this page takes 120 at the bottom, its inset 20 at the top.
test.each([
  ['nothing hidden', null, { top: 20, bottom: 120 }],
  ['a keyboard hiding the bottom', { top: 0, height: 500 }, { top: 20, bottom: 300 }],
  ['a visible stretch that starts below the top', { top: 90, height: 710 }, { top: 90, bottom: 120 }],
  ['a stretch inside what is already taken', { top: 10, height: 780 }, { top: 20, bottom: 120 }],
])('the space taken at each edge with %s', (_, visible, taken) => {
  document.body.innerHTML = BAR

  expect(floatingTarget(null, 0, visible).taken).toEqual(taken)
})
