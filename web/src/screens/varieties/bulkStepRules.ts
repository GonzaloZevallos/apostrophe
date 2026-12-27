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
import { isKeyOf } from '../../i18n/refusalKeys'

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
  | 'minimumNotHigher'
  | 'priceNotBelowList'
  | 'priceNotLower'
  | 'tooMany'

/** The kinds that name the previous row. */
type ComparisonKind = 'minimumNotHigher' | 'priceNotLower'
/** The kinds that name their own row only. */
type RowKind = Exclude<Kind, ComparisonKind | 'tooMany'>

/** The server's codes, plain strings because `contract.json` does not list them yet. */
const SERVER_KINDS = {
  'variety.bulk_step_incomplete': 'incomplete',
  'variety.bulk_step_minimum_invalid': 'minimumInvalid',
  'variety.bulk_step_price_invalid': 'priceInvalid',
  'variety.bulk_step_minimum_not_higher': 'minimumNotHigher',
  'variety.bulk_step_price_not_lower': 'priceNotLower',
  'variety.bulk_step_price_not_below_list': 'priceNotBelowList',
  'quantity.too_many_decimals': 'minimumDecimals',
  'money.too_many_decimals': 'priceDecimals',
  'variety.bulk_steps_too_many': 'tooMany',
} as const satisfies Record<string, Kind>

/** The faults of a single field, in the order they are told: the first that a row holds wins. */
const FIELD_FAULTS = ['minimumInvalid', 'priceInvalid', 'minimumDecimals', 'priceDecimals'] as const
type FieldFault = (typeof FIELD_FAULTS)[number]

/** A typed field: its value, the rule it breaks, or `null` when it is blank. */
type Field<T> = { ok: true; value: T } | { ok: false; fault: FieldFault } | null

type Minimum = { hundredths: number; wire: string }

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
  return { ok: true, value: { hundredths: parsed.value, wire: wire.value } }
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

/** The one place a refusal gets its words, for the app's and the server's refusals alike.
 * The error of the whole form has no row; a comparison also names the row it compares with. */
function messageOf(kind: 'tooMany'): string
function messageOf(kind: RowKind, row: number): string
function messageOf(kind: ComparisonKind, row: number, previousRow: number): string
function messageOf(kind: Kind, row?: number, previousRow?: number): string {
  const key = `refusals:bulkStep.${kind}` as const
  if (row === undefined) return instanceText(key)
  return instanceText(key, { bulkStep: row, previousBulkStep: previousRow })
}

function filledRows(rows: readonly BulkStepRow[], { unit, money }: BulkStepsContext): FilledRow[] {
  return rows.flatMap((typed, index) =>
    isBlank(typed)
      ? []
      : [{ row: index + 1, minimum: readMinimum(typed.minimum, unit), price: readPrice(typed.price, money) }],
  )
}

/** The words for the first rule a row breaks, or `null`. A comparison is skipped when a value it
 * needs is blank or broke a rule of its own. */
function messageOfRow({ row, minimum, price }: FilledRow, previous: FilledRow | undefined, listPrice: number | null): string | null {
  if (minimum === null || price === null) return messageOf('incomplete', row)
  if (!minimum.ok || !price.ok) {
    const fault = FIELD_FAULTS.find((kind) => (!minimum.ok && minimum.fault === kind) || (!price.ok && price.fault === kind))
    return fault === undefined ? null : messageOf(fault, row)
  }
  if (previous?.minimum?.ok && minimum.value.hundredths <= previous.minimum.value.hundredths) {
    return messageOf('minimumNotHigher', row, previous.row)
  }
  if (listPrice !== null && price.value >= listPrice) return messageOf('priceNotBelowList', row)
  if (previous?.price?.ok && price.value >= previous.price.value) return messageOf('priceNotLower', row, previous.row)
  return null
}

/** The steps to send, one per filled row in screen order, or the refusals: never both. */
export function readBulkSteps(rows: readonly BulkStepRow[], context: BulkStepsContext): BulkStepsRead {
  const filled = filledRows(rows, context)
  const steps: BulkStep[] = []
  const refusals: BulkStepRefusal[] = []
  filled.forEach((current, index) => {
    const message = messageOfRow(current, filled[index - 1], context.listPrice)
    if (message !== null) refusals.push({ row: current.row, message })
    else if (current.minimum?.ok && current.price?.ok) {
      steps.push({ price: current.price.value, minimum: current.minimum.value.wire })
    }
  })
  return refusals.length === 0 ? { ok: true, steps } : { ok: false, refusals }
}

/** The row and words of a server refusal. `step` counts from 1 over the steps sent, so `rows` are
 * the rows as they were sent. `row: null` is the error of the whole form; `null` is a code or a
 * step this does not know, and no row is guessed. */
export function bulkStepServerRefusal(
  code: string,
  step: number | undefined,
  rows: readonly BulkStepRow[],
): BulkStepRefusal | { row: null; message: string } | null {
  if (!isKeyOf(SERVER_KINDS, code)) return null
  const kind = SERVER_KINDS[code]
  if (kind === 'tooMany') return { row: null, message: messageOf(kind) }
  if (step === undefined) return null
  const sent = rows.flatMap((typed, index) => (isBlank(typed) ? [] : [index + 1]))
  const row = sent[step - 1]
  if (row === undefined) return null
  if (kind !== 'minimumNotHigher' && kind !== 'priceNotLower') return { row, message: messageOf(kind, row) }
  const previousRow = sent[step - 2]
  return previousRow === undefined ? null : { row, message: messageOf(kind, row, previousRow) }
}
