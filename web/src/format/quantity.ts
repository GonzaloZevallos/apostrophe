/**
 * A quantity of a Product as text, and text as a quantity, in the Unit it is measured in. Both work
 * on integer hundredths and digit strings, never on a multiplied float, and neither rounds: a stored
 * digit is always shown, and a typed digit the unit does not admit is refused, not cut. The unit's
 * decimals come from `domain/units.ts` and its abbreviation from `copy/units.ts`.
 */

import { UNIT_TEXT } from '../copy/units'
import { hundredthsOfWire, type Hundredths } from '../domain/stockUnit'
import { UNIT_DECIMALS, type Unit } from '../domain/units'

const NO_BREAK_SPACE = ' '
const QUANTITY_RE = /^(-?)(\d+)(?:[.,](\d+))?$/
const MAX_SAFE_DIGITS = String(Number.MAX_SAFE_INTEGER)

export type QuantityParse =
  | { kind: 'empty' }
  | { kind: 'value'; value: Hundredths }
  | { kind: 'invalid' }
  | { kind: 'too_many_decimals'; decimals: 0 | 2 }

/** The one place a number becomes `Hundredths` here. */
function hundredthsOf(value: number): Hundredths {
  return value as Hundredths
}

const WHOLE_FMT = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 })

/** The whole part of a quantity with the locale's thousands separator: the one place that decides it. */
function withThousands(whole: number): string {
  return WHOLE_FMT.format(whole)
}

/**
 * `250` in grams → `"2,5 g"`, `-50` → `"-0,5 g"`: a decimal comma, the whole part grouped by thousands
 * (by `withThousands`, the way `formatGrams` groups it), a non-breaking space and the unit's
 * abbreviation. It shows what is stored, one or
 * two decimals with the trailing zero dropped, so a value the unit does not admit (`250` in `unit`
 * is `"2,5 u"`) is shown as it is and no digit is rounded, truncated or hidden.
 */
export function formatQuantity(hundredths: Hundredths, unit: Unit): string {
  const magnitude = Math.abs(hundredths)
  const whole = withThousands(Math.trunc(magnitude / 100))
  const fraction = String(magnitude % 100)
    .padStart(2, '0')
    .replace(/0$/, '')
  const sign = hundredths < 0 ? '-' : ''
  const figure = fraction === '' || fraction === '0' ? whole : `${whole},${fraction}`
  return `${sign}${figure}${NO_BREAK_SPACE}${UNIT_TEXT[unit].abbr()}`
}

/**
 * A quantity as the API sends it (`hundredthsOfWire`) in `unit`, through `formatQuantity`: the throwing
 * twin of `stock/quantityText.ts`, which answers `null` instead. A figure that
 * cannot be read as hundredths throws `Error('quantity.unchecked')`: the readers in `api/stock.ts`
 * refuse such a figure as an `UnreadableAnswer`, so it is unreachable from a response.
 */
export function checkedQuantityText(quantity: number, unit: Unit): string {
  const hundredths = hundredthsOfWire(quantity)
  if (hundredths === null) throw new Error('quantity.unchecked')
  return formatQuantity(hundredths, unit)
}

/**
 * A list of `{ unit, quantity }` as API numbers (`total_by_unit`) → `"1,5 kg · 3 u"`: each entry
 * through `hundredthsOfWire` and `formatQuantity`, in the caller's order, never merged or sorted.
 * Only an exact zero is left out. `""` is nothing to show; `null` is a figure the API sent that
 * cannot be read as a quantity, so the whole line is refused rather than shown without it.
 */
export function formatQuantityByUnit(list: readonly { unit: Unit; quantity: number }[]): string | null {
  const parts: string[] = []
  for (const entry of list) {
    if (entry.quantity === 0) continue
    const hundredths = hundredthsOfWire(entry.quantity)
    if (hundredths === null) return null
    parts.push(formatQuantity(hundredths, entry.unit))
  }
  return parts.join(' · ')
}

/**
 * What a person typed for a quantity in `unit`: blank is `empty`; an optional minus, digits and at most
 * one `,` or `.` followed by digits is read (the dot is always the decimal); a non-zero digit past the
 * unit's decimals is `too_many_decimals`, trailing zeros are accepted; zero, `-0`, any other shape and a
 * figure that is not a safe integer in hundredths are `invalid`. Nothing is rounded.
 */
export function parseQuantityInput(text: string, unit: Unit): QuantityParse {
  const trimmed = text.trim()
  if (trimmed === '') return { kind: 'empty' }
  const match = QUANTITY_RE.exec(trimmed)
  if (match === null) return { kind: 'invalid' }
  const [, sign = '', whole = '', typedFraction = ''] = match
  const decimals = UNIT_DECIMALS[unit]
  const fraction = typedFraction.replace(/0+$/, '')
  if (fraction.length > decimals) return { kind: 'too_many_decimals', decimals }
  const digits = (whole + fraction.padEnd(2, '0')).replace(/^0+/, '')
  const inRange =
    digits.length < MAX_SAFE_DIGITS.length || (digits.length === MAX_SAFE_DIGITS.length && digits <= MAX_SAFE_DIGITS)
  if (digits === '' || !inRange) return { kind: 'invalid' }
  const magnitude = Number(digits)
  return { kind: 'value', value: hundredthsOf(sign === '-' ? -magnitude : magnitude) }
}

/** The soft keyboard a quantity field asks for: digits only when the unit takes no decimals. */
export function inputModeFor(unit: Unit): 'numeric' | 'decimal' {
  return UNIT_DECIMALS[unit] === 0 ? 'numeric' : 'decimal'
}
