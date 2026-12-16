/**
 * The wire readers of the Sold figures: a Sold list, a Business's Product Units and a row's Unit. Each
 * refuses the whole reading, with a plain `Error` that names the rule broken and carries no data: never a
 * partial list, a default Unit or a clamped quantity. It imports neither `analysis.ts` nor `panel.ts`.
 */

import type { Sold, SoldEntry } from '../domain/sold'
import { hundredthsOfWire } from '../domain/stockUnit'
import { isUnit, type Unit } from '../domain/units'

/** `quantity_sold_by_unit` as the wire sends it: every quantity readable and not negative, branded as
 * hundredths (a zero is kept), every Unit one of the seven, in the order received. An empty list is an
 * empty period. */
export function readSoldByUnit(wire: unknown): readonly SoldEntry[] {
  if (!Array.isArray(wire)) throw new Error('sold list is not a list')
  const entries: SoldEntry[] = []
  for (const entry of wire as ({ unit?: unknown; quantity?: unknown } | null)[]) {
    const quantity = entry?.quantity
    const hundredths = typeof quantity === 'number' ? hundredthsOfWire(quantity) : null
    if (typeof quantity !== 'number' || hundredths === null || quantity < 0) {
      throw new Error('sold quantity is not a readable quantity')
    }
    const unit = entry?.unit
    if (!isUnit(unit)) throw new Error('sold entry has an unknown Unit')
    entries.push({ unit, quantity: hundredths })
  }
  return entries
}

/** A period's Sold as the wire sends it: its list and the Business's `product_units`, both refused whole. */
export function readSold(wireList: unknown, productUnits: unknown): Sold {
  return { byUnit: readSoldByUnit(wireList), productUnits: readProductUnits(productUnits) }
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
