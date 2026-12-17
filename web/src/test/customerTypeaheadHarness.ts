/**
 * What the CustomerTypeahead tests share: a fresh QueryClient, the sample Customers and a `fetch` stub
 * that counts `GET /api/customers` and can hold, fail or answer each read. It never imports the
 * component (`architecture/newSaleRegisterUnrouted.test.ts` allows only NewSaleRegister and tests to).
 */

import { QueryClient } from '@tanstack/react-query'
import { vi } from 'vitest'
import type { Customer } from '../api/customers'

export function customer(id: number, name: string, phoneDisplay: string | null = null): Customer {
  return {
    id,
    name,
    phone: phoneDisplay === null ? null : phoneDisplay.replace(/\D/g, ''),
    phone_display: phoneDisplay,
    vip: false,
    customer_type_id: null,
    balance: 0,
    owing_since: null,
    standing: 'settled',
  }
}

export const ANA = customer(1, 'Ana Pérez', '+54 9 11 0000-0001')
export const LUCIA = customer(2, 'Lucía Gómez', '+54 9 11 2222-3333')
export const LUIS = customer(3, 'Luis Ramos')
export const ZOE = customer(4, 'Zoe Luna', '+54 9 11 4444-5555')
export const ALL: readonly Customer[] = [ANA, LUCIA, LUIS, ZOE]

export function newClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

export interface CustomersApi {
  /** How many `GET /api/customers` have been requested. */
  count(): number
  /** The next reads wait until `release` or `failHeld`. */
  hold(): void
  /** Answers every held read with the customers. */
  release(): void
  /** Fails every held read. */
  failHeld(): void
  /** The next read answers 500 at once, one time only; it composes with `hold`, `release` and `failHeld`. */
  failNext(): void
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** Stubs `fetch`: every read answers `customers` at once, until `hold()`. */
export function stubCustomers(customers: readonly Customer[] = ALL): CustomersApi {
  let requests = 0
  let holding = false
  let failing = false
  let waiting: Array<(response: Response) => void> = []
  vi.stubGlobal(
    'fetch',
    vi.fn((path: string) => {
      if (!path.includes('customers')) return Promise.resolve(json(404, {}))
      requests += 1
      if (failing) {
        failing = false
        return Promise.resolve(json(500, {}))
      }
      if (!holding) return Promise.resolve(json(200, customers))
      return new Promise<Response>((resolve) => waiting.push(resolve))
    }),
  )
  const settle = (response: () => Response) => {
    const pending = waiting
    waiting = []
    holding = false
    for (const resolve of pending) resolve(response())
  }
  return {
    count: () => requests,
    hold: () => {
      holding = true
    },
    release: () => settle(() => json(200, customers)),
    failHeld: () => settle(() => json(500, {})),
    failNext: () => {
      failing = true
    },
  }
}
