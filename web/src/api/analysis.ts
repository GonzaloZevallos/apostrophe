/**
 * Types and the call for `GET /analysis` (plan, "Response contract"; pinned by
 * `analysis-contract` in `app/results/adapters/schemas.py`). The backend works out
 * every figure, mark, sort, share and percentage (CODING_STANDARDS.md section 10):
 * this module only mirrors that frozen shape — it computes nothing of its own.
 */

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

export interface AmountWithPending {
  amount: number
  pending_quantity: number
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
  pending_quantity: number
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

/** `month` is always sent explicitly (`"YYYY-MM"`) — the screen always knows which
 * month it is showing, so it never relies on the route's own "no month" default. */
export function readAnalysis(month: string): Promise<Analysis> {
  return get<Analysis>(`/analysis?month=${month}`)
}
