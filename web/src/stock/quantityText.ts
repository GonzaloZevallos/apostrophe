/**
 * A quantity the API sent, as text in its Product's Unit: `1.25` in `kilogram` is `"1,25 kg"`. A pure
 * formatter: it judges neither the sign nor zero, and it never falls back to grams or guesses a Unit.
 * It is `null` when the Unit is not one of the seven or the value is not a number that fits the
 * hundredths grid, so the caller shows its own "can't be shown" text instead of a wrong figure.
 */

import { hundredthsOfWire } from '../domain/stockUnit'
import { isUnit, type Unit } from '../domain/units'
import { formatQuantity, formatQuantityByUnit } from '../format/quantity'

export function quantityText(value: unknown, unit: unknown): string | null {
  if (!isUnit(unit)) return null
  if (typeof value !== 'number') return null
  const hundredths = hundredthsOfWire(value)
  if (hundredths === null) return null
  return formatQuantity(hundredths, unit)
}

/**
 * The total of a withdrawal's lines as text, one figure per Unit in the server's order (never sorted):
 * `[{unit: 'unit', quantity: 3}, {unit: 'kilogram', quantity: 2}]` is `"3 u · 2 kg"`. It is `null` when
 * the list is not an array, an entry is not an object, an entry's Unit is not one of the seven or its
 * quantity is not a number on the hundredths grid: never a partial total. A zero entry is skipped, so an
 * all-zero list is `null` on purpose: the server never sends a withdrawal line of 0 or less.
 */
export function totalText(list: unknown): string | null {
  if (!Array.isArray(list)) return null
  const entries: readonly unknown[] = list
  const narrowed: { unit: Unit; quantity: number }[] = []
  for (const entry of entries) {
    if (typeof entry !== 'object' || entry === null) return null
    const unit: unknown = Reflect.get(entry, 'unit')
    const quantity: unknown = Reflect.get(entry, 'quantity')
    if (!isUnit(unit) || typeof quantity !== 'number') return null
    narrowed.push({ unit, quantity })
  }
  const text = formatQuantityByUnit(narrowed)
  return text === null || text === '' ? null : text
}
