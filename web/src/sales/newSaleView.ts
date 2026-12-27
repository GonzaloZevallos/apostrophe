/**
 * What New sale's sale bar and Customer row show, decided from values and nothing else: pure, no React,
 * no hook, no DOM. New sale's screens build a `CustomerView` and call these.
 */

import { ApiError, NetworkError } from '../api/client'
import type { Customer } from '../api/customers'
import { LINE_STEP_HUNDREDTHS, linesRepriced, type LinePricing, type PricedSale, type PricingSettings } from './pricing'
import type { CompleteSale, LineRead, NewSalePricing } from './newSalePricing'
import type { DraftState } from './saleDraft'
import type { PricedLine } from './saleLines'
import type { NewSaleStatus } from './useNewSaleReads'
import type { Unit } from '../domain/units'

/** The sale's Customer as the Customer row and the price need it. `typeId` and `typeName` are both set or
 * the Customer counts as having no type. `nameFailed` is the opening Customer's own read failing: no name is
 * known, and `customerViewOf` never builds it. */
export type CustomerView =
  | { kind: 'none' }
  | { kind: 'known'; name: string; typeId: number | null; typeName: string | null }
  | { kind: 'namePending' }
  | { kind: 'typePending'; name: string }
  | { kind: 'failed'; name: string; cause: 'network' | 'server' }
  | { kind: 'nameFailed'; cause: 'network' | 'server' }

/** The Customer the seller chose in this opening, kept by the host only for what it draws. The type's name
 * is never held here: it is read from the Customer types read. */
export interface ChosenCustomer {
  id: number
  name: string
  typeId: number | null
}

/** The Customer types read as a plain value. `cause` is why a failed read failed, `null` when it did not. */
export interface TypesRead {
  data: readonly { id: number; name: string }[] | undefined
  status: 'pending' | 'error' | 'success'
  fetching: boolean
  cause: 'network' | 'server' | null
}

/**
 * The single place that decides the types read has failed for `typeId`, and why. No data and a cause: that
 * cause. Data without the type that is not being refetched: its cause, or `'server'` when it has none, never
 * "no type". Otherwise `null`: the type was found (stale data included), or the answer is still on its way.
 * Both the `failed` view and `typesReadNeedsRetry` read it, so they cannot disagree.
 */
function typesReadFailure(typeId: number, read: TypesRead): 'network' | 'server' | null {
  const { data, cause, fetching } = read
  if (data === undefined) return cause
  if (!fetching && !data.some((type) => type.id === typeId)) return cause ?? 'server'
  return null
}

/** Whether choosing the Customer should send the types read again: it has a type and the read failed or
 * settled without it. A read still on its way, stale data included, needs none. */
export function typesReadNeedsRetry(typeId: number | null, read: TypesRead): boolean {
  return typeId !== null && typesReadFailure(typeId, read) !== null
}

/**
 * The Customer row's view from the one id in the draft: a held record counts only while its id is the
 * draft's, so a record of another Customer is never drawn for this one. A Customer with a type is known
 * only once the types read holds that type.
 */
export function customerViewOf(
  customerId: number | null,
  chosen: ChosenCustomer | null,
  typesRead: TypesRead,
): CustomerView {
  if (customerId === null) return { kind: 'none' }
  if (chosen === null || chosen.id !== customerId) return { kind: 'namePending' }
  const { name, typeId } = chosen
  if (typeId === null) return { kind: 'known', name, typeId: null, typeName: null }
  const type = typesRead.data?.find((candidate) => candidate.id === typeId)
  if (type !== undefined) return { kind: 'known', name, typeId, typeName: type.name }
  const cause = typesReadFailure(typeId, typesRead)
  if (cause !== null) return { kind: 'failed', name, cause }
  return { kind: 'typePending', name }
}

/**
 * The one place that decides whether the Customer row's notice is drawn, and which: the cause of a `failed`
 * or `nameFailed` view, only while the Products list's own read has loaded (`ready`, or `refreshing` so a date change does
 * not blink it). While the list loads there is no notice, and when it failed its own notice is the only one.
 */
