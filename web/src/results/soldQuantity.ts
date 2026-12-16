/**
 * The one builder of a Sold text: each amount of a Sold list written by `formatQuantity`, in the list's
 * order, and the bare zero of an empty period. It is the only place that turns `formatQuantity`'s
 * non-breaking space into a plain one, so an all-gram text stays byte-identical to `formatGrams`.
 * Nothing here reads the API: a screen hands it the list and the Business's Product Units.
 */

import { soldZero } from '../copy/common'
import { UNIT_TEXT } from '../copy/units'
import type { Hundredths } from '../domain/stockUnit'
import type { Unit } from '../domain/units'
import { formatQuantity } from '../format/quantity'

/** What sits between two amounts of a Sold text. */
export const SOLD_SEPARATOR = ' · '

const NO_BREAK_SPACE = / /g

export interface SoldEntry {
  readonly unit: Unit
  readonly quantity: Hundredths
}

/**
 * The amounts of a Sold list, one text each, in the list's order and never merged or sorted. A zero
 * entry of a non-empty list is kept. Only an empty list is an empty period: it reads `0` and the Unit's
 * abbreviation when the Business sells in exactly one Unit (`productUnits`), and a bare `0` otherwise.
 */
export function soldText(list: readonly SoldEntry[], productUnits: readonly Unit[]): readonly string[] {
  if (list.length > 0) return list.map((entry) => formatQuantity(entry.quantity, entry.unit).replace(NO_BREAK_SPACE, ' '))
  const [only] = productUnits
  if (productUnits.length === 1 && only !== undefined) return [`${soldZero()} ${UNIT_TEXT[only].abbr()}`]
  return [soldZero()]
}
