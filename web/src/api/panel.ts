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
import type { ReasonCost } from './analysis'
import type { VarietyStock } from './stock'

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

/** `ProductStockOut`'s keys but `unit`, plus `name` (plan invariant): the backend's panel row
 * carries no unit; every other field equals `GET /stock`'s own row for the same variety. */
export type PanelVarietyOut = Omit<VarietyStock, 'unit'> & { name: string }

export interface PanelAnswer {
  periods: PanelPeriods
  debts: PanelDebts
  stock: PanelVarietyOut[]
}

export function getPanel(): Promise<PanelAnswer> {
  return get<PanelAnswer>('/panel')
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