export function customerNoticeOf(customer: CustomerView, status: NewSaleStatus): 'network' | 'server' | null {
  if (customer.kind !== 'failed' && customer.kind !== 'nameFailed') return null
  return status === 'ready' || status === 'refreshing' ? customer.cause : null
}

/**
 * The Customer as pricing sees it, given the Customer types switch (`settings.vip`, `null` while the settings
 * are not in). Switched off, a typed Customer counts as having no type, whatever its read is doing: no mark,
 * no wait. Otherwise the view is returned as it came.
 */
export function effectiveCustomerOf(view: CustomerView, customerTypesOn: boolean | null): CustomerView {
  if (customerTypesOn !== false) return view
  switch (view.kind) {
    case 'typePending':
    case 'failed':
      return { kind: 'known', name: view.name, typeId: null, typeName: null }
    case 'known':
      return view.typeId === null ? view : { kind: 'known', name: view.name, typeId: null, typeName: null }
    case 'none':
    case 'namePending':
    case 'nameFailed':
      return view
    default: {
      const unreachable: never = view
      return unreachable
    }
  }
}

/** The one place the Customer's type is read: only a `known` Customer with both its id and its name has one. */
function appliedTypeOf(view: CustomerView): { id: number; name: string } | null {
  if (view.kind !== 'known' || view.typeId === null || view.typeName === null) return null
  return { id: view.typeId, name: view.typeName }
}

/** The Customer type id for `NewSaleInputs.customerTypeId`: `null` for none or a Customer without a type,
 * `'pending'` for every kind that is not settled (including a failed read). */
export function customerTypeIdOf(view: CustomerView): number | null | 'pending' {
  switch (view.kind) {
    case 'none':
      return null
    case 'known':
      return appliedTypeOf(view)?.id ?? null
    case 'namePending':
    case 'typePending':
    case 'failed':
    case 'nameFailed':
      return 'pending'
    default: {
      const unreachable: never = view
      return unreachable
    }
  }
}

export type PriceLine = { kind: 'list' } | { kind: 'type'; name: string } | { kind: 'loading' } | { kind: 'none' }

/** The label of the Customer row's price line. It labels the Customer row and never states a line's
 * `pricing.rule`: a Product with no price for the Customer's type is still priced `list` on its line. */
export function priceLineOf(view: CustomerView, customerTypesOn: boolean): PriceLine {
  switch (view.kind) {
    case 'namePending':
    case 'typePending':
      return { kind: 'loading' }
    case 'failed':
    case 'nameFailed':
      return { kind: 'none' }
    case 'none':
    case 'known': {
      const type = appliedTypeOf(view)
      return type !== null && customerTypesOn ? { kind: 'type', name: type.name } : { kind: 'list' }
    }
    default: {
      const unreachable: never = view
      return unreachable
    }
  }
}

/**
 * The Customer row's price line, from what the screen holds: a failed Customer read (`failed` or `nameFailed`)
 * or a failed status shows nothing (never a list or type label), settings still pending is the loading mark, and otherwise
 * `priceLineOf` with the Customer types switch (`settings.vip`).
 */
export function customerPriceLineOf(input: {
  customer: CustomerView
  status: NewSaleStatus
  settings: PricingSettings | null
}): PriceLine {
  const { customer, status, settings } = input
  if (customer.kind === 'failed' || customer.kind === 'nameFailed' || status === 'failed') return { kind: 'none' }
  if (settings === null) return { kind: 'loading' }
  return priceLineOf(customer, settings.vip)
}

export type SaleBarState =
  | { kind: 'empty' }
  | { kind: 'counting' }
  | { kind: 'count' }
  | { kind: 'total'; n: number; sale: CompleteSale }

