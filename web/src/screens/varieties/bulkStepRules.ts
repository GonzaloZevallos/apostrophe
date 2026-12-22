/**
 * The rules of the price form's Bulk step rows (`docs/product/bulk-steps.md`). A refusal's `row`
 * is its 1-based number on screen, blank rows counted. A message is in the language of the moment
 * of the call, so it must not be cached across a language switch. Nothing here sorts.
 */

import type { Unit } from '../../domain/units'
import type { MoneyFormat } from '../../format/money'
import { amountReason, parseGrams, parseMoneyInput } from '../../format/parse'
import { parseQuantityInput } from '../../format/quantity'
import { instanceText } from '../../i18n/instanceText'

/** A row as typed. */
export type BulkStepRow = { readonly minimum: string; readonly price: string }

/** A step to send: `minimum` is the decimal string the API takes. */
export type BulkStep = { price: number; minimum: string }

export type BulkStepRefusal = { row: number; message: string }

export type BulkStepsRead = { ok: true; steps: BulkStep[] } | { ok: false; refusals: BulkStepRefusal[] }

export type BulkStepsContext = { listPrice: number | null; unit: Unit; money: MoneyFormat }

type Kind =
  | 'incomplete'
  | 'minimumInvalid'
  | 'priceInvalid'
  | 'minimumDecimals'
  | 'priceDecimals'

/** The faults of a single field, in the order they are told: the first that a row holds wins. */
const FIELD_FAULTS = ['minimumInvalid', 'priceInvalid', 'minimumDecimals', 'priceDecimals'] as const
type FieldFault = (typeof FIELD_FAULTS)[number]

/** A typed field: its value, the rule it breaks, or `null` when it is blank. */
type Field<T> = { ok: true; value: T } | { ok: false; fault: FieldFault } | null

type Minimum = { wire: string }

/** A row that is not completely blank, with its number on screen. */
type FilledRow = { row: number; minimum: Field<Minimum>; price: Field<number> }

const MAX_BULK_STEPS = 5
const NONZERO_DIGIT = /[1-9]/

const faulty = (fault: FieldFault) => ({ ok: false, fault }) as const

const blankRow = (): BulkStepRow => ({ minimum: '', price: '' })

/** A field of only spaces is blank. */
function isBlank(row: BulkStepRow): boolean {
  return row.minimum.trim() === '' && row.price.trim() === ''
}

/** The rows plus one blank row; unchanged when the list is full. */
export function addBulkStep(rows: readonly BulkStepRow[]): readonly BulkStepRow[] {
  return rows.length >= MAX_BULK_STEPS ? rows : [...rows, blankRow()]
}

/** The rows without the one at `index`; removing the only row leaves one blank row. */
export function removeBulkStep(rows: readonly BulkStepRow[], index: number): readonly BulkStepRow[] {
  const rest = rows.filter((_row, at) => at !== index)
  return rest.length === 0 ? [blankRow()] : rest
}

/** Whether the list differs from a single blank row. */
export function bulkStepsChanged(rows: readonly BulkStepRow[]): boolean {
  return rows.length !== 1 || !rows.every(isBlank)
}

function readMinimum(text: string, unit: Unit): Field<Minimum> {
  const typed = text.trim()
  if (typed === '') return null
  // Before the parse: `-1,555` must read as wrong, not as too precise.
  if (!NONZERO_DIGIT.test(typed) || typed.startsWith('-')) return faulty('minimumInvalid')
  const parsed = parseQuantityInput(typed, unit)
  if (parsed.kind === 'too_many_decimals') return faulty('minimumDecimals')
  const wire = parseGrams(typed)
  if (parsed.kind !== 'value' || !wire.ok) return faulty('minimumInvalid')
  return { ok: true, value: { wire: wire.value } }
}

function readPrice(text: string, money: MoneyFormat): Field<number> {
  const typed = text.trim()
  if (typed === '') return null
  // Zero is zero however many decimals it has.
  if (!NONZERO_DIGIT.test(typed)) return faulty('priceInvalid')
  const reason = amountReason(typed, money)
  if (reason === 'tooManyDecimals') return faulty('priceDecimals')
  const parsed = parseMoneyInput(typed, money)
  return reason === null && parsed.ok ? { ok: true, value: parsed.value } : faulty('priceInvalid')
}

/** The one place a refusal gets its words, for the app's and the server's refusals alike. */
function messageOf(kind: Kind, row: number): string {
  return instanceText(`refusals:bulkStep.${kind}`, { bulkStep: row })
}

function filledRows(rows: readonly BulkStepRow[], { unit, money }: BulkStepsContext): FilledRow[] {
  return rows.flatMap((typed, index) =>
    isBlank(typed)
      ? []
      : [{ row: index + 1, minimum: readMinimum(typed.minimum, unit), price: readPrice(typed.price, money) }],
  )
}

/** The steps to send, one per filled row in screen order, or the refusals: never both. */
export function readBulkSteps(rows: readonly BulkStepRow[], context: BulkStepsContext): BulkStepsRead {
  const steps: BulkStep[] = []
  const refusals: BulkStepRefusal[] = []
  for (const { row, minimum, price } of filledRows(rows, context)) {
    if (minimum === null || price === null) {
      refusals.push({ row, message: messageOf('incomplete', row) })
    } else if (minimum.ok && price.ok) {
      steps.push({ price: price.value, minimum: minimum.value.wire })
    } else {
      const fault = FIELD_FAULTS.find((kind) => (!minimum.ok && minimum.fault === kind) || (!price.ok && price.fault === kind))
      if (fault !== undefined) refusals.push({ row, message: messageOf(fault, row) })
    }
  }
  return refusals.length === 0 ? { ok: true, steps } : { ok: false, refusals }
}
