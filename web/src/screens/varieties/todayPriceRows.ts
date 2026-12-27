/** The rows of the "Today's prices" card: label and figure. Pure; every figure goes through the Money formatter. */

import type { TFunction } from 'i18next'
import { listPriceLabel } from '../../copy/readers/priceWithUnit'
import type { MoneyFormatter } from '../../format/money'
import type { Variety } from '../Variedades'

export interface TodayPriceRow {
  label: string
  value: string
}

/**
 * `null` when there is no price today. Otherwise the List row, then the Bulk row only when Bulk
 * pricing is on and the entry has a bulk price (the rule `catalogRow` follows). The Bulk minimum
 * is never a row. Rows are appended here. `unit` is the Product's own, never its stock row's: it
 * names the List row's label.
 */
export function todayPriceRows(
  price: Variety['current_price'],
  unit: unknown,
  bulkOn: boolean,
  money: MoneyFormatter,
  t: TFunction,
): TodayPriceRow[] | null {
  if (price === null) return null
  const rows: TodayPriceRow[] = [
    { label: listPriceLabel(unit, t), value: money.keepTogether(money.money(price.list_price)) },
  ]
  if (bulkOn && price.bulk_price !== null) {
    rows.push({ label: t('common:bulkPrice'), value: money.keepTogether(money.money(price.bulk_price)) })
  }
  return rows
}
