/**
 * The one builder of a Sold text: each amount of a Sold list written by `formatQuantity`, in the list's
 * order, and the bare zero of an empty period. It is the only place that turns `formatQuantity`'s
 * non-breaking space into a plain one, so an all-gram text stays byte-identical to `formatGrams`.
 * Nothing here reads the API: a screen hands it the `Sold` value.
 */

import { soldZero } from '../copy/common'
import { UNIT_TEXT } from '../copy/units'
import type { Sold } from '../domain/sold'
import { formatQuantity } from '../format/quantity'

/** What sits between two amounts of a Sold text. */
export const SOLD_SEPARATOR = ' · '

const NO_BREAK_SPACE = / /g

/**
 * The amounts of a `Sold`, one text each, in the list's order and never merged or sorted. A zero
 * entry of a non-empty list is kept. Only an empty list is an empty period: it reads `0` and the Unit's
 * abbreviation when the Business sells in exactly one Unit (`sold.productUnits`), and a bare `0` otherwise.
 */
export function soldText({ byUnit, productUnits }: Sold): readonly string[] {
  if (byUnit.length > 0) return byUnit.map((entry) => formatQuantity(entry.quantity, entry.unit).replace(NO_BREAK_SPACE, ' '))
  const [only] = productUnits
  if (productUnits.length === 1 && only !== undefined) return [`${soldZero()} ${UNIT_TEXT[only].abbr()}`]
  return [soldZero()]
}
