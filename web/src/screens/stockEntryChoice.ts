/**
 * `entryVarietyChoice`: the one pure decision of what the Stock entry's Variety Selector gets.
 * `options` is always the listed Varieties and nothing else; the stored Variety of an edited
 * entry that is no longer listed travels as `selected`, named from the archived list, and is
 * never offered. The archived list only names a stored choice: when it fails the field says so
 * (`failed`) instead of waiting for it, and saving still sends the stored id.
 */

import type { SelectorOption } from '../components/Selector'
import { isUnit, type Unit } from '../domain/units'
import type { Variety } from './Variedades'
import { varietiesByName } from './varieties/varietiesByName'

/** The part of a query this decision reads. */
export interface VarietyList {
  status: 'pending' | 'error' | 'success'
  data: readonly Pick<Variety, 'id' | 'name'>[] | undefined
}

export interface EntryVarietyChoice {
  kind: 'loading' | 'ready' | 'failed'
  options: SelectorOption[]
  selected?: { value: string; label: string }
}

export function entryVarietyChoice(
  entryProductId: number | undefined,
  listed: VarietyList,
  archived: VarietyList,
): EntryVarietyChoice {
  const listedData = listed.data
  if (listedData === undefined) return { kind: 'loading', options: [] }
  const options = varietiesByName(listedData).map((v) => ({
    value: String(v.id),
    label: v.name,
  }))
  if (entryProductId === undefined || listedData.some((v) => v.id === entryProductId)) {
    return { kind: 'ready', options }
  }
  const stored = archived.data?.find((v) => v.id === entryProductId)
  if (stored !== undefined) {
    return { kind: 'ready', options, selected: { value: String(stored.id), label: stored.name } }
  }
  if (archived.status === 'error') return { kind: 'failed', options }
  if (archived.status === 'pending') return { kind: 'loading', options }
  return { kind: 'ready', options }
}

/** The part of a query `quantityUnitOf` reads; `unit` is what the server sent, not yet checked. */
export interface UnitRows {
  status: 'pending' | 'error' | 'success'
  /** Whether the query is reading now (`fetching`), waiting for the network (`paused`) or neither (`idle`: a disabled query is idle). */
  fetchStatus: 'fetching' | 'paused' | 'idle'
  data: readonly { id: number; unit: unknown }[] | undefined
}

/**
 * The Unit a Stock entry's quantity is in. `ready` carries a value that passed `isUnit`; a missing
 * or unknown unit is `notFound`, never gram. `failed` is a query that errored, so the form never
 * saves against a Unit it could not confirm.
 */
export type QuantityUnit =
  | { kind: 'loading' }
  | { kind: 'none' }
  | { kind: 'notFound' }
  | { kind: 'failed' }
  | { kind: 'ready'; unit: Unit }

function readyOrNotFound(unit: unknown): QuantityUnit {
  return isUnit(unit) ? { kind: 'ready', unit } : { kind: 'notFound' }
}

/** A query with nothing left to wait for: it is not reading and not waiting (a disabled one included), or it failed. */
function isSettled(query: UnitRows): boolean {
  return query.fetchStatus === 'idle' || query.status === 'error'
}

/**
 * In order: no Product is `none`; a listed query in error is `failed`; a Product found in the listed
 * rows, or else the archived rows, is `ready` (or `notFound` for a Unit `isUnit` refuses), even while
 * a refetch runs; an archived query in error is `failed`; a Product found in neither while a query is
 * still reading or waiting is `loading`; otherwise `notFound`. A pending query that is idle (disabled)
 * has no rows and nothing to wait for, so it never holds the answer at `loading`.
 */
export function quantityUnitOf(
  productId: number | undefined,
  listed: UnitRows,
  archived: UnitRows,
): QuantityUnit {
  if (productId === undefined) return { kind: 'none' }
  if (listed.status === 'error') return { kind: 'failed' }
  const inListed = listed.data?.find((row) => row.id === productId)
  if (inListed !== undefined) return readyOrNotFound(inListed.unit)
  const inArchived = archived.data?.find((row) => row.id === productId)
  if (inArchived !== undefined) return readyOrNotFound(inArchived.unit)
  if (archived.status === 'error') return { kind: 'failed' }
  if (!isSettled(listed) || !isSettled(archived)) return { kind: 'loading' }
  return { kind: 'notFound' }
}
