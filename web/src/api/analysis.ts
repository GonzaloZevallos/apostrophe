/**
 * Types and the call for `GET /analysis` (plan, "Response contract"; pinned by
 * `analysis-contract` in `app/results/adapters/schemas.py`). The backend works out
 * every figure, mark, sort, share and percentage (CODING_STANDARDS.md section 10):
 * this module only mirrors that frozen shape — it computes nothing of its own.
 */

import { hundredthsOfWire } from '../domain/stockUnit'
import { isUnit, type Unit } from '../domain/units'
import { get } from './client'

export interface MarginFigure {
  amount: number
  percent: number | null
  pending_quantity: number
}

export interface CostFigure {
  costed: number
  pending_quantity: number
}

/** Profit (`AmountWithPendingOut`): the amount and what is still pending behind it, one entry per
 * Unit, `[]` when nothing is. */
export interface AmountWithPending {
  amount: number
  pending_quantity_by_unit: { unit: string; quantity: number }[]
}

/** One Análisis cost line (`RowCostOut`): a costed amount, the quantity still without a
 * cost, and the backend's own answer on whether every unit behind the figure is
 * pending. The front never works that out itself. */
export interface RowCost {
  amount: number
  pending_quantity: number
  all_pending: boolean
}

/** One withdrawal reason's cost line (`ReasonCostOut`), in the order the business lists
 * its reasons: Home's three periods and every Análisis row carry the same shape. `amount`
 * is `null` when every gram behind the line is pending, never 0; `pending` and
 * `pending_quantity` are the backend's answer. The front draws it as it comes. */
export interface ReasonCost {
  reason_id: number
  name: string
  amount: number | null
  pending: boolean
  pending_quantity_by_unit: { unit: string; quantity: number }[]
}

/** The Gift cost of a period (`AnalysisGiftCostOut`): `amount` is `null` exactly when every Gift is
 * pending, and `pending_by_unit` lists what is still without a cost, one entry per Unit. `unit` is
 * a plain string on the wire; `toGiftCostView` narrows it. */
export interface AnalysisGiftCost {
  amount: number | null
  pending_by_unit: { unit: string; quantity: number }[]
  all_pending: boolean
}

export interface VarietyRow {
  product_id: number
  name: string
  sales_without_shipping: number
  share_percent: number | null
  quantity_sold: number
  quantity_gifted: number
  cost: CostFigure
  margin: MarginFigure
}

export interface AnalysisMonth {
  month: string
  previous: string | null
  next: string | null
  sales: number
  sales_without_shipping: number
  quantity_sold: number
  quantity_gifted: number
  gift_cost: AnalysisGiftCost
  average_margin: MarginFigure
  average_sale: number | null
  purchases: number
  cash: number
  shortfall: RowCost | null
  withdrawals: ReasonCost[]
  products: VarietyRow[]
}

export interface AnalysisWeek {
  first_day: string
  last_day: string
  sales: number
  average_sale: number | null
  quantity_sold: number
  quantity_gifted: number
  gift_cost: AnalysisGiftCost
  purchases: number
  expenses: number
  cost_of_goods: RowCost
  shortfall: RowCost | null
  withdrawals: ReasonCost[]
  profit: AmountWithPending
  cash: number
  best: boolean
}

export interface AnalysisMonthRow {
  month: string
  first_day: string
  last_day: string
  sales: number
  average_sale: number | null
  quantity_sold: number
  quantity_gifted: number
  gift_cost: AnalysisGiftCost
  purchases: number
  expenses: number
  cost_of_goods: RowCost
  shortfall: RowCost | null
  withdrawals: ReasonCost[]
  profit: AmountWithPending
  cash: number
}

export interface AnalysisWeekday {
  weekday: number
  sales: number
  count: number
  best: boolean
}

export interface SinceFirstRecord {
  sales: number
  expenses: number
  profit: AmountWithPending
  cash: number
  shortfall: RowCost | null
  withdrawals: ReasonCost[]
}

export interface ExpenseCategoryTotal {
  category_id: number
  name: string
  total: number
}

export interface ExpenseBreakdown {
  categories: ExpenseCategoryTotal[]
  total: number
  purchases: number
}

