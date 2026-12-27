/**
 * The "Antes de borrar" confirmation wording for a price entry (`varieties.md`,
 * "Deleting an entry"): what takes the deleted entry's place, worked out from its
 * position in the chronological history alone — never from "today" — so deleting an
 * old entry or the one in force today reads the same way. The copy never mentions
 * sales (ADR-0003).
 */

import { returnNotice } from '../copy/readers/priceWithUnit'
import { formatDateShort } from '../format/dates'
import type { MoneyFormatter } from '../format/money'
import { NO_PRICE_TODAY } from './Variedades'
import type { TFunction } from 'i18next'

export interface HistoryEntry {
  id: number
  effective_from: string
  list_price: number
}

/**
 * The caller passes its `t`, so the wording is resolved on its render and follows a language switch,
 * and the Product's Unit, which the price that applies again is written in.
 */
export function deleteNotice(
  history: readonly HistoryEntry[],
  entryId: number,
  t: TFunction,
  money: MoneyFormatter,
  unit: unknown,
): string {
  const chronological = [...history].sort((a, b) => (a.effective_from < b.effective_from ? -1 : 1))
  const index = chronological.findIndex((entry) => entry.id === entryId)
  const earlier = index > 0 ? chronological[index - 1] : undefined
  if (earlier !== undefined) {
    return returnNotice(money.money(earlier.list_price), formatDateShort(earlier.effective_from), unit, t)
  }
  const next = chronological[index + 1]
  if (next !== undefined) {
    return t('common:noPriceBefore', { date: formatDateShort(next.effective_from) })
  }
  return NO_PRICE_TODAY
}
