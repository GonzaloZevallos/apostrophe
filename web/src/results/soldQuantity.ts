/**
 * The one builder of a Sold text: each amount of a Sold list written by `formatQuantity`, in the list's
 * order, and the zeros of an empty period. It is the only place that turns `formatQuantity`'s
 * non-breaking space into a plain one, so an all-gram text stays byte-identical to `formatGrams`.
 * Nothing here reads the API: a screen hands it the `Sold` value.
 */

import { soldZero } from '../copy/common'
import { UNIT_TEXT } from '../copy/units'
import type { Sold } from '../domain/sold'
import { formatQuantity } from '../format/quantity'

/** What sits between two amounts of a Sold text, and between a screen's lead and the first amount; `SoldQuantity` is the only one that writes it. */
export const SOLD_SEPARATOR = ' · '

const NO_BREAK_SPACE = / /g

/**
 * The amounts of a `Sold`, one text each, in the list's order and never merged or sorted. A zero
 * entry of a non-empty list is kept. Only an empty list is an empty period: it reads one zero per Unit
 * of `sold.productUnits`, in the order received, and nothing at all when the Business has no Unit. The
 * front never filters, sorts or infers a Unit here: the list is the one the server sent.
 */
export function soldText({ byUnit, productUnits }: Sold): readonly string[] {
  if (byUnit.length > 0) return byUnit.map((entry) => formatQuantity(entry.quantity, entry.unit).replace(NO_BREAK_SPACE, ' '))
  return productUnits.map((unit) => `${soldZero()} ${UNIT_TEXT[unit].abbr()}`)
}
