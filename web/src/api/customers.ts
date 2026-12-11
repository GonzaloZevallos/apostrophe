/**
 * The customer resource, over `api/client.ts` only (plan, invariants): no screen
 * calls `fetch` directly. Matches `app/customers/adapters/schemas.py` field for
 * field.
 *
 * `balance`, `owing_since` and `standing` ride on every answer (plan, "Contract":
 * "CustomerOut, answered by every customer route, adds balance, owing_since,
 * standing") — worked out by the payments domain, never here: this module only
 * carries what the API answered.
 */

import { get, patch, post } from './client'
import type { Standing } from './payments'

/** The number as its country writes it: the national grouped text and the ISO code of that country. */
export interface PhoneLocal {
  country: string
  text: string
}

export interface Customer {
  id: number
  name: string
  phone: string | null
  /** The number grouped for reading, worked out by the API; `null` when there is no number. */
  phone_display: string | null
  /** The national form of the number, for the edit field; `null` when there is none (an old answer without the field reads as `null`). */
  phone_local: PhoneLocal | null
  vip: boolean
  customer_type_id: number | null
  balance: number
  owing_since: string | null
  standing: Standing
}

export interface CustomerIn {
  name: string
  phone: string | null
  /** Sent only while Customer types is on; `null` clears the type. */
  customer_type_id?: number | null
  /** The ISO code of the country that reads a number typed without "+"; `null` is Other. Sent with the phone. */
  phone_country?: string | null
}

export type CustomerPatchIn = Partial<CustomerIn>

export function listCustomers(q: string): Promise<Customer[]> {
  const search = q.trim() === '' ? '' : `?q=${encodeURIComponent(q)}`
  return get<Customer[]>(`/customers${search}`)
}

export function getCustomer(id: string): Promise<Customer> {
  return get<Customer>(`/customers/${encodeURIComponent(id)}`)
}

export function registerCustomer(body: CustomerIn): Promise<Customer> {
  return post<Customer>('/customers', body)
}

export function editCustomer(id: string, body: CustomerPatchIn): Promise<Customer> {
  return patch<Customer>(`/customers/${encodeURIComponent(id)}`, body)
}