/**
 * The sale bar, the first of these that holds:
 * 1. `empty` when there are no lines;
 * 2. `counting` when the status is `loading` or `refreshing`, or the Customer is `namePending` or `typePending`
 *    (a `typePending` price result gives `counting` too, never a total);
 * 3. `count` when the status is `failed`, the Customer read `failed` or `nameFailed` (no total, no Collect), the pricing is `notReady` or its `complete` is null;
 * 4. otherwise `total`, with the line count and the very `CompleteSale` of the price result.
 *
 * The wiring part must settle the Customer read (to known, none, failed or nameFailed) before a failed status can
 * show: a Customer still pending keeps the bar on `counting`.
 */
export function saleBarState(input: {
  status: NewSaleStatus
  customer: CustomerView
  pricing: NewSalePricing
  lineCount: number
}): SaleBarState {
  const { status, customer, pricing, lineCount } = input
  if (lineCount === 0) return { kind: 'empty' }
  if (
    status === 'loading' ||
    status === 'refreshing' ||
    customer.kind === 'namePending' ||
    customer.kind === 'typePending'
  ) {
    return { kind: 'counting' }
  }
  if (status === 'failed' || customer.kind === 'failed' || customer.kind === 'nameFailed') return { kind: 'count' }
  switch (pricing.kind) {
    case 'notReady':
      return { kind: 'count' }
    case 'typePending':
      return { kind: 'counting' }
    case 'priced':
      return pricing.complete === null
        ? { kind: 'count' }
        : { kind: 'total', n: lineCount, sale: pricing.complete.sale }
    default: {
      const unreachable: never = pricing
      return unreachable
    }
  }
}

/**
 * What the sale's lines are priced from: the sale's date and, for each priced line in draft order, its
 * product, quantity in hundredths, Gift and Special price. A refused line is not in it. Callers compare
 * two keys with `===`. The Customer, shipping, note and method are not in it, so changing the Customer
 * keeps the key; reordering the lines changes it.
 */
export function pricingKeyOf(state: Pick<DraftState, 'date'> & { lines: readonly PricedLine[] }): string {
  return JSON.stringify([
    state.date,
    state.lines.map((line) => [line.productId, line.quantityHundredths, line.gift, line.specialPrice]),
  ])
}

/** The note shown after a Customer change re-prices the sale: by the Customer's type, or back to the list. */
export type RepricingNote = { kind: 'type'; name: string } | { kind: 'list' }

/**
 * The re-pricing note, or `null`. It needs a price before, the same lines on both sides, Customer types on
 * and `linesRepriced(before, after)`; the wording then follows the Customer's price line. A Customer read
 * still pending or failed gives `null`.
 */
export function repricingNoteOf(input: {
  before: PricedSale | null
  after: PricedSale
  sameLines: boolean
  customer: CustomerView
  customerTypesOn: boolean
}): RepricingNote | null {
  const { before, after, sameLines, customer, customerTypesOn } = input
  if (before === null || !sameLines || !customerTypesOn || !linesRepriced(before, after)) return null
  const line = priceLineOf(customer, true)
  switch (line.kind) {
    case 'type':
      return { kind: 'type', name: line.name }
    case 'list':
      return { kind: 'list' }
    case 'loading':
    case 'none':
      return null
    default: {
      const unreachable: never = line
      return unreachable
    }
  }
}

/** True when the sale's Customer really changed: another id, none to a Customer, or a Customer to none. */
export function isRealCustomerChange(prevId: number | null, nextId: number | null): boolean {
  return prevId !== nextId
}

/**
 * The re-pricing note's latch, kept by the host. A real Customer change starts `waiting` with the price from
 * before it (`null` when that price was not there) and the lines' key; `shown` holds the decided note and `none`
 * is a decision of no note.
 */
export type RepricingLatch =
  | { kind: 'idle' }
  | { kind: 'waiting'; before: PricedSale | null; key: string }
  | { kind: 'shown'; note: RepricingNote }
  | { kind: 'none' }

