/**
 * The only code that turns an Análisis `RowCost` into text (Tech Lead's plan,
 * invariant 6). Whether a figure is entirely pending is the backend's answer
 * (`all_pending`); this module never works it out from an amount or from grams.
 * Profit, margin and the average margin keep `pendingSuffix` in `Analisis.tsx`.
 */

import type { PendingByUnit, ProductPending, ReasonCost, ReasonCostView, RowCostView } from '../api/analysis'
import { formatGrams, type MoneyFormatter } from '../format/money'
import { ANALYSIS_TEXT } from '../copy/analysis'
import { noCostMark, pendingMark, productPendingMark } from './analisis/pendingSuffix'

/** A figure split for the screen: the amount (absent when all of it is pending, never a
 * "$ 0") and its marker, kept apart so each sits in its own element. The marker keeps its
 * copy exactly, leading space included, so label + ' ' + amount + marker reads as before.
 * `none` is the words shown in place of a figure the API did not send ("No sales"); it is
 * never a pending marker and is `null` for every figure that has an amount or a marker. */
export type AmountParts = { amount: string | null; marker: string; none: string | null }

/** A plain amount with its own "and 1,5 kg · 3 u without cost", only when some Unit has a quantity
 * pending. A figure with nothing pending passes `[]`. */
export function amountParts(amount: number, pending: PendingByUnit, money: MoneyFormatter): AmountParts {
  return { amount: money.money(amount), marker: pendingMark(pending), none: null }
}

/** A Product's cost or margin with its own mark: one quantity in the Product's Unit, none for 0. */
export function productAmountParts(amount: number, pending: ProductPending, money: MoneyFormatter): AmountParts {
  return { amount: money.money(amount), marker: productPendingMark(pending), none: null }
}

/** The month's Average sale as the API answered it: the figure, or `noSales` when it is `null`
 * (never a "$ 0"). It only formats; it computes nothing. */
export function averageSaleParts(value: number | null, money: MoneyFormatter, noSales: string): AmountParts {
  if (value === null) return { amount: null, marker: '', none: noSales }
  return { amount: money.money(value), marker: '', none: null }
}

/** "4 g without cost" alone when everything behind the figure is pending (never "$ 0"),
 * "$ 9.000" + " and 2,5 g without cost" when part of it is, "$ 9.000" when none is. */
export function rowCostParts(cost: RowCostView, money: MoneyFormatter): AmountParts {
  if (cost.all_pending) {
    return { amount: null, marker: noCostMark(cost.pending_by_unit), none: null }
  }
  return amountParts(cost.amount, cost.pending_by_unit, money)
}

/** A withdrawal reason's line: the amount is `null` when everything behind it is pending, which
 * reads as the quantities alone, never "$ 0"; otherwise the amount and its own pending quantities. */
export function reasonCostParts(cost: ReasonCostView, money: MoneyFormatter): AmountParts {
  if (cost.amount === null) {
    return { amount: null, marker: noCostMark(cost.pending_by_unit), none: null }
  }
  return amountParts(cost.amount, cost.pending_by_unit, money)
}

/** Temporary bridge for Home, which still reads the wire `ReasonCost` in grams: today's gram logic,
 * unchanged. Part 2 of GH-1487 moves Home onto the view types and deletes this. */
export function legacyReasonCostParts(cost: ReasonCost, money: MoneyFormatter): AmountParts {
  if (cost.amount === null) {
    return { amount: null, marker: ANALYSIS_TEXT.noCostAlone(formatGrams(cost.pending_quantity)), none: null }
  }
  return {
    amount: money.money(cost.amount),
    marker: cost.pending_quantity > 0 ? ANALYSIS_TEXT.pendingSuffix(formatGrams(cost.pending_quantity)) : '',
    none: null,
  }
}
