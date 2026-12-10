/**
 * The five views of the Sales tab and the range each one asks for. A Growable set: it is never
 * declared in `fixedSets.ts`. Pure: every range comes from the `today` it is given through
 * `format/dates.ts`, never from the browser's clock.
 */

import { monthRange, todayRange, weekRange, type DateRange } from '../../format/dates'

export type SalesViewKind = 'today' | 'week' | 'month' | 'dates' | 'unpaid'

export const SALES_VIEW_KINDS: readonly SalesViewKind[] = ['today', 'week', 'month', 'dates', 'unpaid']

/** What a pick reports: the view and the two dates the list is read between. */
export interface SalesViewChoice {
  kind: SalesViewKind
  date_from: string
  date_to: string
}

/** The range of `kind` on `today`. `dates` is the range the person entered (the month until they enter one). */
export function rangeFor(
  kind: SalesViewKind,
  today: string,
  dates: DateRange | null,
): { date_from: string; date_to: string } {
  const range = kind === 'week' ? weekRange(today) : kind === 'month' ? monthRange(today) : kind === 'dates' ? (dates ?? monthRange(today)) : todayRange(today)
  return { date_from: range.start, date_to: range.end }
}
