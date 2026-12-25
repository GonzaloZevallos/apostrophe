/**
 * The sale resource, over `api/client.ts` only (plan, invariants): no screen calls
 * `fetch` directly. Matches `app/sales/adapters/schemas.py` field for field
 * (docs/adr/0011): `Sale` is `SaleOut` (the list and every write), `SaleDetail` is
 * `SaleDetailOut` (`GET /sales/{id}`, which adds each line's cost of goods, ADR-0009)
 * and `DeletedSale` is `DeleteSaleOut`. The read shape a screen renders, never
 * recomputed here — `sales/pricing.ts` is the preview, this module only carries
 * what the API answered.
 */

import { del, get, put } from './client'
import type { Unit } from '../domain/units'
import type { PricingRule } from '../sales/pricing'
import type { Standing } from './payments.ts'

/** A quantity the API sends, in the Unit of the entry that carries it
 * (`total_quantity_by_unit`) — read for the delete confirmation's one figure per
 * Unit (sales.md), never summed here across Units. */
export type QuantityOut = number

export type Payment = 'paid' | 'owing' | 'none'

export interface SaleCustomer {
  id: number
  name: string
  vip: boolean
}

/** The customer on a Sales list row (`SaleListCustomerOut`): the detail has no `type_name`. */
export interface SaleListCustomer extends SaleCustomer {
  /** The Customer type's current name; `null` with Customer types off, no customer or no type. */
  type_name: string | null
}

export interface SaleLine {
  product_id: number
  product_name: string
  quantity: number
  /** The Unit of the line's Product, read with the line (never stored on it). */
  unit: Unit
  pricing_rule: PricingRule
  /** The type's name as it was when the line was saved; `null` unless the rule is `'type'`. */
  customer_type_name: string | null
  price_per_gram: number
  line_total: number
}

export interface Sale {
  id: number
  /** The Sale number: the seller's own count in this business, never the id. */
  number: number
  date: string
  customer: SaleListCustomer | null
  shipping_charged: number
  note: string | null
  payment: Payment
  total: number
  lines: SaleLine[]
  still_owing: boolean
  /** Where the sale stands on being paid, worked out live from the Settlement; `null`
   * only when its payment facts cannot be reconciled. */
  payment_state: 'paid' | 'unpaid' | 'part_paid' | null
  /** The amount still owed on the sale, `0` when paid; `null` with `payment_state`. */
  still_owed: number | null
  /** What the Settlement covered of the sale: set only when `payment_state` is `part_paid`
   * (the total less `still_owed`, worked out by the API); `null` in every other state. */
  paid: number | null
  /** How the sale was paid, as the seller named it; `null` when it was not paid with a method. */
  payment_method: { id: number; name: string; icon: string } | null
}

export function listSales(dateFrom: string, dateTo: string): Promise<Sale[]> {
  const search = `?date_from=${encodeURIComponent(dateFrom)}&date_to=${encodeURIComponent(dateTo)}`
  return get<Sale[]>(`/sales${search}`)
}

/** A line's cost of goods (ADR-0009): `costed` is `null` exactly when none of the
 * line's quantity is costed yet, never a $0 standing in for "not yet known". */
export interface SaleLineCost {
  costed: number | null
  pending_quantity: number
}

export interface SaleDetailLine extends SaleLine {
  cost: SaleLineCost
}

/** Where the server's one settlement pass leaves the sale (`BillState`, ADR-0053):
 * a different fact from `Sale['payment']`, which is how the sale was paid, so
 * the two vocabularies stay apart on purpose. */
export type BillState = 'paid' | 'owed' | 'none'

/** The pricing rules a bill line can show; a VIP or special line reads like a list
 * line, so it has none (`rule: null`). */
export type BillRule = 'bulk' | 'gift'

export interface SaleBillPayment {
  state: BillState
  still_owed: number | null
  paid: number | null
}

export interface SaleBillLine {
  product: string
  quantity: QuantityOut
  unit: Unit
  amount: number
  rule: BillRule | null
  unit_price: number | null
}

/** `SaleBillOut` (`app/sales/adapters/schemas.py`): the facts a seller may share with
 * the customer, read from the last `GET /sales/{id}` and never recomputed here. */
export interface SaleBill {
  business_name: string
  /** The Sale number: the seller's own count in this business, not an id. */
  number: number
  date: SaleDetail['date']
  shipping_charged: number
  total: number
  lines: SaleBillLine[]
  payment: SaleBillPayment
  balance: number | null
}

/** The key lists the contract test (`saleBillContract.test.ts`) holds equal to the
 * OpenAPI snapshot; `satisfies` ties each to its type so a renamed field fails `tsc`. */
export const SALE_BILL_KEYS = [
  'business_name',
  'number',
  'date',
  'shipping_charged',
  'total',
  'lines',
  'payment',
  'balance',
] as const satisfies readonly (keyof SaleBill)[]
export const SALE_BILL_LINE_KEYS = [
  'product',
  'quantity',
  'unit',
  'amount',
  'rule',
  'unit_price',
] as const satisfies readonly (keyof SaleBillLine)[]
export const SALE_BILL_PAYMENT_KEYS = [
  'state',
  'still_owed',
  'paid',
] as const satisfies readonly (keyof SaleBillPayment)[]
export const BILL_STATES = [
  'paid',
  'owed',
  'none',
] as const satisfies readonly BillState[]
export const BILL_RULES = ['bulk', 'gift'] as const satisfies readonly BillRule[]

export interface SaleDetail extends Omit<Sale, 'lines' | 'customer'> {
  customer: SaleCustomer | null
  lines: SaleDetailLine[]
  /** Each Unit's quantity apart, in Unit order, never added across Units; the delete
   * confirmation names each one (sales.md). */
  total_quantity_by_unit: { unit: Unit; quantity: QuantityOut }[]
  /** The sale bill, or `null` when the server could not build one. */
  bill: SaleBill | null
  /** What Voiding the sale would do to the money, worked out by the API: the On-the-spot
   * payment deleted with it and the Customer's Balance without it; each `null` when it
   * cannot be given. */
  void_effect: {
    on_the_spot: { amount: number; method: string } | null
    balance_after: { balance: number; standing: Standing } | null
  }
}

/** The quantity a deleted sale gave back to one product's stock. */
export interface ReturnedQuantity {
  product_id: number
  quantity: number
}

export interface DeletedSale {
  returned: ReturnedQuantity[]
}

export function getSale(id: string): Promise<SaleDetail> {
  return get<SaleDetail>(`/sales/${encodeURIComponent(id)}`)
}

export function deleteSale(id: string): Promise<DeletedSale> {
  return del<DeletedSale>(`/sales/${encodeURIComponent(id)}`)
}

// `assign-customer` (`VentaDetalle`'s "Asignar cliente", only on a sale that has
// none): the one write this subtask adds, over the existing `PUT /sales/{id}/customer`
// (plan, "No new API routes are needed").
export function assignCustomer(id: string, customerId: number): Promise<Sale> {
  return put<Sale>(`/sales/${encodeURIComponent(id)}/customer`, { customer_id: customerId })
}
