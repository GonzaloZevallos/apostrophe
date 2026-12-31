/**
 * Where the floating result goes, in plain numbers. The page is 800 tall with the bar taking the
 * last 100, the gap is 12 and the notice 60: at the bottom it covers 628 to 688, at the top 12 to
 * 72.
 */

import { expect, test } from 'vitest'
import { floatingPlacement, type FloatingInput, type FloatingPlacement } from './floatingPlan'
import type { Span } from './revealPlan'

const PAGE: FloatingInput = {
  viewport: 800,
  taken: { top: 0, bottom: 100 },
  gap: 12,
  protectedBoxes: [],
  notices: [],
  height: 60,
  y: 0,
  maxY: 1000,
  usualEdge: 'bottom',
  edge: null,
}

const span = (top: number, bottom: number): Span => ({ top, bottom })
const at = (edge: 'top' | 'bottom', distance: number, rest: Partial<FloatingPlacement> = {}): FloatingPlacement => ({
  edge,
  distance,
  offset: 'stay',
  room: 0,
  cap: null,
  ...rest,
})

const CASES: [string, Partial<FloatingInput>, FloatingPlacement][] = [
  ['a clear usual edge', {}, at('bottom', 112)],
  ['a clear usual edge at the top', { usualEdge: 'top' }, at('top', 12)],
  ['buttons that only touch the notice', { protectedBoxes: [span(580, 628), span(688, 700)] }, at('bottom', 112)],
  ['a button behind the bar', { protectedBoxes: [span(720, 764)] }, at('bottom', 112)],
  ['a button under the usual edge', { protectedBoxes: [span(640, 684)] }, at('top', 12)],
  ['the other edge kept while the usual one is free again', { edge: 'top' }, at('top', 12)],
  ['the current edge covered and the usual one free', { edge: 'top', protectedBoxes: [span(20, 64)] }, at('bottom', 112)],
  ['both edges blocked by one button', { protectedBoxes: [span(50, 650)] }, at('bottom', 112, { offset: 22 })],
  [
    'both edges blocked by several buttons',
    { protectedBoxes: [span(30, 60), span(640, 684), span(700, 744)] },
    at('bottom', 112, { offset: 116 }),
  ],
  [
    'a scroll back up to the usual edge at the top, from the other one',
    { usualEdge: 'top', edge: 'bottom', y: 300, protectedBoxes: [span(40, 80), span(640, 684)] },
    at('top', 12, { offset: 268 }),
  ],
  [
    'a scroll that does not push the button behind the bar',
    { y: 200, protectedBoxes: [span(20, 60), span(670, 690)] },
    at('bottom', 112, { offset: 262 }),
  ],
  [
    'an off-screen button the scroll would bring under the notice',
    { protectedBoxes: [span(50, 650), span(810, 850)] },
    at('bottom', 112, { offset: 222 }),
  ],
  ['a fractional box, rounded outward', { protectedBoxes: [span(50.5, 650.25)] }, at('bottom', 112, { offset: 23 })],
  [
    'two offsets as near, the smaller one',
    { usualEdge: 'top', y: 300, protectedBoxes: [span(22, 50), span(640, 684)] },
    at('top', 12, { offset: 250 }),
  ],
  [
    'no offset before the start of the page',
    { usualEdge: 'top', y: 10, protectedBoxes: [span(22, 50), span(640, 684)] },
    at('top', 12, { offset: 60 }),
  ],
  ['a target past the end of the page', { maxY: 10, protectedBoxes: [span(50, 650)] }, at('bottom', 112, { offset: 22, room: 12 })],
  ['another notice on the usual edge, stacked beside', { notices: [span(640, 688)] }, at('bottom', 172)],
  ['another notice on the other edge', { notices: [span(12, 52)] }, at('bottom', 112)],
  ['a flip beside another notice', { notices: [span(12, 52)], protectedBoxes: [span(640, 684)] }, at('top', 64)],
  [
    'another notice over a button, which moves nothing',
    { notices: [span(640, 688)], protectedBoxes: [span(650, 680)] },
    at('bottom', 172),
  ],
  [
    'a scroll with a notice on each edge',
    { notices: [span(12, 52), span(640, 688)], protectedBoxes: [span(50, 650)] },
    at('bottom', 172, { offset: 82 }),
  ],
  ['a notice taller than the free band', { height: 700 }, at('bottom', 112, { cap: 676 })],
  [
    'a capped notice between two others',
    { height: 600, notices: [span(12, 52), span(640, 688)] },
    at('bottom', 172, { cap: 564 }),
  ],
  ['a capped notice that needs a scroll', { height: 700, protectedBoxes: [span(300, 340)] }, at('bottom', 112, { offset: 328, cap: 676 })],
  [
    'no free band at all',
    { taken: { top: 400, bottom: 390 }, protectedBoxes: [span(0, 800)] },
    at('bottom', 402, { cap: 0 }),
  ],
]

/** The page after the placement is applied: scrolled, on the new edge, with the room in the DOM. */
function apply(input: FloatingInput, placement: FloatingPlacement): FloatingInput {
  const y = placement.offset === 'stay' ? input.y : placement.offset
  const shift = y - input.y
  // The DOM's furthest offset grows by the room, and the reader takes the room off again.
  const domMaxY = input.maxY + placement.room
  return {
    ...input,
    y,
    edge: placement.edge,
    maxY: domMaxY - placement.room,
    protectedBoxes: input.protectedBoxes.map(({ top, bottom }) => span(top - shift, bottom - shift)),
  }
}

test.each(CASES)('%s', (_, overrides, expected) => {
  const input = { ...PAGE, ...overrides }
  const placement = floatingPlacement(input)
  expect(placement).toEqual(expected)

  const after = apply(input, placement)
  const height = placement.cap ?? input.height
  const top = placement.edge === 'top' ? placement.distance : input.viewport - placement.distance - height
  const covered = after.protectedBoxes.filter((box) => Math.min(box.bottom, top + height) > Math.max(box.top, top))
  expect(covered).toEqual([])
  expect(floatingPlacement(after)).toEqual({ ...placement, offset: 'stay' })
})
