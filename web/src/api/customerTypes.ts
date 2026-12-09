/**
 * The customer types resource, over `api/client.ts` only: `GET/POST /api/customer-types`,
 * `PATCH/DELETE /api/customer-types/{id}` (`app/customer_types/adapters/schemas.py`). `is_vip` is
 * read-only: it marks the VIP type the upgrade created and is never sent. The list is read by the
 * Customer form's picker, the Customer's detail page and the Prices screen (its help line, whether
 * or not the switch is on).
 */

import { queryOptions, useQuery } from '@tanstack/react-query'
import { del, get, patch, post } from './client'
import { keys } from './keys'

/** The closed set of icon keys; checked against the OpenAPI snapshot by `customerTypeIcons.test.ts`. */
export type CustomerTypeIconKey =
  | 'circle'
  | 'star'
  | 'heart'
  | 'diamond'
  | 'flag'
  | 'tag'
  | 'crown'
  | 'bell'

export interface CustomerType {
  id: number
  name: string
  icon: CustomerTypeIconKey
  is_vip: boolean
}

export interface CustomerTypeIn {
  name: string
  icon: CustomerTypeIconKey
}

export function customerTypesQueryOptions() {
  return queryOptions({
    queryKey: keys.customerTypes(),
    queryFn: () => get<CustomerType[]>('/api/customer-types'),
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

/**
 * The business's customer types. `enabled: false` makes no request: the read stays
 * `fetchStatus: 'idle'` with `data: undefined`, which never means loading. Part 5 of GH-498 passes
 * the Customer types switch, since a debtor's type is neither shown nor applied while it is off.
 */
export function useCustomerTypes({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({ ...customerTypesQueryOptions(), enabled })
}

export function createCustomerType(body: CustomerTypeIn): Promise<CustomerType> {
  return post<CustomerType>('/api/customer-types', body)
}

export function editCustomerType(id: number, body: Partial<CustomerTypeIn>): Promise<CustomerType> {
  return patch<CustomerType>(`/api/customer-types/${encodeURIComponent(String(id))}`, body)
}

export function deleteCustomerType(id: number): Promise<void> {
  return del<void>(`/api/customer-types/${encodeURIComponent(String(id))}`)
}