/**
 * One step of the latch. Only `waiting` moves: another key cancels it (a line edit); once the Customer is
 * `known` or none, the price is `priced` and the Customer types switch is known, it decides once with
 * `repricingNoteOf` against the price from before the change. Every other case returns `latch` itself, so the
 * host sets state only when the result is not identical.
 */
export function repricingLatchStep(
  latch: RepricingLatch,
  input: { key: string; customer: CustomerView; pricing: NewSalePricing; customerTypesOn: boolean | null },
): RepricingLatch {
  if (latch.kind !== 'waiting') return latch
  const { key, customer, pricing, customerTypesOn } = input
  if (key !== latch.key) return { kind: 'none' }
  if (
    (customer.kind !== 'known' && customer.kind !== 'none') ||
    pricing.kind !== 'priced' ||
    customerTypesOn === null
  ) {
    return latch
  }
  if (latch.before === null) return { kind: 'none' }
  const note = repricingNoteOf({ before: latch.before, after: pricing.sale, sameLines: true, customer, customerTypesOn })
  return note === null ? { kind: 'none' } : { kind: 'shown', note }
}

/** What a line row's price cell shows: the No price mark, the Loading mark, or the price per gram. */
export type LinePriceShown = { kind: 'noPrice' } | { kind: 'loading' } | { kind: 'price'; pricePerGram: number }

/** A line's total as both screens show it: the figure, why it is not the Product's price (a Gift or a Special
 * price, `null` otherwise) and whether the quantity read is exactly one whole unit. */
export interface LineTotalShown {
  lineTotal: number
  mark: 'gift' | 'special' | null
  quantityIsOne: boolean
}

/** A line's state, decided here and nowhere else (the line row and its field only draw it). */
export interface LineState {
  price: LinePriceShown
  /** `text`: refused with a known Unit (typable, the sentence is the field's); `gone`: refused with no Unit. */
  refused: 'text' | 'gone' | null
  /** The row's own refusal sentence: a gone Product, once the Products are in (`ready`). */
  refusalShown: boolean
  /** Only − is allowed: not refused, the sale is priced and this line has no price. */
  decreaseOnly: boolean
  /** Set exactly when `price` is a price. */
  total: LineTotalShown | null
}

/**
 * The one decision of a line's price shown, total, refusal and `decreaseOnly`. `linePricing` is the line's price
 * from the sale's one price result: `undefined` when it is not computed yet, `null` when the Product has no price
 * on the sale's date. `gramsHundredths` is the quantity that price was computed for, `undefined` with it. A
 * refused line is decided first; a Product gone shows No price only once `status` is `ready`, never while a
 * date's answer is still coming. While the Customer's type is pending a figure shown is settled (a Gift or a
 * Special price) and `null` is still the Loading mark, never No price.
 */
export function lineStateOf(input: {
  status: NewSaleStatus
  pricing: NewSalePricing
  linePricing: LinePricing | null | undefined
  gramsHundredths: number | undefined
  refusal: string | undefined
  unit: Unit | null
}): LineState {
  const { status, pricing, linePricing, gramsHundredths, refusal, unit } = input
  const refused = refusal === undefined ? null : unit === null ? 'gone' : 'text'
  const refusalShown = refused === 'gone' && status === 'ready'
  const decreaseOnly = refused === null && pricing.kind === 'priced' && linePricing === null
  const price = priceShownOf(pricing, linePricing, refused, refusalShown)
  const total = price.kind === 'price' && linePricing ? totalShownOf(linePricing, gramsHundredths) : null
  return { price, refused, refusalShown, decreaseOnly, total }
}

function totalShownOf({ rule, lineTotal }: LinePricing, gramsHundredths: number | undefined): LineTotalShown {
  const mark = rule === 'gift' || rule === 'special' ? rule : null
  return { lineTotal, mark, quantityIsOne: gramsHundredths === LINE_STEP_HUNDREDTHS }
}

