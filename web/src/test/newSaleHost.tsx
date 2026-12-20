/**
 * Test harness for the New sale host's screen tests: `NewSaleSheetHost` in a memory data router under
 * the gated layout's providers, `fetch` faked (the reads, the customers, `POST /customers` that a test
 * can answer or hold, `POST /sales` recorded, and the Products read a test can answer per date or hold).
 * Shared by `NewSaleSheetHost.create.test.tsx`, `.leave.test.tsx` and `.refused.test.tsx`.
 */

import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Outlet, createMemoryRouter, RouterProvider } from 'react-router'
import { StrictMode, useState, type ReactNode } from 'react'
import { vi } from 'vitest'
import type { Me } from '../api/me'
import { inAppState } from '../components/inAppState'
import { SheetRouterProvider, sheetDepth } from '../components/useSheetStack'
import FlashProvider from '../flash/FlashProvider'
import { MoneyFormatProvider } from '../format/MoneyFormatProvider'
import { SALE_NEW, SALES } from '../routes'
import { FORMAT, PRODUCTS, TODAY } from '../screens/ventas/renderNuevaVentaSheet'
import type { Variety } from '../screens/Variedades'
import NewSaleSheetHost from '../screens/ventas/NewSaleSheetHost'
import { PHONE_COUNTRIES } from '../screens/stubFetchWithSettings'
import { METHODS_ANSWER } from '../test-payment-methods'

const ME: Me = { email: 'a@b.c', business_name: 'Shop', today: TODAY, shown_language: 'en', money: FORMAT } as Me

export const ANA = {
  id: 5,
  name: 'Ana',
  phone: null,
  phone_display: null,
  vip: false,
  customer_type_id: null,
  balance: 0,
  owing_since: null,
  standing: 'ok',
}
export const NEW_CUSTOMER = { ...ANA, id: 77, name: 'Lucía' }

export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

export interface Harness {
  router: ReturnType<typeof createMemoryRouter>
  user: ReturnType<typeof userEvent.setup>
  /** The bodies `POST /customers` received. */
  creates: unknown[]
  /** Answers the held `POST /customers` (when mounted with `holdCreate`). */
  answerCreate: (response: Response) => void
  /** The bodies `POST /sales` received. */
  saves: unknown[]
  /** Holds the Products answer of one date from now on (a request already answered is not undone). */
  hold: (date: string) => void
  /** Answers the held Products read of that date with these products. */
  release: (date: string, products?: readonly Variety[]) => void
}

/** The date a `GET /api/products?on=` asks for. */
const dateOf = (url: string): string => decodeURIComponent(url.slice(url.indexOf('=') + 1))

/** The host on `/sales/new` over the list, with Ana as the one customer and a `POST /customers` that answers `create`. */
/** Runs the test's `seed` on the provider's client once, before anything under it renders. */
function Seeded({ seed, children }: { seed?: (client: QueryClient) => void; children: ReactNode }) {
  const client = useQueryClient()
  useState(() => seed?.(client))
  return children
}

