/**
 * Which field of a price entry a refusal code is about, and the messages of those fields.
 * A price has one code for several rules, so the code alone picks the field: a repeated date
 * under "Rige desde", a rule of the amounts under "Precio de lista", a grams or quantity refusal
 * under "Mínimo en gramos". The Bulk minimum is read and refused in the Product's Unit (`null`
 * when it is missing or unknown, never taken as gram), by the same rules for the form and for the
 * server's codes. Kept apart from `PriceFields` so that file exports only components.
 */

import { tooManyDecimalsMessage } from '../../api/amountRefusal'
import type { PricingSettings } from '../../api/pricingSettings'
import { VARIETY_REFUSAL_TEXT, type RefusalCode } from '../../api/refusals'
import { quantityRefusal } from '../../copy/readers/quantityRefusal'
import { unitRefusal } from '../../copy/readers/unitRefusal'
import { MAX_WHOLE_DIGITS } from '../../domain/stockUnit'
import type { Unit } from '../../domain/units'
import type { MoneyFormat } from '../../format/money'
import { parseGrams, parseMoneyInput, type ParseResult } from '../../format/parse'
import { parseQuantityInput, quantityToWire } from '../../format/quantity'
import { GRAMS_INVALID } from '../../copy/stock'
import { VARIETIES_TEXT } from '../../copy/varieties'
import { instanceText } from '../../i18n/instanceText'
import type { Refusal } from '../../i18n/refusalKeys'

export const DUPLICATE_DATE_MESSAGE = VARIETIES_TEXT.yaCargasteUnPrecio
export const PRICE_INVALID_MESSAGE = VARIETIES_TEXT.revisaLosPreciosCargados

export type PriceField = 'effectiveFrom' | 'listPrice' | 'bulkPrice' | 'bulkMinimum' | 'vipPrice' | 'form'
export type PriceErrors = Partial<Record<PriceField, string>>

export interface PriceValues {
  listPrice: string
  bulkPrice: string
  bulkMinimum: string
  vipPrice: string
}

type FieldOfCode = { field: PriceField; message: Refusal | string }

/** A typed Bulk minimum: the string the API takes, or the refusal that goes under its field. */
type BulkMinimumRead = { ok: true; value: string } | { ok: false; message: string }

/** How one Unit reads a typed Bulk minimum and what it says for the server's codes about it. */
interface BulkMinimumRules {
  read: (text: string) => BulkMinimumRead
  invalid: () => string
  tooManyDecimals: () => string
}

/** `parseGrams`, which has no upper bound, refusing also a whole part longer than a quantity may have. */
function parseBoundedGrams(text: string): ParseResult<string> {
  const parsed = parseGrams(text)
  if (!parsed.ok) return parsed
  const [whole = ''] = parsed.value.split('.')
  return whole.replace(/^0+/, '').length > MAX_WHOLE_DIGITS ? { ok: false } : parsed
}

/** A Bulk minimum read as grams are, with one text for every refusal of it. */
function singleRefusalRules(refusal: () => string): BulkMinimumRules {
  return {
    read: (text) => {
      const parsed = parseBoundedGrams(text)
      return parsed.ok ? parsed : { ok: false, message: refusal() }
    },
    invalid: refusal,
    tooManyDecimals: refusal,
  }
}

/** A Bulk minimum in a Unit with its own shared refusals. */
function quantityRules(unit: Unit): BulkMinimumRules {
  // An unreadable text under `positive` always has a text; the fallback only closes the type.
  const invalid = () => quantityRefusal({ kind: 'invalid' }, unit, 'positive') ?? unitRefusal(unit)
  return {
    read: (text) => {
      const parse = parseQuantityInput(text, unit)
      const message = quantityRefusal(parse, unit, 'positive')
      return message === null && parse.kind === 'value'
        ? { ok: true, value: quantityToWire(parse.value) }
        : { ok: false, message: message ?? invalid() }
    },
    invalid,
    tooManyDecimals: () => unitRefusal(unit),
  }
}

