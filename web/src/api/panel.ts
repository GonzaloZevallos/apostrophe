/**
 * `GET /panel` (plan, "Answer shape"): one read model covering Hoy, Semana and Mes
 * side by side, debts and stock. Matches `web/src/api/fixtures/panel.json` and
 * `app/results/application/ports.py`'s answer shape field for field. No path, query
 * or body parameter (plan invariant): the business and "today" both come from the
 * session.
 */

import { queryOptions } from '@tanstack/react-query'
import { get } from './client'
import { keys } from './keys'
import {
  toAmountWithPendingView,
  toReasonCostView,
  type AmountWithPending,
  type AmountWithPendingView,
  type ReasonCost,
  type ReasonCostView,
} from './analysis'
import type { VarietyStock } from './stock'
import type { Sold } from '../domain/sold'
import type { Unit } from '../domain/units'
import { readProductUnits, readSold } from './soldReaders'

/** A period's stock shortfall cost (CONTEXT.md), `null` exactly
 * when the period has none of that line's records. `pending` is decided from that
 * line's own pending quantity (plan invariant); no quantity crosses the wire (PM). Twin of
 * `CostLineOut`. */
export interface PanelCostLine {
  amount: number
  pending: boolean
}

/** What a closed period's Gifts cost (twin of `GiftCostOut`). `amount` is `null` exactly
 * when every gram given is still pending; `all_pending` implies `any_pending`. The screen
 * shows it and computes nothing from it. */
export interface PanelGiftCost {
  amount: number | null
  any_pending: boolean
  all_pending: boolean
}

/** The fields Hoy, Semana and Mes share. */
export interface PanelPeriodBase {
  start: string
  end: string
  sales: number
  sales_count: number
  average_sale: number | null
  quantity_sold_by_unit: { unit: string; quantity: number }[]
  cost_of_goods: number
  pending_cost: boolean
  shortfall: PanelCostLine | null
  withdrawals: ReasonCost[]
  expenses: number
  purchases: number
  profit: number
  profit_pending: boolean
  cash: number
}

/** `periods.week` and `periods.month`: the base period plus the Gifts' cost. `periods.today` is the
 * base period alone. */
export interface PanelClosedPeriod extends PanelPeriodBase {
  gift_cost: PanelGiftCost
}

export interface PanelPeriods {
  today: PanelPeriodBase
  week: PanelClosedPeriod
  month: PanelClosedPeriod
}

export type PanelTab = keyof PanelPeriods

export interface PanelDebtorTeaser {
  customer_id: number
  name: string
  balance: number
  owing_since: string
}

export interface PanelDebts {
  total_owed: number
  sales_owing_count: number
  oldest: string | null
  teaser: PanelDebtorTeaser[]
}

/** `ProductStockOut`'s keys plus `name` (plan invariant): every other field equals
 * `GET /stock`'s own row for the same variety. */
export interface PanelVarietyOut extends Omit<VarietyStock, 'unit'> {
  name: string
  unit?: Unit
}

/** The `today` block's Profit of the month: it matches the Month row of Análisis, Unit by Unit. Read
 * so a bad entry refuses the whole Home read; no screen draws it. */
export interface PanelToday {
  month_profit: AmountWithPending
}

export interface PanelAnswer {
  today: PanelToday
  periods: PanelPeriods
  debts: PanelDebts
  stock: PanelVarietyOut[]
  product_units: string[]
}

/** A period as the screens read it: the withdrawals' pending quantities lifted to a by-Unit list and its
 * Sold built by `readSold`, every other field as the wire sent it. The wire's by-Unit list (now `sold`) is
 * not in the view: no screen reads it. */
type WithView<Wire> = Omit<Wire, 'withdrawals' | 'quantity_sold_by_unit'> & {
  readonly withdrawals: readonly ReasonCostView[]
  readonly sold: Sold
}

export type PanelPeriodBaseView = WithView<PanelPeriodBase>
export type PanelClosedPeriodView = WithView<PanelClosedPeriod>

export interface PanelPeriodsView {
  today: PanelPeriodBaseView
  week: PanelClosedPeriodView
  month: PanelClosedPeriodView
}

export interface PanelAnswerView {
  today: { readonly month_profit: AmountWithPendingView }
  periods: PanelPeriodsView
  debts: PanelDebts
  stock: PanelVarietyOut[]
}

/** The view of a period, built field by field: a key the wire carries that the view does not name never
 * reaches a screen, whatever the server sends. */
function baseView(period: PanelPeriodBase, units: readonly Unit[]): PanelPeriodBaseView {
  return {
    start: period.start,
    end: period.end,
    sales: period.sales,
    sales_count: period.sales_count,
    average_sale: period.average_sale,
    sold: readSold(period.quantity_sold_by_unit, units),
    cost_of_goods: period.cost_of_goods,
    pending_cost: period.pending_cost,
    shortfall: period.shortfall,
    withdrawals: period.withdrawals.map(toReasonCostView),
    expenses: period.expenses,
    purchases: period.purchases,
    profit: period.profit,
    profit_pending: period.profit_pending,
    cash: period.cash,
  }
}

function closedView(period: PanelClosedPeriod, units: readonly Unit[]): PanelClosedPeriodView {
  return { ...baseView(period, units), gift_cost: period.gift_cost }
}

/** The wire `PanelAnswer` with `product_units` read once, first, and the withdrawals of Today, Week and
 * Month read through `toReasonCostView` (so `readPendingList`), each period's Sold through `readSold`;
 * every other field is copied as it came. Throws on the first unreadable entry, so the whole read is
 * refused. */
export function toPanelView(wire: PanelAnswer): PanelAnswerView {
  const units = readProductUnits(wire.product_units)
  return {
    today: { month_profit: toAmountWithPendingView(wire.today.month_profit) },
    periods: {
      today: baseView(wire.periods.today, units),
      week: closedView(wire.periods.week, units),
      month: closedView(wire.periods.month, units),
    },
    debts: wire.debts,
    stock: wire.stock,
  }
}

export function getPanel(): Promise<PanelAnswerView> {
  return get<PanelAnswer>('/panel').then(toPanelView)
}

/**
 * The panel's one frozen read, shared by `Inicio` and Home's background under Record
 * payment (plan invariant): `gcTime: 0`, `staleTime: Infinity` and no refetch on focus or
 * reconnect, so a mount always fetches its own answer and a payments write drops the cached
 * one (`invalidateResource`), never a stale one replayed.
 */
export const panelQuery = queryOptions({
  queryKey: keys.panel(),
  queryFn: getPanel,
  gcTime: 0,
  staleTime: Infinity,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
})
