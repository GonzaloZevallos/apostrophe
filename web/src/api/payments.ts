/**
 * The payments resource, over `api/client.ts` only (plan, invariants): no screen
 * calls `fetch` directly. Matches `app/payments/adapters/schemas.py` field for
 * field (plan, "Contract").
 *
 * `Standing` is the one sign-dependent label the front ever reads (plan,
 * invariants: "standing is derived only by standing_of ... every sign-dependent
 * label ... reads standing, still_owing or kind, never a comparison of balance or
 * running_balance"): screens branch on this field, `still_owing` or an
 * `AccountRow`'s own `kind`, never on whether a `balance` or `running_balance` is
 * negative.
 */

import { queryOptions } from '@tanstack/react-query'
import { del, get, post } from './client.ts'
import { keys } from './keys.ts'

/** A payment method of the business, by id (ADR-20261111-payment-methods-by-id). */
export type PaymentMethod = number
export type Standing = 'owes' | 'credit' | 'settled'
export type HowPaid = 'paid' | 'deposit' | 'owing' | 'none'

export interface AppliedTo {
  sale_id: number
  sale_date: string
  amount: number
}

export interface SettledState {
  balance: number
  owing_since: string | null
  standing: Standing
}

export interface PaymentMethodLabel {
  id: number
  name: string
  icon: string
}

export interface Payment {
  id: number
  paid_on: string
  amount: number
  payment_method: PaymentMethodLabel
}

export interface PaymentCandidate {
  paid_on: string
  amount: number
}

export interface PaymentIn extends PaymentCandidate {
  payment_method_id: PaymentMethod | null
}

export interface PaymentPreview {
  applied_to: AppliedTo[]
  after: SettledState
}

export interface RecordedPayment {
  payment: Payment
  applied_to: AppliedTo[]
  after: SettledState
}

interface AccountRowBase {
  date: string
  running_balance: number
  standing: Standing
}

export interface SaleAccountRow extends AccountRowBase {
  kind: 'sale'
  number: number
  sale: { id: number; total: number; how_paid: HowPaid; payment_method: PaymentMethodLabel | null }
}

export interface PaymentAccountRow extends AccountRowBase {
  kind: 'payment'
  is_partial: boolean
  payment: Payment
}

/** A Deposit's own row, directly after its Sale: `deposit` nests the amount and the method, and
 * carries no `payment_id` (a Deposit is deleted only with its Sale). */
export interface DepositAccountRow extends AccountRowBase {
  kind: 'deposit'
  is_partial: boolean
  deposit: { sale_id: number; amount: number; payment_method: PaymentMethodLabel }
}

export type AccountRow = SaleAccountRow | PaymentAccountRow | DepositAccountRow

export interface Account {
  balance: number
  owing_since: string | null
  standing: Standing
  rows: AccountRow[]
}

export interface StillOwingLine {
  sale_number: number
  date: string
  remaining: number
}

/** The age bucket the API puts a debtor in. */
export type DebtorBucket = 'this_week' | 'days_8_30' | 'over_30'

export interface Debtor {
  customer: { id: number; name: string; phone: string | null }
  balance: number
  owing_since: string | null
  standing: Standing
  age_days: number
  bucket: DebtorBucket
  customer_type_id: number | null
  still_owing: StillOwingLine[] | null
}

export interface Debtors {
  total_owed: number
  sales_owing_count: number
  customer_count: number
  debtor_count: number
  buckets: { this_week: number; days_8_30: number; over_30: number }
  debtors: Debtor[]
}

export function previewPayment(
  customerId: string,
  body: PaymentCandidate,
): Promise<PaymentPreview> {
  return post<PaymentPreview>(
    `/customers/${encodeURIComponent(customerId)}/payments/preview`,
    body,
  )
}

export function recordPayment(customerId: string, body: PaymentIn): Promise<RecordedPayment> {
  return post<RecordedPayment>(`/customers/${encodeURIComponent(customerId)}/payments`, body)
}

export function getAccount(customerId: string): Promise<Account> {
  return get<Account>(`/customers/${encodeURIComponent(customerId)}/account`)
}

export function deletePayment(id: string): Promise<void> {
  return del<void>(`/payments/${encodeURIComponent(id)}`)
}

/** `GET /payments/debtors`; `withLines` adds `?with_lines=true`, so each debtor carries `still_owing`. */
export function getDebtors(opts?: { withLines?: boolean }): Promise<Debtors> {
  return get<Debtors>(opts?.withLines === true ? '/payments/debtors?with_lines=true' : '/payments/debtors')
}

/** The debtors read as a query: "Te deben" and the list that returns to its place share one cache entry. */
export const debtorsQuery = queryOptions({
  queryKey: keys.debtors({ withLines: true }),
  queryFn: () => getDebtors({ withLines: true }),
})
