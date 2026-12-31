/**
 * The geometry of a floating result notice that never covers a protected button: which edge it
 * floats at and, when both edges would cover one, how far the page has to scroll. Pure:
 * `floatingTarget.ts` measures, `ScrollSync` alone scrolls (ADR-0069).
 *
 * Precondition: protected buttons scroll with the page. Marking a button in a fixed or sticky row
 * means extending the reader and this planner first.
 */

import type { Span } from './revealPlan'

export type Edge = 'top' | 'bottom'

/** What is measured on the page, in pixels; boxes are in viewport coordinates. */
export interface FloatingMeasure {
  viewport: number
  /** The space already used at each edge. */
  taken: { top: number; bottom: number }
  gap: number
  protectedBoxes: Span[]
  /** The other floating notices, as they are drawn. */
  notices: Span[]
  /** The page's current offset. */
  y: number
  /** The page's own furthest offset, without any room this layer added. */
  maxY: number
}

export interface FloatingInput extends FloatingMeasure {
  /** The notice's natural height, never the capped one. */
  height: number
  usualEdge: Edge
  /** The edge the notice is on now; null on its first appearance. */
  edge: Edge | null
}

export interface FloatingPlacement {
  edge: Edge
  /** From that edge of the viewport. */
  distance: number
  /** The page offset to scroll to, or `stay`. */
  offset: number | 'stay'
  /** The total room to add at the end of the page. */
  room: number
  /** The notice's greatest height, or null when its natural one fits. */
  cap: number | null
}

/** Whether the two stretches share more than an edge. */
function covers(box: Span, button: Span): boolean {
  return Math.min(box.bottom, button.bottom) > Math.max(box.top, button.top)
}

/** The viewport less the taken space, then less the notices: each takes from the side its centre is on. */
function stackedBand({ viewport, taken, notices }: FloatingMeasure): Span {
  const band = { top: taken.top, bottom: viewport - taken.bottom }
  const middle = (band.top + band.bottom) / 2
  for (const { top, bottom } of notices) {
    if ((top + bottom) / 2 < middle) band.top = Math.max(band.top, bottom)
    else band.bottom = Math.min(band.bottom, top)
  }
  return band
}

/**
 * The offset nearest to `y`, never below 0, where no button reaches into `reach`: the stretch from
 * the notice's inner side to the viewport's edge, so no button is pushed behind the bar either.
 */
function clearOffset(y: number, buttons: Span[], reach: Span): number {
  // Each button blocks an open interval of offsets, widened to whole pixels.
  const blocked = buttons.map(({ top, bottom }) => ({
    from: Math.floor(y + top - reach.bottom),
    to: Math.ceil(y + bottom - reach.top),
  }))
  return blocked
    .flatMap(({ from, to }) => [from, to])
    .filter((offset) => offset >= 0 && blocked.every(({ from, to }) => offset <= from || offset >= to))
    .reduce((best, offset) => {
      const nearer = Math.abs(offset - y) - Math.abs(best - y)
      return nearer < 0 || (nearer === 0 && offset < best) ? offset : best
    }, Infinity)
}

/**
 * The current edge if the notice covers no protected button there, else the other one, else the
 * usual edge with the page scrolled. Planning again after applying the result changes nothing.
 */
export function floatingPlacement(input: FloatingInput): FloatingPlacement {
  const { viewport, gap, protectedBoxes, height, y, maxY, usualEdge } = input
  const band = stackedBand(input)
  const free = Math.max(0, band.bottom - band.top - 2 * gap)
  const cap = height > free ? free : null
  const distanceAt = (edge: Edge) => gap + (edge === 'top' ? band.top : viewport - band.bottom)

  function boxAt(edge: Edge): Span {
    const drawn = cap ?? height
    const top = edge === 'top' ? distanceAt(edge) : viewport - distanceAt(edge) - drawn
    return { top, bottom: top + drawn }
  }
  const isClear = (edge: Edge) => !protectedBoxes.some((button) => covers(boxAt(edge), button))
  const place = (edge: Edge, offset: number | 'stay'): FloatingPlacement => ({
    edge,
    distance: distanceAt(edge),
    offset,
    room: Math.max(0, (offset === 'stay' ? y : offset) - maxY),
    cap,
  })

  const current = input.edge ?? usualEdge
  const clear = [current, current === 'top' ? ('bottom' as const) : ('top' as const)].find(isClear)
  if (clear !== undefined) return place(clear, 'stay')

  const box = boxAt(usualEdge)
  const reach = usualEdge === 'top' ? { top: 0, bottom: box.bottom } : { top: box.top, bottom: viewport }
  return place(usualEdge, clearOffset(y, protectedBoxes, reach))
}
