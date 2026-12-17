/**
 * The Sale in progress as a hook: the reducer in `saleDraft.ts` plus bound dispatchers. The
 * initializer runs once per opening, so a later change of `today` changes neither the first date
 * nor `openedOn`; `setDate` reads `today` at call time, so the guard follows the Business's day.
 */

import { useCallback, useMemo, useReducer } from 'react'
import type { PaymentMethod } from '../api/payments'
import { initialDraft, saleDraftReducer, type DraftChoice, type DraftState } from './saleDraft'
import type { LineEdit } from './saleLines'

export interface SaleDraftApi {
  state: DraftState
  /** The Business's today the hook was built with: the one value `setDate` guards with and a date control's `max`. */
  today: string
  addProduct: (productId: number) => void
  /** Stores `text` as the line's quantity exactly as given; the row's − and + write the text `QuantityField`'s `stepQuantity` gives. */
  writeQuantity: (productId: number, text: string, checked: boolean) => void
  /** A save was tried: every line's quantity counts as checked. */
  attemptSave: () => void
  editLine: (productId: number, edit: LineEdit) => void
  removeLine: (productId: number) => void
  chooseCustomer: (customerId: number) => void
  removeCustomer: () => void
  setChoice: (choice: DraftChoice) => void
  proposeMethod: (methodId: PaymentMethod | null) => void
  setDate: (date: string) => void
  setShipping: (text: string) => void
  setNote: (text: string) => void
}

export function useSaleDraft(args: { today: string; customerId?: number | null }): SaleDraftApi {
  const [state, dispatch] = useReducer(saleDraftReducer, args, initialDraft)
  const actions = useMemo(
    () => ({
      addProduct: (productId: number) => dispatch({ type: 'productAdded', productId }),
      writeQuantity: (productId: number, text: string, checked: boolean) =>
        dispatch({ type: 'quantityWritten', productId, text, checked }),
      attemptSave: () => dispatch({ type: 'saveAttempted' }),
      editLine: (productId: number, edit: LineEdit) => dispatch({ type: 'lineEdited', productId, edit }),
      removeLine: (productId: number) => dispatch({ type: 'lineRemoved', productId }),
      chooseCustomer: (customerId: number) => dispatch({ type: 'customerChosen', customerId }),
      removeCustomer: () => dispatch({ type: 'customerRemoved' }),
      setChoice: (choice: DraftChoice) => dispatch({ type: 'choiceSet', choice }),
      proposeMethod: (methodId: PaymentMethod | null) => dispatch({ type: 'proposalArrived', methodId }),
      setShipping: (text: string) => dispatch({ type: 'shippingSet', text }),
      setNote: (text: string) => dispatch({ type: 'noteSet', text }),
    }),
    [],
  )
  const { today } = args
  const setDate = useCallback(
    (date: string) => dispatch({ type: 'dateSet', date, today }),
    [today],
  )
  return { state, today, ...actions, setDate }
}