/**
 * The one derivation of a line's state from the sale's price result and the line read: the refusal is the
 * line read's for this Product, and the line's price is the sale's own (`priced`) or the fixed one (`typePending`).
 * An absent price stays `undefined` (the Loading mark), never `null` (No price). The lookups are linear per
 * row, which is fine for a Sale in progress.
 */
export function saleLineStateOf(input: {
  status: NewSaleStatus
  pricing: NewSalePricing
  lineRead: LineRead | null | undefined
  productId: number
  unit: Unit | null
}): LineState {
  const { status, pricing, lineRead, productId, unit } = input
  const refusal = lineRead?.refused.find((refused) => refused.productId === productId)?.refusal
  const line =
    pricing.kind === 'typePending'
      ? pricing.fixed.get(productId)
      : pricing.kind === 'priced'
        ? pricing.sale.lines.find((candidate) => candidate.id === String(productId))
        : undefined
  const { pricing: linePricing, gramsHundredths } = line ?? {}
  return lineStateOf({ status, pricing, linePricing, gramsHundredths, refusal, unit })
}

function priceShownOf(
  pricing: NewSalePricing,
  linePricing: LinePricing | null | undefined,
  refused: 'text' | 'gone' | null,
  refusalShown: boolean,
): LinePriceShown {
  if (refused === 'text' || refusalShown) return { kind: 'noPrice' }
  if (refused === 'gone' || linePricing === undefined) return { kind: 'loading' }
  if (pricing.kind === 'typePending') {
    return linePricing === null ? { kind: 'loading' } : { kind: 'price', pricePerGram: linePricing.pricePerGram }
  }
  if (pricing.kind === 'priced' && linePricing === null) return { kind: 'noPrice' }
  // `notReady` leaves no price computed, so it never reaches here with a figure; a null is the Loading mark.
  return linePricing === null ? { kind: 'loading' } : { kind: 'price', pricePerGram: linePricing.pricePerGram }
}

/**
 * Why the opening Customer's read has no answer, from the read's own error and fetch status. In order: a 404
 * `ApiError` is `'gone'`; a `NetworkError`, or a paused fetch, is `'network'`; no error is `null`; anything
 * else is `'server'`, an unreadable answer included.
 */
export function nameCauseOf(
  error: Error | null,
  fetchStatus: 'fetching' | 'paused' | 'idle',
): 'gone' | 'network' | 'server' | null {
  if (error instanceof ApiError && error.status === 404) return 'gone'
  if (error instanceof NetworkError || fetchStatus === 'paused') return 'network'
  if (error === null) return null
  return 'server'
}

/** The opening Customer's read as the host needs it. */
export type OpeningRead =
  | { kind: 'idle' }
  | { kind: 'reading' }
  | { kind: 'gone' }
  | { kind: 'known'; record: Customer }
  | { kind: 'failed'; cause: 'network' | 'server' }

/**
 * The opening Customer's read, decided in this order:
 * 0. `idle` when there is no opening Customer or the draft's Customer is no longer it: a disabled query keeps
 *    its last data and error, and they must never reach a Customer the seller has since chosen;
 * 1. `gone` on a 404, with or without data;
 * 2. `known(data)` when the data is the opening Customer's (same id), whatever the refetch did: cached data
 *    wins over a network or server failure. Data of another id counts as no data;
 * 3. `failed(cause)` when there is no data and a cause;
 * 4. otherwise `reading`.
 * It has no memory: each call decides from its input alone.
 */
export function openingReadOf(input: {
  openingId: number | null
  draftId: number | null
  data: Customer | undefined
  error: Error | null
  fetchStatus: 'fetching' | 'paused' | 'idle'
}): OpeningRead {
  const { openingId, draftId, data, error, fetchStatus } = input
  if (openingId === null || draftId !== openingId) return { kind: 'idle' }
  const cause = nameCauseOf(error, fetchStatus)
  if (cause === 'gone') return { kind: 'gone' }
  if (data !== undefined && data.id === openingId) return { kind: 'known', record: data }
  if (cause !== null) return { kind: 'failed', cause }
  return { kind: 'reading' }
}
