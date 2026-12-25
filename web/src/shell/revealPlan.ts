/**
 * The geometry of showing a row that has just been saved (ADR-0069): where the page has to be for
 * the row to sit in the band nothing covers. Pure: `revealTarget.ts` measures, `ScrollSync`
 * scrolls.
 */

/** A vertical stretch of the viewport, in viewport coordinates. */
export interface Span {
  top: number
  bottom: number
}

/** The offset that shows the row, or `stay` when the band already holds all of it. */
export function revealOffset({ row, band, y, maxY }: { row: Span; band: Span; y: number; maxY: number }): number | 'stay' {
  if (row.top >= band.top && row.bottom <= band.bottom) return 'stay'
  // A row the band cannot hold starts at its top; a crossed band is one of those.
  const offset =
    band.bottom - band.top < row.bottom - row.top
      ? y + row.top - band.top
      : y + (row.top + row.bottom) / 2 - (band.top + band.bottom) / 2
  return Math.max(0, Math.min(offset, maxY))
}
