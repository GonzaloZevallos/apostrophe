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
import { toReasonCostView, type ReasonCost, type ReasonCostView } from './analysis'
import type { VarietyStock } from './stock'

/** A period's stock shortfall cost (CONTEXT.md), `null` exactly
 * when the period has none of that line's records. `pending` is decided from that
 * line's own pending quantity (plan invariant); no quantity crosses the wire (PM). Twin of
 * `CostLineOut`. */
export interface PanelCostLine {
  amount: number
  pending: boolean
}

export interface PanelPeriod {
  start: string
  end: string
  sales: number
  sales_count: number
  average_sale: number | null
  quantity_sold: number
  quantity_gifted: number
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

export interface PanelPeriods {
  today: PanelPeriod
  week: PanelPeriod
  month: PanelPeriod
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

/** `ProductStockOut`'s keys but `unit`, plus `name` (plan invariant): the backend's panel row
 * carries no unit; every other field equals `GET /stock`'s own row for the same variety. */
export type PanelVarietyOut = Omit<VarietyStock, 'unit'> & { name: string }

export interface PanelAnswer {
  periods: PanelPeriods
  debts: PanelDebts
  stock: PanelVarietyOut[]
}

/** A period as the screens read it: the withdrawals' pending quantities lifted to a by-Unit list,
 * every other field as the wire sent it. */
export type PanelPeriodView = Omit<PanelPeriod, 'withdrawals'> & { readonly withdrawals: readonly ReasonCostView[] }

export interface PanelPeriodsView {
  today: PanelPeriodView
  week: PanelPeriodView
  month: PanelPeriodView
}

export interface PanelAnswerView {
  periods: PanelPeriodsView
  debts: PanelDebts
  stock: PanelVarietyOut[]
}

function toPanelPeriodView(wire: PanelPeriod): PanelPeriodView {
  return { ...wire, withdrawals: wire.withdrawals.map(toReasonCostView) }
}

/** The wire `PanelAnswer` with the withdrawals of Today, Week and Month read through
 * `toReasonCostView` (so `assertPendingReadable` and `legacyPendingByUnit`); every other field is copied
 * as it came. Throws on the first unreadable pending quantity, so the whole read is refused. */
export function toPanelView(wire: PanelAnswer): PanelAnswerView {
  return {
    periods: {
      today: toPanelPeriodView(wire.periods.today),
      week: toPanelPeriodView(wire.periods.week),
      month: toPanelPeriodView(wire.periods.month),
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
