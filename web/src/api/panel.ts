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
  quantity_sold: number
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

/** `periods.today`: still the gifted quantity, and no gift cost. */
export interface PanelTodayPeriod extends PanelPeriodBase {
  quantity_gifted: number
}

/** `periods.week` and `periods.month`: the Gifts' cost replaces the gifted quantity. */
export interface PanelClosedPeriod extends PanelPeriodBase {
  gift_cost: PanelGiftCost
}

export interface PanelPeriods {
  today: PanelTodayPeriod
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

/** A period as the screens read it: the withdrawals' pending quantities lifted to a by-Unit list, its Sold
 * built by `readSold`, every other field as the wire sent it. The wire's scalar sold, its by-Unit list
 * (now `sold`) and Today's gifted quantity are not in the view: no screen reads them. */
type WithView<Wire> = Omit<Wire, 'withdrawals' | 'quantity_sold' | 'quantity_sold_by_unit' | 'quantity_gifted'> & {
  readonly withdrawals: readonly ReasonCostView[]
  readonly sold: Sold
}

export type PanelPeriodBaseView = WithView<PanelPeriodBase>
export type PanelTodayPeriodView = WithView<PanelTodayPeriod>
export type PanelClosedPeriodView = WithView<PanelClosedPeriod>

export interface PanelPeriodsView {
  today: PanelTodayPeriodView
  week: PanelClosedPeriodView
  month: PanelClosedPeriodView
}

export interface PanelAnswerView {
  today: { readonly month_profit: AmountWithPendingView }
  periods: PanelPeriodsView
  debts: PanelDebts
  stock: PanelVarietyOut[]
}

function periodView<Wire extends PanelPeriodBase & { quantity_gifted?: number }>(
  period: Wire,
  units: readonly Unit[],
): WithView<Wire> {
  const { quantity_sold: _scalar, quantity_sold_by_unit: list, quantity_gifted: _gifted, withdrawals, ...rest } = period
  return { ...rest, withdrawals: withdrawals.map(toReasonCostView), sold: readSold(list, units) }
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
      today: periodView(wire.periods.today, units),
      week: periodView(wire.periods.week, units),
      month: periodView(wire.periods.month, units),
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
