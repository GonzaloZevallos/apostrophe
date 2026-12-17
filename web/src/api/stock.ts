/**
 * Types and calls for stock entries and the stock view (plan: `GET /stock`, `POST
 * /stock/entries`, `GET/PUT/DELETE /stock/entries/{id}`). Every call goes through
 * `api/client.ts`; no screen calls `fetch` itself.
 *
 * `quantity` on `StockEntry` and `VarietyStock` is the API's own `QuantityOut` answer — a
 * plain number by the time it lands here — and this module only ever carries it
 * through, never multiplies or rounds it (plan, invariants: "the front never shows a
 * quantity or money figure it computed after saving"). What a form submits is the
 * decimal string `parseGrams` returns: it never travels as a JS number either way.
 */

import type { Unit } from '../domain/units'
import { hundredthsOfWire } from '../domain/stockUnit'
import { isUnit } from '../domain/units'
import { UnreadableAnswer, del, get, post, put } from './client'

/**
 * `PUT /stock/products/{product_id}/threshold`'s body is `{quantity: number | null}`
 * (plan, API contract) — the one quantity value in this hexagon that travels as a plain
 * number rather than `Grams.of`'s decimal string, since a threshold is never summed
 * or allocated, only compared. `null` turns the threshold off.
 */

/*
 * `StockView.total_by_unit` is optional only until the part that shows it (#1377) wires it and drops
 * the `?` in its own diff. No code reads a missing `unit` as gram.
 *
 * `readStock`, `readArchivedStock` and `readMovements` refuse an answer with a quantity the front
 * cannot read exactly or a Unit that is not one of the seven (`UnreadableAnswer`); the screens'
 * generic error state shows, so a screen writes every figure with `checkedQuantityText` and never
 * meets one it cannot. The two lenient readers, `readEntryList` and `readMovementList`, check only
 * the shape of the list and never a `quantity` or a `unit`: only `EntriesList` and `EntriesBehind`
 * call them, and they decide per row what a figure they cannot read shows. Deliberately
 * not checked: `total`, `total_by_unit`, the single-record calls (`getEntry`, `recordEntry`,
 * `editEntry`, `setThreshold`, `getWithdrawal`, `recordWithdrawal`) and `getPanel`. The first part
 * that shows one of them adds it to `refuseUnreadable`.
 */

export type Origin = 'purchase' | 'harvest' | 'opening_stock' | 'adjustment'
export type Status = 'no_entries' | 'sold_out' | 'low' | 'ok'

export interface StockEntry {
  id: number
  date: string
  product_id: number
  origin: Origin
  unit: Unit
  quantity: number
  total_cost: number | null
  cost_per_gram: number | null
  note: string | null
}

export interface VarietyStock {
  product_id: number
  unit: Unit
  quantity: number
  status: Status
  sold_out_since: string | null
  threshold: number | null
  days_left: number | null
}

export interface StockView {
  total: number
  total_by_unit?: { unit: Unit; quantity: number }[]
  products: VarietyStock[]
  entries: StockEntry[]
}

export interface StockEntryInput {
  date?: string
  product_id: number
  origin: Origin
  quantity: string
  total_cost?: number
  note?: string
}

/** One entry of the business's own list of withdrawal reasons (`GET /api/withdrawal-reasons`),
 * in the order the business keeps it. */
export interface WithdrawalReasonItem {
  id: number
  name: string
}

export interface WithdrawalLine {
  product_id: number
  product_name: string
  /** The Unit the line's quantity is in, as the server stored it. Required since GH-1467; the form reads it
   * only through `isUnit` and takes it only for a Product no longer listed (`unitOfLine`), never defaulting it. */
  unit: Unit
  quantity: number
}

/**
 * `GET/POST/PUT /stock/withdrawals…`'s answer; matches `fixtures/withdrawal.json`.
 * The total crosses only per Unit, as `total_quantity_by_unit`: one entry per Unit in the server's
 * enum order.
 */
export interface Withdrawal {
  id: number
  reason_id: number
  /** The reason's current name: a rename shows on every withdrawal at once. */
  reason_name: string
  date: string
  note: string | null
  total_quantity_by_unit: { unit: Unit; quantity: number }[]
  lines: WithdrawalLine[]
}

export interface WithdrawalLineInput {
  product_id: number
  quantity: string
}

/** `reason_id` stays optional on the wire: a missing one is the backend's own coded refusal. */
export interface WithdrawalInput {
  reason_id?: number
  date?: string
  note?: string
  lines: WithdrawalLineInput[]
}

export interface EntryMovement extends StockEntry {
  kind: 'entry'
}

export interface WithdrawalMovement {
  kind: 'withdrawal'
  id: number
  date: string
  reason_id: number
  reason_name: string
  unit: Unit
  quantity: number
}

/** One row of a variety's "Stock y entradas"; matches `fixtures/movements.json`. */
export type Movement = EntryMovement | WithdrawalMovement