export interface Analysis {
  today: string
  first_record: string | null
  month: AnalysisMonth
  weeks: AnalysisWeek[]
  months: AnalysisMonthRow[]
  weekdays: AnalysisWeekday[]
  since_first_record: SinceFirstRecord | null
  month_expenses: ExpenseBreakdown
  since_first_record_expenses: ExpenseBreakdown
}

/** What is still without a cost, one entry per Unit, in the order the caller gives it. */
export type PendingByUnit = readonly { readonly unit: Unit; readonly quantity: number }[]

/** A per-Product pending figure: one quantity in the Unit the Product is measured in. */
export interface ProductPending {
  readonly quantity: number
  readonly unit: Unit
}

export interface RowCostView {
  readonly amount: number
  readonly pending_by_unit: PendingByUnit
  readonly all_pending: boolean
}

/** The Gift cost as the screen reads it. A wholly pending cost has no amount at all, so no screen can
 * show a "$ 0" for it. */
export type GiftCostView =
  | { readonly all_pending: true; readonly pending_by_unit: PendingByUnit }
  | { readonly all_pending: false; readonly amount: number; readonly pending_by_unit: PendingByUnit }

export interface ReasonCostView {
  readonly reason_id: number
  readonly name: string
  readonly amount: number | null
  readonly pending: boolean
  readonly pending_by_unit: PendingByUnit
}

export interface AmountWithPendingView {
  readonly amount: number
  readonly pending_by_unit: PendingByUnit
}

export interface MarginFigureView {
  readonly amount: number
  readonly percent: number | null
  readonly pending: ProductPending
}

/** The Average margin spans Units, so its pending part is a list, not one Product's quantity. */
export interface AverageMarginView {
  readonly amount: number
  readonly percent: number | null
  readonly pending_by_unit: PendingByUnit
}

export interface CostFigureView {
  readonly costed: number
  readonly pending: ProductPending
}

export interface VarietyRowView {
  readonly product_id: number
  readonly name: string
  readonly sales_without_shipping: number
  readonly share_percent: number | null
  readonly quantity_sold: number
  readonly quantity_gifted: number
  readonly cost: CostFigureView
  readonly margin: MarginFigureView
}

export interface AnalysisMonthView {
  readonly month: string
  readonly previous: string | null
  readonly next: string | null
  readonly sales: number
  readonly sales_without_shipping: number
  readonly quantity_sold: number
  readonly quantity_gifted: number
  readonly gift_cost: GiftCostView
  readonly average_margin: AverageMarginView
  readonly average_sale: number | null
  readonly purchases: number
  readonly cash: number
  readonly shortfall: RowCostView | null
  readonly withdrawals: readonly ReasonCostView[]
  readonly products: readonly VarietyRowView[]
}

export interface AnalysisWeekView {
  readonly first_day: string
  readonly last_day: string
  readonly sales: number
  readonly average_sale: number | null
  readonly quantity_sold: number
  readonly quantity_gifted: number
  readonly gift_cost: GiftCostView
  readonly purchases: number
  readonly expenses: number
  readonly cost_of_goods: RowCostView
  readonly shortfall: RowCostView | null
  readonly withdrawals: readonly ReasonCostView[]
  readonly profit: AmountWithPendingView
  readonly cash: number
  readonly best: boolean
}

export interface AnalysisMonthRowView {
  readonly month: string
  readonly first_day: string
  readonly last_day: string
  readonly sales: number
  readonly average_sale: number | null
  readonly quantity_sold: number
  readonly quantity_gifted: number
  readonly gift_cost: GiftCostView
  readonly purchases: number
  readonly expenses: number
  readonly cost_of_goods: RowCostView
  readonly shortfall: RowCostView | null
  readonly withdrawals: readonly ReasonCostView[]
  readonly profit: AmountWithPendingView
  readonly cash: number
}

export interface SinceFirstRecordView {
  readonly sales: number
  readonly expenses: number
  readonly profit: AmountWithPendingView
  readonly cash: number
  readonly shortfall: RowCostView | null
  readonly withdrawals: readonly ReasonCostView[]
}

export interface AnalysisView {
  readonly today: string
  readonly first_record: string | null
  readonly month: AnalysisMonthView
  readonly weeks: readonly AnalysisWeekView[]
  readonly months: readonly AnalysisMonthRowView[]
  readonly weekdays: readonly AnalysisWeekday[]
  readonly since_first_record: SinceFirstRecordView | null
  readonly month_expenses: ExpenseBreakdown
  readonly since_first_record_expenses: ExpenseBreakdown
}