/** The Bulk minimum's rules in `unit`: the one place that tells the Units apart. */
function bulkMinimumRules(unit: Unit | null): BulkMinimumRules {
  if (unit === 'gram') return singleRefusalRules(() => GRAMS_INVALID)
  if (unit === null) return singleRefusalRules(() => instanceText('products:priceForm.bulkMinimumInvalidNoUnit'))
  return quantityRules(unit)
}

/** The fields the refusal codes are about; the decimals refusal says what the business's decimals allow. */
function fieldsOfCodes(format: MoneyFormat, unit: Unit | null): Partial<Record<RefusalCode, FieldOfCode>> {
  const bulkMinimum = bulkMinimumRules(unit)
  return {
    'variety.duplicate_effective_date': { field: 'effectiveFrom', message: DUPLICATE_DATE_MESSAGE },
    'variety.price_entry_invalid': { field: 'listPrice', message: PRICE_INVALID_MESSAGE },
    'grams.invalid': { field: 'bulkMinimum', message: bulkMinimum.invalid() },
    'quantity.too_many_decimals': { field: 'bulkMinimum', message: bulkMinimum.tooManyDecimals() },
    'money.too_many_decimals': { field: 'listPrice', message: tooManyDecimalsMessage(format) },
    'variety.vip_price_not_below_list': {
      field: 'vipPrice',
      message: VARIETY_REFUSAL_TEXT['variety.vip_price_not_below_list'] ?? PRICE_INVALID_MESSAGE,
    },
  }
}

export function fieldOfCode(code: string, format: MoneyFormat, unit: Unit | null): FieldOfCode | undefined {
  return (fieldsOfCodes(format, unit) as Record<string, FieldOfCode | undefined>)[code]
}

/** What a refused amount says: the decimals rule when it was typed with too many, the price message otherwise. */
function refusalOf(parsed: { ok: false; tooManyDecimals: boolean } | { ok: true }, format: MoneyFormat): string {
  return !parsed.ok && parsed.tooManyDecimals ? tooManyDecimalsMessage(format) : PRICE_INVALID_MESSAGE
}

/** What a price entry carries besides its date: the amounts that were typed and are in force. */
export interface PriceAmounts {
  list_price: number
  bulk_price: number | undefined
  bulk_minimum: string | undefined
  vip_price: number | undefined
}

export type PriceRead = { ok: true; amounts: PriceAmounts } | { ok: false; errors: PriceErrors }

/** Reads what was typed under the pricing switches: a rule that is off has no field and
 * nothing about it is sent. A bad amount is an error under its field and nothing is read.
 * The Bulk minimum is read in the Product's `unit`. */
export function readPriceValues(
  values: PriceValues,
  settings: PricingSettings,
  format: MoneyFormat,
  unit: Unit | null,
): PriceRead {
  const { listPrice, bulkPrice, bulkMinimum, vipPrice } = values
  const money = parseMoneyInput(listPrice, format)
  const hasBulk = settings.is_bulk_pricing && (bulkPrice.trim() !== '' || bulkMinimum.trim() !== '')
  const hasVip = settings.is_vip_customers && vipPrice.trim() !== ''
  const vipMoney = parseMoneyInput(vipPrice, format)
  const bulkMoney = parseMoneyInput(bulkPrice, format)
  const minimum = hasBulk ? bulkMinimumRules(unit).read(bulkMinimum) : undefined
  const errors: PriceErrors = {}
  if (!money.ok) errors.listPrice = refusalOf(money, format)
  if (hasBulk && !bulkMoney.ok) errors.bulkPrice = refusalOf(bulkMoney, format)
  if (minimum?.ok === false) errors.bulkMinimum = minimum.message
  if (hasVip && !vipMoney.ok) errors.vipPrice = refusalOf(vipMoney, format)
  if (!money.ok || (hasBulk && !bulkMoney.ok) || minimum?.ok === false || (hasVip && !vipMoney.ok)) {
    return { ok: false, errors }
  }
  return {
    ok: true,
    amounts: {
      list_price: money.value,
      bulk_price: hasBulk && bulkMoney.ok ? bulkMoney.value : undefined,
      bulk_minimum: minimum?.value,
      vip_price: hasVip && vipMoney.ok ? vipMoney.value : undefined,
    },
  }
}
