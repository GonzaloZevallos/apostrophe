/**
 * The shipping charged on New sale, one parser for the routed screen and for `newSalePricing.ts`.
 */

import { tooManyDecimalsMessage } from '../api/amountRefusal'
import { SALES_TEXT } from '../copy/sales'
import type { MoneyFormat } from '../format/money'
import { parseMoneyInput } from '../format/parse'

/** Shipping charged: zero or more, unlike `parseMoneyInput`, which rejects zero — `0` is its default
 * and a valid value to save with. Anything else goes through `parseMoneyInput`. */
export function parseShipping(input: string, format: MoneyFormat): number | null {
  if ((format.decimals === 0 ? /^0+$/ : /^0+([,.]0*)?$/).test(input.trim())) return 0
  const parsed = parseMoneyInput(input, format)
  return parsed.ok ? parsed.value : null
}

/** The one definition of a blank shipping text: nothing but whitespace. */
export function isBlankShipping(text: string): boolean {
  return text.trim() === ''
}

/** Why a shipping text cannot be saved, or `null` when it can: a blank (which `pricedSaleOf` prices as 0)
 * and anything `parseShipping` reads are fine. Only `parseShipping` decides readability; `parseMoneyInput`
 * is read only to tell too many decimals apart from every other refusal. */
export function shippingRefusalOf(text: string, format: MoneyFormat): string | null {
  if (isBlankShipping(text) || parseShipping(text, format) !== null) return null
  const refused = parseMoneyInput(text, format)
  return !refused.ok && refused.tooManyDecimals ? tooManyDecimalsMessage(format) : SALES_TEXT.shippingNotNegative
}