/**
 * Today's wire sends one scalar of grams per pending figure; the by-Unit shape that replaces it
 * (#1483) is a list. This lifts the scalar into that list as grams, and, asked for the `'product'`
 * form, a per-Product scalar into a `{ quantity, unit }` figure. Pure and total: it never reads,
 * rounds or refuses the number (that is `assertPendingReadable`'s job). #1483 deletes it, when the
 * wire itself carries the Units.
 */
export function legacyPendingByUnit(quantity: number): PendingByUnit
export function legacyPendingByUnit(quantity: number, form: 'product'): ProductPending
export function legacyPendingByUnit(quantity: number, form?: 'product'): PendingByUnit | ProductPending {
  return form === 'product' ? { quantity, unit: 'gram' } : [{ unit: 'gram', quantity }]
}

/** Refuses a pending quantity the front cannot read as one: not a number, not a whole count of
 * hundredths, or below 0. A plain `Error` with no data, so it is never taken for a network or API failure. */
export function assertPendingReadable(quantity: unknown): asserts quantity is number {
  if (typeof quantity !== 'number' || hundredthsOfWire(quantity) === null || quantity < 0) {
    throw new Error('pending quantity is not a readable quantity')
  }
}

function pendingList(quantity: number): PendingByUnit {
  assertPendingReadable(quantity)
  return legacyPendingByUnit(quantity)
}

