/**
 * `detailFor`/`sideNoteFor`: a variety's fixed detail line and side note,
 * from its stock status alone (`stock.md`, "On screen"). Shared by `Stock` and
 * `Inicio` (the panel's own "Lo que te queda", `results.md`) — moved here from
 * `Stock.tsx` so neither screen keeps its own copy of the same mapping (plan,
 * "Front": "Move `detailFor`/`sideNoteFor` from `Stock.tsx` to
 * `web/src/stock/detail.ts`, shared with Inicio").
 *
 * Structural (not `VarietyStock` itself) so `PanelVarietyOut` — `ProductStockOut`'s
 * keys plus `name` (plan invariant) — satisfies it with no cast: both carry exactly
 * the fields these two functions read.
 */

import type { Status } from '../api/stock'
import { formatDate } from '../format/dates'
import { STOCK_TEXT } from '../copy/stock'
import { isUnit, type Unit } from '../domain/units'
import { quantityText } from './quantityText'
import type { Label } from '../i18n/label'

export interface StockDetailSubject {
  status: Status
  sold_out_since: string | null
  threshold: number | null
  unit?: Unit
}

export interface StockSideNoteSubject {
  status: Status
  days_left: number | null
}

/** The two sold-out lines of a Product: with no date, and with the date it ran out. */
export interface SoldOutWording {
  none: string
  since(date: string): string
}

/** The sold-out line a Product in `unit` reads: gram names grams, every other Unit reads the neutral
 * "Out". Only the Unit chooses it, never text from the API. */
export function soldOutWordingFor(unit: Unit): SoldOutWording {
  if (unit === 'gram') return { none: STOCK_TEXT.noGrams, since: STOCK_TEXT.noGramsSince }
  return { none: STOCK_TEXT.out, since: STOCK_TEXT.outSince }
}

/** Home's reading of every sold-out Product until #1377: its stock rows carry no Unit yet, so it keeps
 * the gram pair. Not a fallback for a missing Unit. */
export const HOME_SOLD_OUT_WORDING: SoldOutWording = {
  none: STOCK_TEXT.noGrams,
  since: STOCK_TEXT.noGramsSince,
}

/** A row's Unit, read here and nowhere else: `null` unless it is one of the Units. A missing or unknown
 * `unit` is never replaced by a default, so the caller shows its error instead of a wrong figure. */
export function unitOf(row: { unit?: unknown }): Unit | null {
  return isUnit(row.unit) ? row.unit : null
}

/** "You are warned below 20 g": the one builder of that sentence; `null` when the Unit or the figure
 * can't be read. */
export function warnBelowSentence(threshold: number | null, unit: Unit | null): string | null {
  const figure = quantityText(threshold, unit)
  return figure === null ? null : STOCK_TEXT.warnBelow(figure)
}

/** "Warn me below 20 g": the stored setting; `null` when the Unit or the figure can't be read. */
export function warnMeBelowSentence(threshold: number | null, unit: Unit | null): string | null {
  const figure = quantityText(threshold, unit)
  return figure === null ? null : STOCK_TEXT.warnMeBelow(figure)
}

export function detailFor(variety: StockDetailSubject, today: string, soldOut: SoldOutWording): string {
  switch (variety.status) {
    case 'no_entries':
      return STOCK_TEXT.firstEntry
    case 'sold_out':
      return variety.sold_out_since === null
        ? soldOut.none
        : soldOut.since(formatDate(variety.sold_out_since, today))
    case 'low':
      return variety.threshold === null
        ? STOCK_TEXT.warnBelowThreshold
        : (warnBelowSentence(variety.threshold, unitOf(variety)) ?? STOCK_TEXT.warnBelowThreshold)
    case 'ok':
      return STOCK_TEXT.atPace
  }
}

export function sideNoteFor(variety: StockSideNoteSubject): string | null {
  // The status word is `MarcaEstado`'s, never this note's: only the days left show here.
  if (variety.days_left === null) return null
  return STOCK_TEXT.daysLeft(variety.days_left)
}

/** The warning line next to a variety's status mark (`stock.md`, "On screen"): told from
 * the same `GET /stock` row `MarcaEstado` reads, never a figure the front works out itself.
 * "Warning off" is a key the component resolves on every render (`useLabel`), so a language
 * switch re-renders it in place; the figure lines stay text until the stock area moves them.
 * `null` when the row's Unit or a figure can't be read: the caller shows its error, never grams. */
export function warningFor(row: StockDetailSubject & { quantity: number }): Label | null {
  if (row.threshold === null) return { kind: 'key', key: 'common:warningOff' }
  const unit = unitOf(row)
  const text =
    row.status === 'low'
      ? quantityLine(row.quantity, unit, STOCK_TEXT.warningLow)
      : warnMeBelowSentence(row.threshold, unit)
  return text === null ? null : { kind: 'text', text }
}

function quantityLine(value: number, unit: Unit | null, line: (figure: string) => string): string | null {
  const figure = quantityText(value, unit)
  return figure === null ? null : line(figure)
}
