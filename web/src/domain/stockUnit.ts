/**
 * The one unit stock is counted in (grams) and the quantity rules that go with it:
 * typed text becomes integer hundredths of a gram and back, working on digit strings
 * and integers — never by multiplying a parsed float.
 */

import type { Unit } from './units'

/** Integer hundredths of the stock unit (`350` is 3,5 g). Made only by `gramsToHundredths`,
 * `hundredthsOfWire`, `quantityFromHundredths`, `safeHundredths` and `format/quantity`'s parser, through `hundredthsOf`. */
export type Hundredths = number & { readonly brand: 'Hundredths' }

/** The stock unit: the Unit it is counted in (its label is that Unit's abbreviation) and how many decimals a quantity keeps. */
export const STOCK_UNIT: { readonly unit: Unit; readonly decimals: 2 } = {
  unit: 'gram',
  decimals: 2,
}

const HUNDREDTHS_PER_UNIT = 10 ** STOCK_UNIT.decimals
const QUANTITY_RE = /^(-?)(\d+)(?:[.,](\d{1,2}))?$/
const MAX_SAFE_DIGITS = String(Number.MAX_SAFE_INTEGER)

/** The one place a number becomes `Hundredths`. */
function hundredthsOf(value: number): Hundredths {
  return value as Hundredths
}

/** One whole unit of stock (one gram), derived once from the unit's decimals. */
export const ONE_UNIT: Hundredths = hundredthsOf(HUNDREDTHS_PER_UNIT)

/** The most whole digits a quantity may have: the one place the limit is written. The parser's digit
 * count, the step's ceiling and the New sale line's cap all derive from it. */
export const MAX_WHOLE_DIGITS = 13

/** The first quantity past the limit, in hundredths: 10^`MAX_WHOLE_DIGITS` whole units. A quantity is
 * accepted only below it, and a step up that would reach it is disabled. A safe integer. */
export const QUANTITY_CEILING_HUNDREDTHS = 10 ** MAX_WHOLE_DIGITS * HUNDREDTHS_PER_UNIT

/** `value` as a quantity, or `null` when it is not a non-zero safe integer: the arithmetic of a
 * step goes through here, so no step can produce `0`, `NaN` or a figure past the safe range. */
export function quantityFromHundredths(value: number): Hundredths | null {
  return Number.isSafeInteger(value) && value !== 0 ? hundredthsOf(value) : null
}

/** `value` as a quantity, zero included, or `null` when it is not a safe integer: where a step may land
 * on 0 (`1 - 1`), which `quantityFromHundredths` refuses. */
export function safeHundredths(value: number): Hundredths | null {
  return Number.isSafeInteger(value) ? hundredthsOf(value) : null
}

/** Digits of `text` as hundredths: the whole part joined to the fraction padded to two digits,
 * leading zeros stripped, the sign put back on the integer. `null` for any other shape. A figure
 * beyond a safe integer comes back as `inRange: false` (and is never a quantity). */
function hundredthsDigits(text: string): { value: number; inRange: boolean } | null {
  const match = QUANTITY_RE.exec(text)
  if (match === null) return null
  const [, sign = '', whole = '', fraction = ''] = match
  const digits = (whole + fraction.padEnd(2, '0')).replace(/^0+/, '')
  const inRange =
    digits.length < MAX_SAFE_DIGITS.length ||
    (digits.length === MAX_SAFE_DIGITS.length && digits <= MAX_SAFE_DIGITS)
  const magnitude = digits === '' ? 0 : Number(digits)
  return { value: sign === '-' && magnitude !== 0 ? -magnitude : magnitude, inRange }
}

/** `"11.5"` or `"11,5"` → `1150`; `"-3,5"` → `-350`. Assumes `parseSignedGrams`'s own shape:
 * an optional minus, digits, at most one separator and at most two decimal digits. Anything else
 * gives `NaN`, which no consumer accepts as a quantity. */
export function gramsToHundredths(text: string): Hundredths {
  const parsed = hundredthsDigits(text)
  return hundredthsOf(parsed === null ? Number.NaN : parsed.value)
}

/** A quantity the API sent as a JSON number, as hundredths: its shortest decimal text is read as
 * digits, never multiplied, so no float error can enter. `null` for a value that is not finite, is
 * written in exponent form, has more than two decimals or is past the safe range. */
export function hundredthsOfWire(quantity: number): Hundredths | null {
  if (!Number.isFinite(quantity)) return null
  const parsed = hundredthsDigits(String(quantity))
  if (parsed === null || !parsed.inRange) return null
  return hundredthsOf(parsed.value)
}
