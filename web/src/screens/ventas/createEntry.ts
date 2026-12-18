/**
 * What New sale's host has stacked over the sale, and the one pure decision about Create customer's entry
 * (`createEntryOf`). The guard's floor, the stale-save token and the way the entry closes come only from
 * here, never from the viewport: a Create opened on the phone keeps its level-2 rules after a resize to the
 * computer, and one opened on the computer keeps its level-1 rules after a resize to the phone.
 * Only `NewSaleSheetHost` imports this module.
 */

import type { CustomerPrefill } from '../../sales/customerSearch'

/** Create customer's own entry on the phone: a sheet-only back below it closes the form. */
export const CREATE_CUSTOMER_FLOOR = 2

export type Over =
  | { kind: 'none' }
  /** `creating`: the Create form is the sheet over the search; `token` names that opening; `saved`: it saved while open. */
  | { kind: 'customer'; creating: boolean; saved: boolean; token: number }
  /** The computer's Create customer: the first Sheet over the register; same `token` and `saved` meaning. */
  | { kind: 'create'; prefill: CustomerPrefill; token: number; saved: boolean }
  /** `opened.total` is the goods total (`sale.totals.goods`, no shipping) at the tap that opened Collect. */
  | { kind: 'collect'; opened: { date: string; total: number } }
  | { kind: 'line'; productId: number }

export interface CreateEntry {
  /** The history depth of the Create form's own entry. */
  floor: number
  token: number
  saved: boolean
  /** `'one'`: `sheet.close()`; `'all'`: `closeAll()` (the phone's search and form together). */
  close: 'one' | 'all'
}

/** The Create customer entry `over` holds, or null when it holds none. */
export function createEntryOf(over: Over): CreateEntry | null {
  if (over.kind === 'create') return { floor: 1, token: over.token, saved: over.saved, close: 'one' }
  if (over.kind === 'customer' && over.creating) {
    return { floor: CREATE_CUSTOMER_FLOOR, token: over.token, saved: over.saved, close: 'all' }
  }
  return null
}
