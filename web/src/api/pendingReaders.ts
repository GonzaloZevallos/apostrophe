/**
 * The wire reader of a pending list: `assertPendingReadable` and `readPendingList`, and the type they
 * return. A leaf: it imports only `domain/units` and `domain/stockUnit`, so `analysis.ts` and
 * `soldReaders.ts` can both read through it without importing each other.
 */

import { hundredthsOfWire } from '../domain/stockUnit'
import { isUnit, type Unit } from '../domain/units'

/** What is still without a cost, one entry per Unit, in the order the caller gives it. */
export type PendingByUnit = readonly { readonly unit: Unit; readonly quantity: number }[]

/** Refuses a pending quantity the front cannot read as one: not a number, not a whole count of
 * hundredths, or below 0. A plain `Error` with no data, so it is never taken for a network or API failure. */
export function assertPendingReadable(quantity: unknown): asserts quantity is number {
  if (typeof quantity !== 'number' || hundredthsOfWire(quantity) === null || quantity < 0) {
    throw new Error('pending quantity is not a readable quantity')
  }
}

/** A pending list as the wire sends it (`list[PendingQuantityOut]`), each quantity read through
 * `assertPendingReadable` and each Unit narrowed by `isUnit`, in the order received: the front never
 * sorts it. Anything else throws a plain `Error` with no data, so the whole read is refused. The one
 * reader of a wire pending list. */
export function readPendingList(wire: unknown): PendingByUnit {
  if (!Array.isArray(wire)) throw new Error('pending list is not a list')
  return wire.map((entry: { unit?: unknown; quantity?: unknown } | null) => {
    assertPendingReadable(entry?.quantity)
    if (!isUnit(entry.unit)) throw new Error('pending entry has an unknown Unit')
    return { unit: entry.unit, quantity: entry.quantity }
  })
}