/** The entries of one variety, in the order the server sent them (newest first): the one
 * place the front filters `entries` by variety. */
export function entriesOf(stock: StockView, varietyId: number): StockEntry[] {
  return stock.entries.filter((entry) => entry.product_id === varietyId)
}

/** One stock figure as the API sent it: the quantity and the Unit its own row names. */
interface Figure {
  quantity: number
  unit: unknown
}

/** Throws `UnreadableAnswer` on the first figure whose quantity is not readable as hundredths or whose
 * Unit is not one of the seven: a screen never meets a figure it cannot write in its own Unit. */
function refuseUnreadable(figures: readonly Figure[]): void {
  for (const { quantity, unit } of figures) {
    if (hundredthsOfWire(quantity) === null || !isUnit(unit)) throw new UnreadableAnswer()
  }
}

const ORIGINS: readonly unknown[] = ['purchase', 'harvest', 'opening_stock', 'adjustment']

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/** The shape a row of either lenient list must have; its `quantity` and `unit` are left to the screen. */
function hasRowShape(row: unknown): row is Record<string, unknown> {
  return isObject(row) && typeof row.id === 'number' && typeof row.date === 'string'
}

function isEntryShape(row: unknown): boolean {
  return hasRowShape(row) && typeof row.product_id === 'number' && ORIGINS.includes(row.origin)
}

function isMovementShape(row: unknown): boolean {
  if (!hasRowShape(row)) return false
  if (row.kind === 'entry') return isEntryShape(row)
  return row.kind === 'withdrawal' && typeof row.reason_name === 'string'
}

async function readStockAt(path: string): Promise<StockView> {
  const stock = await get<StockView>(path)
  refuseUnreadable([...stock.products, ...stock.entries])
  return stock
}

/**
 * `GET /stock`'s `entries` for "All entries": the shape is checked, a quantity never is. A wrong shape
 * throws `UnreadableAnswer`; a row whose figure cannot be read still comes through, for the screen to
 * say so on that row alone. It returns entries only, never products.
 */
export async function readEntryList(): Promise<StockEntry[]> {
  const stock = await get<{ entries?: unknown }>('/stock')
  const { entries } = stock
  if (!Array.isArray(entries) || !entries.every(isEntryShape)) throw new UnreadableAnswer()
  return entries as StockEntry[]
}

export function readStock(): Promise<StockView> {
  return readStockAt('/stock')
}

/** `GET /stock?archived=true`: the rows of the archived varieties (the read-only page's own
 * stock); `total` and `entries` are the same unfiltered ones. */
export function readArchivedStock(): Promise<StockView> {
  return readStockAt('/stock?archived=true')
}

export function getEntry(id: string): Promise<StockEntry> {
  return get<StockEntry>(`/stock/entries/${id}`)
}

export function recordEntry(body: StockEntryInput): Promise<StockEntry> {
  return post<StockEntry>('/stock/entries', body)
}

export function editEntry(id: string, body: StockEntryInput): Promise<StockEntry> {
  return put<StockEntry>(`/stock/entries/${id}`, body)
}

export function deleteEntry(id: string): Promise<void> {
  return del<void>(`/stock/entries/${id}`)
}

export function setThreshold(varietyId: number, quantity: number | null): Promise<VarietyStock> {
  return put<VarietyStock>(`/stock/products/${varietyId}/threshold`, { quantity })
}

export async function readMovements(varietyId: string): Promise<Movement[]> {
  const movements = await get<Movement[]>(`/stock/products/${varietyId}/movements`)
  refuseUnreadable(movements)
  return movements
}

/** One Product's movements for "See all": the shape is checked, a quantity never is (see `readEntryList`). */
export async function readMovementList(varietyId: string): Promise<Movement[]> {
  const movements = await get<unknown>(`/stock/products/${varietyId}/movements`)
  if (!Array.isArray(movements) || !movements.every(isMovementShape)) throw new UnreadableAnswer()
  return movements as Movement[]
}

/** `GET /api/withdrawal-reasons`: the business's reasons, in the order it keeps them. */
export function readWithdrawalReasons(): Promise<WithdrawalReasonItem[]> {
  return get<WithdrawalReasonItem[]>('/api/withdrawal-reasons')
}

export function getWithdrawal(id: string): Promise<Withdrawal> {
  return get<Withdrawal>(`/stock/withdrawals/${id}`)
}

export function recordWithdrawal(body: WithdrawalInput): Promise<Withdrawal> {
  return post<Withdrawal>('/stock/withdrawals', body)
}

export function editWithdrawal(id: string, body: WithdrawalInput): Promise<Withdrawal> {
  return put<Withdrawal>(`/stock/withdrawals/${id}`, body)
}

export function deleteWithdrawal(id: string): Promise<void> {
  return del<void>(`/stock/withdrawals/${id}`)
}