export function mountHost({
  holdCreate = false,
  create = () => json(201, NEW_CUSTOMER),
  productsOn = () => PRODUCTS,
  holdProducts = [],
  serve,
  strict = false,
  seed,
  entry = {},
}: {
  /** Fills the host's query client before the host first renders, so a test starts with a Customer already cached. */
  seed?: (client: QueryClient) => void
  /** What rides beside the in-app marker in the entry's history state: `newSaleFor(id)` for an opening Customer. */
  entry?: object
  /** Renders under `<StrictMode>`, as the crossing tests do. */
  strict?: boolean
  holdCreate?: boolean
  create?: () => Response
  /** Answers first: a request it returns nothing for falls through to the defaults below. */
  serve?: (url: string, init?: RequestInit) => Response | Promise<Response> | undefined
  /** The Products every date answers; `PRODUCTS` unless a test replaces it. */
  productsOn?: (date: string) => readonly Variety[]
  /** Dates whose Products read never answers until `release`. */
  holdProducts?: readonly string[]
} = {}): Harness {
  const creates: unknown[] = []
  const saves: unknown[] = []
  const held = new Set<string>(holdProducts)
  const gates = new Map<string, (products?: readonly Variety[]) => void>()
  let answer: (response: Response) => void = () => undefined
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const served = serve?.(url, init)
      if (served !== undefined) return Promise.resolve(served)
      if (url === '/customers' && init?.method === 'POST') {
        creates.push(JSON.parse(String(init.body)))
        if (holdCreate) return new Promise<Response>((resolve) => (answer = resolve))
        return Promise.resolve(create())
      }
      if (url === '/sales' && init?.method === 'POST') {
        saves.push(JSON.parse(String(init.body)))
        return Promise.resolve(json(201, { id: 55 }))
      }
      if (url === '/pricing-settings') return Promise.resolve(json(200, { is_bulk_pricing: true, is_vip_customers: false }))
      if (url === '/stock') return Promise.resolve(json(200, { total: 0, entries: [], products: [] }))
      if (url.startsWith('/api/sales/suggestions')) {
        return Promise.resolve(json(200, { recent_customer_ids: [5], most_sold_product_ids: [1, 2, 3], last_payment_method_id: null }))
      }
      if (url.startsWith('/api/products')) {
        const date = dateOf(url)
        if (held.has(date)) {
          return new Promise<Response>((resolve) => {
            gates.set(date, (products) => resolve(json(200, products ?? productsOn(date))))
          })
        }
        return Promise.resolve(json(200, productsOn(date)))
      }
      if (url === '/api/payment-methods') return Promise.resolve(json(200, METHODS_ANSWER))
      if (url === '/api/customer-types') return Promise.resolve(json(200, []))
      if (url === '/phone-countries') return Promise.resolve(json(200, PHONE_COUNTRIES))
      if (url.startsWith('/customers')) return Promise.resolve(json(200, [ANA]))
      return Promise.resolve(json(404, {}))
    }),
  )
  const router = createMemoryRouter(
    [
      { path: SALES, element: <h1>Sales list</h1> },
      {
        element: (
          <FlashProvider>
            <Outlet context={ME} />
          </FlashProvider>
        ),
        children: [{ path: SALE_NEW, element: <NewSaleSheetHost /> }],
      },
    ],
    { initialEntries: [SALES, { pathname: SALE_NEW, state: inAppState({ pathname: SALES }, entry) }] as never, initialIndex: 1 },
  )
  const Mode = ({ children }: { children: ReactNode }) => (strict ? <StrictMode>{children}</StrictMode> : children)
  render(
    <Mode>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MoneyFormatProvider format={FORMAT}>
          <SheetRouterProvider router={router}>
            <Seeded seed={seed}>
              <RouterProvider router={router} />
            </Seeded>
          </SheetRouterProvider>
        </MoneyFormatProvider>
      </QueryClientProvider>
    </Mode>,
  )
  return {
    router,
    user: userEvent.setup(),
    creates,
    answerCreate: (response) => answer(response),
    saves,
    hold: (date) => held.add(date),
    release: (date, products) => {
      held.delete(date)
      gates.get(date)?.(products)
    },
  }
}

export const depthOf = (h: Harness): number => sheetDepth(h.router.state.location.state)
export const sale = () => screen.getByRole('dialog', { name: 'New sale' })

export async function addLine(h: Harness): Promise<void> {
  await h.user.click(await screen.findByRole('button', { name: 'Add Rosa' }))
}

/** Opens the customer search from the sale's Customer row. */
export async function openSearch(h: Harness): Promise<HTMLElement> {
  await h.user.click(await within(sale()).findByRole('button', { name: 'Change' }))
  return screen.findByRole('dialog', { name: 'Choose a customer' })
}

/** Types `query` in the search and taps its Create button; the form is the second Sheet. */
export async function createFrom(h: Harness, query: string): Promise<void> {
  const search = await openSearchIfClosed(h)
  await h.user.type(within(search).getByRole('searchbox', { name: 'Search customers' }), query)
  await h.user.click(within(search).getByRole('button', { name: `Create customer ${query}` }))
  await waitFor(() => expect(depthOf(h)).toBe(2))
  await screen.findByRole('dialog', { name: 'New customer' })
}

async function openSearchIfClosed(h: Harness): Promise<HTMLElement> {
  const open = screen.queryByRole('dialog', { name: 'Choose a customer' })
  return open ?? openSearch(h)
}

export const formDialog = () => screen.getByRole('dialog', { name: 'New customer' })
export const nameField = () => within(formDialog()).getByLabelText('Name')
export const phoneField = () => within(formDialog()).getByLabelText('Phone')
export const saveButton = () => within(formDialog()).getByRole('button', { name: 'Save' })
export const customerQuestion = () => screen.queryByText('Discard the customer?')
export const saleQuestion = () => screen.queryByText('Discard the sale?')

/** The system back gesture. */
export const back = (h: Harness) => act(() => h.router.navigate(-1))
