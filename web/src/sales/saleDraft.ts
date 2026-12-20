/**
 * The Sale in progress (`docs/product/sale-in-progress.md`): every rule of the sale being built in
 * New sale, as a pure reducer so a unit test drives each one with no rendering. A line keeps the
 * quantity text exactly as the seller typed or stepped it; it is parsed, refused and stepped only in
 * `saleLines.ts`, in the Unit of its Product. No money is computed here: every figure comes from
 * `pricing.ts`.
 */

import type { PaymentMethod } from '../api/payments'
import { isIsoDate, maxSaleDate } from '../format/dates'
import type { MoneyFormat } from '../format/money'
import { formatMoneyInput } from '../format/parse'
import type { PaymentChoice } from './pricing'
import { newSaveKey } from './saveKey'
import { isSpecialPrice, type LineEdit } from './saleLines'

export { isSpecialPrice }

export type DraftChoice = { kind: 'unset' } | PaymentChoice

export interface DraftLine {
  productId: number
  /** The quantity exactly as typed or stepped: never trimmed, rounded or reformatted. */
  quantityText: string
  /** Whether the seller has confirmed the quantity: set by a save attempt, a line edit, or a write the
   * field marks checked (its blur, or a step taken after one); cleared by a typed write. Only stored
   * here; no screen reads it yet. */
  quantityChecked: boolean
  gift: boolean
  /** The line's typed total, already parsed; never together with `gift`. */
  specialPrice: number | null
}

/** The only place a default line is built: one, unchecked, not a Gift, no Special price. */
export function draftLineOf(productId: number): DraftLine {
  return { productId, quantityText: '1', quantityChecked: false, gift: false, specialPrice: null }
}

export interface DraftState {
  customerId: number | null
  lines: DraftLine[]
  /** The sale's own date, editable. */
  date: string
  /** The day New sale was opened: set once, never changed by an action; the only date the
   * suggestions read is keyed on. */
  openedOn: string
  /** Shipping charged and Note, held as typed. */
  shipping: string
  note: string
  proposedMethodId: PaymentMethod | null
  choice: DraftChoice
  /** The Save key of this Sale in progress: set only by `initialDraft`, never by an action. Any future
   * in-place reset of the draft must go through `initialDraft`, so a new Sale gets a new key. */
  readonly saveKey: string
}

/** How a draft opens: the Business's today, an opening Customer, and the Shipping charged text
 * (`'0'` unless the opening says otherwise). */
export interface DraftOpening {
  today: string
  customerId?: number | null
  shipping?: string
}

export function initialDraft({ today, customerId = null, shipping = '0' }: DraftOpening): DraftState {
  return {
    customerId,
    lines: [],
    date: today,
    openedOn: today,
    shipping,
    note: '',
    proposedMethodId: null,
    choice: { kind: 'unset' },
    saveKey: newSaveKey(),
  }
}

/** What the line detail holds as typed. Only `lineBufferOf` seeds it and only `lineBufferWith`
 * changes it, so Gift and a Special price text never hold together. */
export interface LineBuffer {
  quantityText: string
  gift: boolean
  specialText: string
}

/** One change to the buffer: a typed quantity, a typed Special price, or the Gift control. */
export type LineBufferChange = { quantityText: string } | { specialText: string } | { gift: boolean }

/** The buffer a line starts from: the quantity text as stored, the Special price as the amount
 * field prefills it (blank when there is none). */
export function lineBufferOf(line: DraftLine, format: MoneyFormat): LineBuffer {
  return {
    quantityText: line.quantityText,
    gift: line.gift,
    specialText: line.specialPrice === null ? '' : formatMoneyInput(line.specialPrice, format),
  }
}

/** The one way the buffer changes: Gift on empties the Special price text, a non-blank Special
 * price text turns Gift off, and a quantity edit leaves both as they are. */
