/**
 * The state of the Sales list, decided in one place so the header and the list below it can never
 * disagree. Pure: it reads a range and the few fields of a query it is given, never a clock or a
 * component. An unusable range (a blank date, or a start after the end) is decided before any query
 * flag, so it is never loading, failed or empty.
 */

import { NetworkError } from '../../api/client'
import type { Sale } from '../../api/sales'
import type { DateRange } from '../../format/dates'

export type SalesView =
  | { kind: 'unusable' }
  | { kind: 'loading' }
  | { kind: 'failed'; offline: boolean }
  | { kind: 'empty' }
  | { kind: 'loaded'; sales: Sale[] }

export interface SalesQueryState {
  isPending: boolean
  isError: boolean
  error: unknown
  data: Sale[] | undefined
}

/** True when both dates are filled in and the start is not after the end (ISO dates compare as text). */
export function usableRange(range: DateRange): boolean {
  return range.start !== '' && range.end !== '' && range.start <= range.end
}

export function salesView(usable: boolean, q: SalesQueryState): SalesView {
  if (!usable) return { kind: 'unusable' }
  if (q.isError) return { kind: 'failed', offline: q.error instanceof NetworkError }
  if (q.isPending || q.data === undefined) return { kind: 'loading' }
  if (q.data.length === 0) return { kind: 'empty' }
  return { kind: 'loaded', sales: q.data }
}
