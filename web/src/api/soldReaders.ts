/**
 * The wire readers of the Sold figures: a Sold list, a Business's Product Units and a row's Unit. Each
 * refuses the whole reading, with a plain `Error` that carries no data, on the path `assertPendingReadable`
 * already refuses by: never a partial list, a default Unit or a clamped quantity. It is a reader beside
 * `pendingReaders.ts`, over which it reads, and imports neither `analysis.ts` nor `panel.ts`.
 */

import { isUnit, type Unit } from '../domain/units'
import { readPendingList, type PendingByUnit } from './pendingReaders'

/** `quantity_sold_by_unit` as the wire sends it: every quantity readable and not negative, every Unit one
 * of the seven, in the order received. An empty list is an empty period. */
export function readSoldByUnit(wire: unknown): PendingByUnit {
  return readPendingList(wire)
}

/** `product_units`: the distinct Units the Business's Products are measured in, in the order received. */
export function readProductUnits(wire: unknown): readonly Unit[] {
  if (!Array.isArray(wire)) throw new Error('product units are not a list')
  const units: Unit[] = []
  for (const entry of wire as unknown[]) {
    if (!isUnit(entry)) throw new Error('product units have an unknown Unit')
    if (units.includes(entry)) throw new Error('product units repeat a Unit')
    units.push(entry)
  }
  return units
}

/** A row's own `unit`: one of the seven, never defaulted. */
export function readRowUnit(wire: unknown): Unit {
  if (!isUnit(wire)) throw new Error('row has an unknown Unit')
  return wire
}
