/**
 * The trip from Collect to choosing a Customer and back (`docs/product/owes-it.md`): the one pure
 * place that says when Collect may reopen and when the pending reopening is dropped. It imports no
 * React and no router. `NewSaleSheetHost` holds the one state and feeds it events; it closes and
 * opens the Sheets the state asks for, and on the computer asks for the Customer field's focus.
 *
 * - `closing`: Collect is being popped.
 * - `choosing`: the Customer is being chosen: on the phone in the search, on the computer in the
 *   register's Customer field; on both, Create customer may be over it.
 * - `returning`: waiting for the total; `sale` is null until Collect may reopen with it.
 *
 * `seen` is what one render holds. A change of the draft's key (`collectReturnKey`), of the width, or
 * the leave question, drops the trip; so does `abandoned` (the seller did something else in the sale).
 * `creating` says Create customer opened: part of the choosing, but something else once a Customer is chosen.
 * `atRest` is true once the history is back at the sale itself: nothing is opened before that.
 */

import type { CompleteSale } from './newSalePricing'
import type { SaleBarState } from './newSaleView'
import type { DraftState } from './saleDraft'

interface Trip {
  /** `collectReturnKey` of the draft at the tap. */
  key: string
  /** The width at the tap. */
  computer: boolean
}

export type CollectReturn =
  | { kind: 'idle' }
  | ({ kind: 'closing' } & Trip)
  | ({ kind: 'choosing' } & Trip)
  | ({ kind: 'returning'; sale: CompleteSale | null } & Trip)

export type CollectReturnEvent =
  | ({ type: 'tapped' } & Trip)
  /** The phone's search ended, however it did; on the computer, a Customer was picked in the field or
   * Create customer was saved. */
  | { type: 'chose' }
  | { type: 'creating' }
  | { type: 'abandoned' }
  | ({ type: 'seen'; leaving: boolean; atRest: boolean; bar: SaleBarState } & Trip)

export const NO_COLLECT_RETURN: CollectReturn = { kind: 'idle' }

/** What must stay as it was for Collect to reopen. The Customer is not in it: choosing one is the trip's purpose. */
export function collectReturnKey(state: DraftState): string {
  return JSON.stringify([
    state.lines.map((line) => [line.productId, line.quantityText, line.gift, line.specialPrice]),
    state.date,
    state.shipping,
    state.note,
    state.choice,
  ])
}

export function collectReturnStep(state: CollectReturn, event: CollectReturnEvent): CollectReturn {
  if (event.type === 'tapped') return { kind: 'closing', key: event.key, computer: event.computer }
  if (event.type === 'abandoned' || state.kind === 'idle') return NO_COLLECT_RETURN
  if (event.type === 'creating') return state.kind === 'returning' ? NO_COLLECT_RETURN : state
  if (event.type === 'chose') {
    if (state.kind !== 'choosing') return state
    return { kind: 'returning', sale: null, key: state.key, computer: state.computer }
  }
  if (event.leaving || event.key !== state.key || event.computer !== state.computer) return NO_COLLECT_RETURN
  if (!event.atRest || state.kind === 'choosing') return state
  if (state.kind === 'closing') return { ...state, kind: 'choosing' }
  switch (event.bar.kind) {
    case 'total':
      return state.sale === null ? { ...state, sale: event.bar.sale } : state
    case 'counting':
      return state
    case 'count':
    case 'empty':
      return NO_COLLECT_RETURN
    default: {
      const unreachable: never = event.bar
      return unreachable
    }
  }
}
