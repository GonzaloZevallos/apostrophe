/**
 * A quantity the API sent, as text in its Product's Unit: `1.25` in `kilogram` is `"1,25 kg"`. A pure
 * formatter: it judges neither the sign nor zero, and it never falls back to grams or guesses a Unit.
 * It is `null` when the Unit is not one of the seven or the value is not a number that fits the
 * hundredths grid, so the caller shows its own "can't be shown" text instead of a wrong figure.
 */

import { hundredthsOfWire } from '../domain/stockUnit'
import { isUnit } from '../domain/units'
import { formatQuantity } from '../format/quantity'

export function quantityText(value: unknown, unit: unknown): string | null {
  if (!isUnit(unit)) return null
  if (typeof value !== 'number') return null
  const hundredths = hundredthsOfWire(value)
  if (hundredths === null) return null
  return formatQuantity(hundredths, unit)
}
