/**
 * What the floating result's planner reads from the page: the protected buttons, the other notices,
 * the space taken at each edge and the page's offsets. It only reads the DOM; the page is scrolled
 * by `ScrollSync` alone (ADR-0069).
 */

import { PROTECTED_ATTRIBUTE } from '../components/protectedButton'
import type { FloatingMeasure } from './floatingPlan'

/** Not part of an inert or hidden copy of the page, nor hidden itself. */
function isLive(element: Element): boolean {
  return element.closest('[inert], [aria-hidden="true"]') === null && getComputedStyle(element).visibility !== 'hidden'
}

/** The boxes of the live elements of `selector` that have a size, but for the result layer's own. */
function liveBoxes(selector: string, layer: Element | null): { top: number; bottom: number }[] {
  return Array.from(document.querySelectorAll(selector))
    .filter((element) => !layer?.contains(element) && isLive(element))
    .map((element) => element.getBoundingClientRect())
    .filter(({ width, height }) => width > 0 && height > 0)
    .map(({ top, bottom }) => ({ top, bottom }))
}

/** `layer` is the result layer, or null while there is none; `room` is what it has added to the page. */
export function floatingTarget(layer: Element | null, room: number): FloatingMeasure {
  const viewport = window.innerHeight
  const onScreen = (selector: string) =>
    liveBoxes(selector, layer).filter(({ top, bottom }) => bottom > 0 && top < viewport)

  // Only tokens declared as one length or `env()`: `getPropertyValue` returns a `calc()` as text,
  // so `--plus-overhang` and `--bottom-chrome-height` are never read.
  const style = getComputedStyle(document.documentElement)
  const token = (name: string) => Number.parseFloat(style.getPropertyValue(name)) || 0

  // The + stands above the bar's top edge by its lift and its ring.
  const overBar = token('--plus-lift') + token('--plus-ring')
  const bars = onScreen('.bar-inferior').map(({ top }) => viewport - top + overBar)

  return {
    viewport,
    taken: { top: token('--inset-arriba'), bottom: Math.max(token('--inset-abajo'), ...bars) },
    gap: token('--espacio-md'),
    protectedBoxes: liveBoxes(`[${PROTECTED_ATTRIBUTE}]`, layer),
    notices: onScreen('.aviso-flotante'),
    y: window.scrollY,
    maxY: Math.max(0, document.documentElement.scrollHeight - viewport - room),
  }
}
