/**
 * The builders of a Sold text: `soldText` writes each amount of a Sold list with `formatQuantity`, in the
 * list's order, and the zeros of an empty period; `rowQuantityText` writes one Product row's quantity in the
 * row's own Unit. They are the only places that turn `formatQuantity`'s
 * non-breaking space into a plain one, so an all-gram text stays byte-identical to `formatGrams`.
 * Nothing here reads the API: a screen hands it the `Sold` value.
 */

import { soldZero } from '../copy/common'
import { UNIT_TEXT } from '../copy/units'
import type { Sold } from '../domain/sold'
import type { Hundredths } from '../domain/stockUnit'
import type { Unit } from '../domain/units'
import { formatQuantity } from '../format/quantity'

/** What sits between two amounts of a Sold text, after a screen's lead when something follows it, and before a
 * screen's tail when something precedes it; `SoldQuantity` is the only one that writes it. */
export const SOLD_SEPARATOR = ' · '

const NO_BREAK_SPACE = / /g

/**
 * How an empty period is written. `'perUnit'` is Home's: one zero per Unit of `productUnits`. `'collapsed'` is
 * for a cell that has room for a single amount: the zero of the one Unit when there is exactly one, and a bare
 * zero when there are none or several. A non-empty list reads the same in both.
 */
export type SoldZero = 'perUnit' | 'collapsed'

/**
 * The amounts of a `Sold`, one text each, in the list's order and never merged or sorted. A zero
 * entry of a non-empty list is kept. Only an empty list is an empty period, and `zero` says how it reads:
 * one zero per Unit of `sold.productUnits`, in the order received, and nothing at all when the Business has
 * no Unit (`'perUnit'`, the default), or a single amount (`'collapsed'`). The front never filters, sorts or
 * infers a Unit here: the list is the one the server sent.
 */
export function soldText({ byUnit, productUnits }: Sold, zero: SoldZero = 'perUnit'): readonly string[] {
  if (byUnit.length > 0) return byUnit.map((entry) => formatQuantity(entry.quantity, entry.unit).replace(NO_BREAK_SPACE, ' '))
  const [only, ...others] = productUnits
  if (zero === 'collapsed') return [only !== undefined && others.length === 0 ? `${soldZero()} ${UNIT_TEXT[only].abbr()}` : soldZero()]
  return productUnits.map((unit) => `${soldZero()} ${UNIT_TEXT[unit].abbr()}`)
}

/** A Product row's Sold or Given away: `quantity` in the row's own `unit`, a zero too ("0 kg"), with a plain
 * space so a gram figure stays byte-identical to `formatGrams`. The only writer of a row's quantity text. */
export function rowQuantityText(quantity: Hundredths, unit: Unit): string {
  return formatQuantity(quantity, unit).replace(NO_BREAK_SPACE, ' ')
}