export function lineBufferWith(buffer: LineBuffer, change: LineBufferChange): LineBuffer {
  if ('quantityText' in change) return { ...buffer, quantityText: change.quantityText }
  if ('gift' in change) return { ...buffer, gift: change.gift, specialText: change.gift ? '' : buffer.specialText }
  const gift = change.specialText.trim() === '' ? buffer.gift : false
  return { ...buffer, gift, specialText: change.specialText }
}

/** What counts as the sale's payment: the seller's own pick as it is, and for unset the proposal
 * only when it is one of the offered Payment methods (`null` until that list has arrived). */
export function effectiveChoice(
  choice: DraftChoice,
  proposedMethodId: PaymentMethod | null,
  offeredMethodIds: readonly number[] | null,
): PaymentChoice | null {
  if (choice.kind !== 'unset') return choice
  if (proposedMethodId === null || offeredMethodIds === null) return null
  return offeredMethodIds.includes(proposedMethodId)
    ? { kind: 'paid', payment_method_id: proposedMethodId }
    : null
}

export function isDirty(state: DraftState): boolean {
  return state.lines.length > 0
}

export type DraftAction =
  | { type: 'productAdded'; productId: number }
  | { type: 'quantityWritten'; productId: number; text: string; checked: boolean }
  | { type: 'saveAttempted' }
  | { type: 'customerChosen'; customerId: number }
  | { type: 'customerRemoved' }
  | { type: 'choiceSet'; choice: DraftChoice }
  | { type: 'proposalArrived'; methodId: PaymentMethod | null }
  | { type: 'lineEdited'; productId: number; edit: LineEdit }
  | { type: 'lineRemoved'; productId: number }
  | { type: 'dateSet'; date: string; today: string }
  | { type: 'shippingSet'; text: string }
  | { type: 'noteSet'; text: string }

export function saleDraftReducer(state: DraftState, action: DraftAction): DraftState {
  switch (action.type) {
    case 'productAdded':
      // The row's + is the only way to raise a quantity: a Product already on the sale is left as it is.
      return state.lines.some((line) => line.productId === action.productId)
        ? state
        : { ...state, lines: [...state.lines, draftLineOf(action.productId)] }
    case 'quantityWritten':
      if (!state.lines.some((line) => line.productId === action.productId)) return state
      return {
        ...state,
        lines: state.lines.map((line) =>
          line.productId === action.productId ? { ...line, quantityText: action.text, quantityChecked: action.checked } : line,
        ),
      }
    case 'saveAttempted':
      return { ...state, lines: state.lines.map((line) => ({ ...line, quantityChecked: true })) }
    case 'customerChosen':
      return { ...state, customerId: action.customerId }
    case 'customerRemoved':
      // Owing stays: resetting it would turn the proposal into a Payment nobody chose.
      return { ...state, customerId: null }
    case 'choiceSet':
      return { ...state, choice: action.choice }
    case 'proposalArrived':
      return { ...state, proposedMethodId: action.methodId }
    case 'lineEdited': {
      const { edit } = action
      if (!state.lines.some((line) => line.productId === action.productId)) return state
      if (edit.gift && edit.specialPrice !== null) return state
      if (edit.specialPrice !== null && !isSpecialPrice(edit.specialPrice)) return state
      return {
        ...state,
        lines: state.lines.map((line) =>
          line.productId === action.productId
            ? {
                ...line,
                quantityText: edit.quantityText,
                quantityChecked: true,
                gift: edit.gift,
                specialPrice: edit.specialPrice,
              }
            : line,
        ),
      }
    }
    case 'lineRemoved':
      return state.lines.some((line) => line.productId === action.productId)
        ? { ...state, lines: state.lines.filter((line) => line.productId !== action.productId) }
        : state
    case 'dateSet':
      // Both sides are zero-padded YYYY-MM-DD, so comparing the strings compares the days.
      return isIsoDate(action.date) && action.date <= maxSaleDate(action.today)
        ? { ...state, date: action.date }
        : state
    case 'shippingSet':
      return { ...state, shipping: action.text }
    case 'noteSet':
      return { ...state, note: action.text }
  }
}
