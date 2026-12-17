/**
 * The two sentences of a Product's screens that carry a quantity of its own Unit: the archive
 * confirmation's first sentence and the Bulk line of a price row. Pure. Every figure goes through
 * `quantityText`, which is `null` for a Unit outside the seven or an unreadable figure; then the
 * sentence says it without a number or an abbreviation. Nothing defaults to gram.
 */

import { OUT_OF_DATE_JOINER } from '../../copy/pinnedCatalog'
import { VARIETIES_TEXT } from '../../copy/varieties'
import type { MoneyFormatter } from '../../format/money'
import { quantityText } from '../../stock/quantityText'
import type { PriceRow } from './PriceRows'

/** The detail line of the archive confirmation, from the Product's stock row (`null` while it is not there). */
export function archiveDetail(stock: { quantity: unknown; unit: unknown } | null): string {
  const tail = VARIETIES_TEXT.dejanDeVerseEn
  if (stock === null || typeof stock.quantity !== 'number' || Number.isNaN(stock.quantity) || stock.quantity === 0) return VARIETIES_TEXT.siLaArchivas0(tail)
  const { quantity, unit } = stock
  if (quantity > 0) {
    const text = quantityText(quantity, unit)
    return text === null ? VARIETIES_TEXT.stillHasStock(tail) : VARIETIES_TEXT.teQuedan0Si(text, tail)
  }
  const text = quantityText(-quantity, unit)
  return text === null ? VARIETIES_TEXT.hasShortfall(tail) : VARIETIES_TEXT.tieneUnFaltanteDe(text, tail)
}

/** The Bulk line of a price row, or `null` when the row has no Bulk price or no Bulk minimum. */
export function bulkLineText(entry: PriceRow, unit: unknown, money: MoneyFormatter): string | null {
  if (entry.bulk_price === null || entry.bulk_minimum === null) return null
  const price = money.keepTogether(money.money(entry.bulk_price))
  const minimum = quantityText(entry.bulk_minimum, unit)
  if (minimum === null) return VARIETIES_TEXT.bulkPriceLabel + price
  return VARIETIES_TEXT.desde + minimum + OUT_OF_DATE_JOINER + price
}