function productPending(quantity: number): ProductPending {
  assertPendingReadable(quantity)
  return legacyPendingByUnit(quantity, 'product')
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

/** A figure the backend calls all-pending must say what is pending: it never leaves a bare mark. */
function assertAllPendingHasQuantity(pending: PendingByUnit): void {
  if (pending.every((entry) => entry.quantity === 0)) {
    throw new Error('all-pending figure has no pending quantity')
  }
}

/** The Gift cost, every pending entry read through `assertPendingReadable` and its Unit narrowed by
 * `isUnit`. The backend's flags must agree: no amount exactly when all-pending, and an all-pending cost
 * names what is pending. Any disagreement throws, never a partial figure. */
export function toGiftCostView(wire: AnalysisGiftCost): GiftCostView {
  const pending_by_unit = readPendingList(wire.pending_by_unit)
  if ((wire.amount === null) !== wire.all_pending) throw new Error('gift cost amount disagrees with all_pending')
  if (wire.amount === null) {
    assertAllPendingHasQuantity(pending_by_unit)
    return { all_pending: true, pending_by_unit }
  }
  return { all_pending: false, amount: wire.amount, pending_by_unit }
}

function toRowCostView(wire: RowCost): RowCostView {
  const pending_by_unit = pendingList(wire.pending_quantity)
  if (wire.all_pending) assertAllPendingHasQuantity(pending_by_unit)
  return { amount: wire.amount, pending_by_unit, all_pending: wire.all_pending }
}

function toNullableRowCostView(wire: RowCost | null): RowCostView | null {
  return wire === null ? null : toRowCostView(wire)
}

export function toReasonCostView(wire: ReasonCost): ReasonCostView {
  const pending_by_unit = readPendingList(wire.pending_quantity_by_unit)
  if (wire.amount === null) assertAllPendingHasQuantity(pending_by_unit)
  return {
    reason_id: wire.reason_id,
    name: wire.name,
    amount: wire.amount,
    pending: wire.pending,
    pending_by_unit,
  }
}

export function toAmountWithPendingView(wire: AmountWithPending): AmountWithPendingView {
  return { amount: wire.amount, pending_by_unit: readPendingList(wire.pending_quantity_by_unit) }
}

function toMarginFigureView(wire: MarginFigure): MarginFigureView {
  return { amount: wire.amount, percent: wire.percent, pending: productPending(wire.pending_quantity) }
}

function toAverageMarginView(wire: MarginFigure): AverageMarginView {
  return { amount: wire.amount, percent: wire.percent, pending_by_unit: pendingList(wire.pending_quantity) }
}

function toCostFigureView(wire: CostFigure): CostFigureView {
  return { costed: wire.costed, pending: productPending(wire.pending_quantity) }
}

function toVarietyRowView(wire: VarietyRow): VarietyRowView {
  return {
    product_id: wire.product_id,
    name: wire.name,
    sales_without_shipping: wire.sales_without_shipping,
    share_percent: wire.share_percent,
    quantity_sold: wire.quantity_sold,
    quantity_gifted: wire.quantity_gifted,
    cost: toCostFigureView(wire.cost),
    margin: toMarginFigureView(wire.margin),
  }
}

function toAnalysisMonthView(wire: AnalysisMonth): AnalysisMonthView {
  return {
    month: wire.month,
    previous: wire.previous,
    next: wire.next,
    sales: wire.sales,
    sales_without_shipping: wire.sales_without_shipping,
    quantity_sold: wire.quantity_sold,
    quantity_gifted: wire.quantity_gifted,
    gift_cost: toGiftCostView(wire.gift_cost),
    average_margin: toAverageMarginView(wire.average_margin),
    average_sale: wire.average_sale,
    purchases: wire.purchases,
    cash: wire.cash,
    shortfall: toNullableRowCostView(wire.shortfall),
    withdrawals: wire.withdrawals.map(toReasonCostView),
    products: wire.products.map(toVarietyRowView),
  }
}

function toAnalysisWeekView(wire: AnalysisWeek): AnalysisWeekView {
  return {
    first_day: wire.first_day,
    last_day: wire.last_day,
    sales: wire.sales,
    average_sale: wire.average_sale,
    quantity_sold: wire.quantity_sold,
    quantity_gifted: wire.quantity_gifted,
    gift_cost: toGiftCostView(wire.gift_cost),
    purchases: wire.purchases,
    expenses: wire.expenses,
    cost_of_goods: toRowCostView(wire.cost_of_goods),
    shortfall: toNullableRowCostView(wire.shortfall),
    withdrawals: wire.withdrawals.map(toReasonCostView),
    profit: toAmountWithPendingView(wire.profit),
    cash: wire.cash,
    best: wire.best,
  }
}

function toAnalysisMonthRowView(wire: AnalysisMonthRow): AnalysisMonthRowView {
  return {
    month: wire.month,
    first_day: wire.first_day,
    last_day: wire.last_day,
    sales: wire.sales,
    average_sale: wire.average_sale,
    quantity_sold: wire.quantity_sold,
    quantity_gifted: wire.quantity_gifted,
    gift_cost: toGiftCostView(wire.gift_cost),
    purchases: wire.purchases,
    expenses: wire.expenses,
    cost_of_goods: toRowCostView(wire.cost_of_goods),
    shortfall: toNullableRowCostView(wire.shortfall),
    withdrawals: wire.withdrawals.map(toReasonCostView),
    profit: toAmountWithPendingView(wire.profit),
    cash: wire.cash,
  }
}

function toSinceFirstRecordView(wire: SinceFirstRecord): SinceFirstRecordView {
  return {
    sales: wire.sales,
    expenses: wire.expenses,
    profit: toAmountWithPendingView(wire.profit),
    cash: wire.cash,
    shortfall: toNullableRowCostView(wire.shortfall),
    withdrawals: wire.withdrawals.map(toReasonCostView),
  }
}

/** The wire `Analysis` with every pending quantity read through `assertPendingReadable` and lifted
 * by `legacyPendingByUnit`; every other field is copied as it came. Throws on the first unreadable one. */
export function toAnalysisView(wire: Analysis): AnalysisView {
  return {
    today: wire.today,
    first_record: wire.first_record,
    month: toAnalysisMonthView(wire.month),
    weeks: wire.weeks.map(toAnalysisWeekView),
    months: wire.months.map(toAnalysisMonthRowView),
    weekdays: wire.weekdays,
    since_first_record: wire.since_first_record === null ? null : toSinceFirstRecordView(wire.since_first_record),
    month_expenses: wire.month_expenses,
    since_first_record_expenses: wire.since_first_record_expenses,
  }
}

/** `month` is always sent explicitly (`"YYYY-MM"`) — the screen always knows which
 * month it is showing, so it never relies on the route's own "no month" default. */
export function readAnalysis(month: string): Promise<AnalysisView> {
  return get<Analysis>(`/analysis?month=${month}`).then(toAnalysisView)
}
