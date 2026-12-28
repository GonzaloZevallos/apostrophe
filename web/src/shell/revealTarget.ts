/**
 * What the reveal reads from the page (ADR-0069): the just-recorded Account row and the band of
 * the viewport nothing covers, both measured in the same call. It only reads the DOM; the page is
 * scrolled by `ScrollSync` alone.
 */

import type { JustRecorded } from '../justRecorded'
import { accountRowKey } from '../screens/clientes/accountRows'
import type { Span } from './revealPlan'

/** What is fixed to the page's edges: the card's pinned footer and the bottom bar. */
const PINNED = '.ficha-cliente__pie, .bar-inferior'
/** What floats over what those leave: the notices. */
const NOTICES = '.aviso-flotante'

/** Not part of an inert or hidden copy of the page. */
function isLive(element: Element): boolean {
  return element.closest('[inert], [aria-hidden="true"]') === null
}

/** `band` less the boxes of `selector`: each takes from the side of `middle` its centre is on. */
function narrow(band: Span, selector: string, middle: number): Span {
  const viewport = window.innerHeight
  const narrowed = { ...band }
  for (const element of Array.from(document.querySelectorAll(selector))) {
    if (!isLive(element)) continue
    const { top, bottom, width, height } = element.getBoundingClientRect()
    if (width === 0 || height === 0 || bottom <= 0 || top >= viewport) continue
    if ((top + bottom) / 2 < middle) narrowed.top = Math.max(narrowed.top, bottom)
    else narrowed.bottom = Math.min(narrowed.bottom, top)
  }
  return narrowed
}

/**
 * The viewport less the pinned boxes, each taking from the half of the viewport its centre is in,
 * and then less the notices, each taking from the half of what those left: a notice raised over the
 * footer can have its centre above the viewport's middle and still be a bottom obstruction.
 */
function clearBand(): Span {
  const viewport = window.innerHeight
  const pinned = narrow({ top: 0, bottom: viewport }, PINNED, viewport / 2)
  return narrow(pinned, NOTICES, (pinned.top + pinned.bottom) / 2)
}

/** The row of `entry` and the clear band, or null while no settled card shows that row. */
export function revealTarget(entry: JustRecorded): { row: Span; band: Span } | null {
  const key = accountRowKey(entry)
  const row = Array.from(document.querySelectorAll('[data-account-settled] [data-account-row]')).find(
    (element) => element.getAttribute('data-account-row') === key && isLive(element),
  )
  if (row === undefined) return null
  const { top, bottom } = row.getBoundingClientRect()
  return { row: { top, bottom }, band: clearBand() }
}
