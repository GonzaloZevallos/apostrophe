/**
 * What the reveal reads from the page (ADR-0069): the just-recorded Account row and the band of
 * the viewport nothing covers, both measured in the same call. It only reads the DOM; the page is
 * scrolled by `ScrollSync` alone.
 */

import type { JustRecorded } from '../justRecorded'
import { accountRowKey } from '../screens/clientes/accountRows'
import type { Span } from './revealPlan'

/** What floats over the page: the card's pinned footer, the bottom bar and the notices. */
const PINNED = '.ficha-cliente__pie, .bar-inferior, .aviso-flotante'

/** Not part of an inert or hidden copy of the page. */
function isLive(element: Element): boolean {
  return element.closest('[inert], [aria-hidden="true"]') === null
}

/** The viewport less the pinned boxes: each takes from the half its centre is in. */
function clearBand(): Span {
  const viewport = window.innerHeight
  const band = { top: 0, bottom: viewport }
  for (const element of Array.from(document.querySelectorAll(PINNED))) {
    if (!isLive(element)) continue
    const { top, bottom, width, height } = element.getBoundingClientRect()
    if (width === 0 || height === 0 || bottom <= 0 || top >= viewport) continue
    if ((top + bottom) / 2 < viewport / 2) band.top = Math.max(band.top, bottom)
    else band.bottom = Math.min(band.bottom, top)
  }
  return band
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
