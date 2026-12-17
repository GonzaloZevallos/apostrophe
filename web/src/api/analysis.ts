/**
 * Types and the call for `GET /analysis` (plan, "Response contract"; pinned by
 * `analysis-contract` in `app/results/adapters/schemas.py`). The backend works out
 * every figure, mark, sort, share and percentage (CODING_STANDARDS.md section 10):
 * this module only mirrors that frozen shape — it computes nothing of its own.
 */

import type { Sold } from '../domain/sold'
import { isUnit, type Unit } from '../domain/units'
import { get } from './client'
import { assertPendingReadable, readPendingList, type PendingByUnit } from './pendingReaders'
import { readProductUnits, readSold } from './soldReaders'

/** A Product's own Margin (`ProductMarginOut`): its pending quantity is counted in `unit`. `unit` is a
 * plain string on the wire; `toMarginFigureView` narrows it. */
export interface MarginFigure {
  amount: number
  percent: number | null
  pending_quantity: number
  unit: string
}

/** The month's Average margin (`AverageMarginOut`): its pending part is a list by Unit. */
export interface AverageMargin {
  amount: number
  percent: number | null
  pending_quantity_by_unit: { unit: string; quantity: number }[]
}

export interface CostFigure {
  costed: number
  pending_quantity: number
  unit: string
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
  pending_quantity_by_unit: { unit: string; quantity: number }[]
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
  quantity_sold_by_unit: { unit: string; quantity: number }[]
  quantity_gifted: number
  gift_cost: AnalysisGiftCost
  average_margin: AverageMargin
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
  quantity_sold_by_unit: { unit: string; quantity: number }[]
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
  quantity_sold_by_unit: { unit: string; quantity: number }[]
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
  product_units: string[]
}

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
  readonly sold: Sold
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
  readonly sold: Sold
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
  readonly sold: Sold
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

/** A Product's own pending figure: its quantity through `assertPendingReadable` and the `unit` beside it
 * through `isUnit`. Anything else throws a plain `Error` with no data. */
function readProductPending(quantity: unknown, unit: unknown): ProductPending {
  assertPendingReadable(quantity)
  if (!isUnit(unit)) throw new Error('pending figure has an unknown Unit')
  return { quantity, unit }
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
  const pending_by_unit = readPendingList(wire.pending_quantity_by_unit)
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
  return {
    amount: wire.amount,
    percent: wire.percent,
    pending: readProductPending(wire.pending_quantity, wire.unit),
  }
}

function toAverageMarginView(wire: AverageMargin): AverageMarginView {
  return {
    amount: wire.amount,
    percent: wire.percent,
    pending_by_unit: readPendingList(wire.pending_quantity_by_unit),
  }
}

function toCostFigureView(wire: CostFigure): CostFigureView {
  return { costed: wire.costed, pending: readProductPending(wire.pending_quantity, wire.unit) }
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

function toAnalysisMonthView(wire: AnalysisMonth, units: readonly Unit[]): AnalysisMonthView {
  return {
    month: wire.month,
    previous: wire.previous,
    next: wire.next,
    sales: wire.sales,
    sales_without_shipping: wire.sales_without_shipping,
    quantity_sold: wire.quantity_sold,
    sold: readSold(wire.quantity_sold_by_unit, units),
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

function toAnalysisWeekView(wire: AnalysisWeek, units: readonly Unit[]): AnalysisWeekView {
  return {
    first_day: wire.first_day,
    last_day: wire.last_day,
    sales: wire.sales,
    average_sale: wire.average_sale,
    quantity_sold: wire.quantity_sold,
    sold: readSold(wire.quantity_sold_by_unit, units),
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

function toAnalysisMonthRowView(wire: AnalysisMonthRow, units: readonly Unit[]): AnalysisMonthRowView {
  return {
    month: wire.month,
    first_day: wire.first_day,
    last_day: wire.last_day,
    sales: wire.sales,
    average_sale: wire.average_sale,
    quantity_sold: wire.quantity_sold,
    sold: readSold(wire.quantity_sold_by_unit, units),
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

/** Every Unit of every Sold list of the month, the weeks and the month rows must be one the Business has
 * in `product_units`. This is not in `readSold` on purpose: `/panel` shares that reader and keeps its
 * behaviour, so only Analysis refuses a list the server's own rule would never send. Throws a plain `Error`
 * with no data, so the whole reading fails and no screen shows a partial figure. */
function refuseSoldUnitOutsideProductUnits(view: AnalysisView, units: readonly Unit[]): void {
  const periods = [view.month, ...view.weeks, ...view.months]
  for (const period of periods) {
    if (period.sold.byUnit.some((entry) => !units.includes(entry.unit))) {
      throw new Error('sold entry Unit is not in product units')
    }
  }
}

/** The wire `Analysis` with `product_units` read once, first, every pending quantity read through
 * `assertPendingReadable`, every Unit through `isUnit` and every period's Sold through `readSold`, then
 * every Sold Unit checked against `product_units`; every other field is copied as it came. Throws on the
 * first unreadable one. */
export function toAnalysisView(wire: Analysis): AnalysisView {
  const units = readProductUnits(wire.product_units)
  const view: AnalysisView = {
    today: wire.today,
    first_record: wire.first_record,
    month: toAnalysisMonthView(wire.month, units),
    weeks: wire.weeks.map((week) => toAnalysisWeekView(week, units)),
    months: wire.months.map((row) => toAnalysisMonthRowView(row, units)),
    weekdays: wire.weekdays,
    since_first_record: wire.since_first_record === null ? null : toSinceFirstRecordView(wire.since_first_record),
    month_expenses: wire.month_expenses,
    since_first_record_expenses: wire.since_first_record_expenses,
  }
  refuseSoldUnitOutsideProductUnits(view, units)
  return view
}

/** `month` is always sent explicitly (`"YYYY-MM"`) — the screen always knows which
 * month it is showing, so it never relies on the route's own "no month" default. */
export function readAnalysis(month: string): Promise<AnalysisView> {
  return get<Analysis>(`/analysis?month=${month}`).then(toAnalysisView)
}
