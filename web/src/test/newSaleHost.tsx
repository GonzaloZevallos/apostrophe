/**
 * Test harness for the New sale host's screen tests: `NewSaleSheetHost` in a memory data router under
 * the gated layout's providers, `fetch` faked (the reads, the customers, `POST /customers` that a test
 * can answer or hold, `POST /sales` recorded and answered 201 unless a test makes it fail on the network or holds
 * it until `answerSave`, and the Products read a test can answer per date or hold). A test can also replace the
 * Sales list the host leaves to, and reads the one `QueryClient`.
 * Shared by `NewSaleSheetHost.create.test.tsx`, `.leave.test.tsx`, `.refused.test.tsx`, `.saving.test.tsx` and
 * `.landing.test.tsx` (which picks the entry the host was opened from with `start`).
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Outlet, createMemoryRouter, RouterProvider, type InitialEntry } from 'react-router'
import { StrictMode, useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { vi } from 'vitest'
import type { Me } from '../api/me'
import { inAppState } from '../components/inAppState'
import { SheetRouterProvider, sheetDepth } from '../components/useSheetStack'
import FlashProvider from '../flash/FlashProvider'
import { MoneyFormatProvider } from '../format/MoneyFormatProvider'
import { CUSTOMER, CUSTOMERS, HOME, SALE_NEW, SALES } from '../routes'
import { FORMAT, PRODUCTS, TODAY } from '../screens/ventas/renderNuevaVentaSheet'
import type { Variety } from '../screens/Variedades'
import NewSaleSheetHost from '../screens/ventas/NewSaleSheetHost'
import { PHONE_COUNTRIES } from '../screens/stubFetchWithSettings'
import { Seeded } from './Seeded'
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
  /** Answers the held `POST /sales` (when mounted with `save: 'held'`); `'network'` rejects as a lost connection does. */
  answerSave: (response: Response | 'network') => void
  /** How many times the New sale route element mounted and unmounted (a strict test counts both twice). */
  lifecycle: { mounted: number; unmounted: number }
  /** Changes the `today` the outlet's `me` carries, as a Business's day turning over does. */
  setToday: (today: string) => void
  /** The one client the host and the list share. */
  client: QueryClient
  /** Holds the Products answer of one date from now on (a request already answered is not undone). */
  hold: (date: string) => void
  /** Answers the held Products read of that date with these products. */
  release: (date: string, products?: readonly Variety[]) => void
}

/** The date a `GET /api/products?on=` asks for. */
const dateOf = (url: string): string => decodeURIComponent(url.slice(url.indexOf('=') + 1))

/** The place below the host and the host's own entry, whose state says where it was opened from. */
function entriesFrom(start: { pathname: string }, entry: object): InitialEntry[] {
  return [start.pathname, { pathname: SALE_NEW, state: inAppState(start, entry) }]
}

/** The host on `/sales/new` over the list, with Ana as the one customer and a `POST /customers` that answers `create`. */
export function mountHost({
  holdCreate = false,
  create = () => json(201, NEW_CUSTOMER),
  productsOn = () => PRODUCTS,
  holdProducts = [],
  save = 'created',
  sales = <h1>Sales list</h1>,
  serve,
  strict = false,
  seed,
  entry = {},
  start = { pathname: SALES },
}: {
  /** Fills the host's query client before the host first renders, so a test starts with a Customer already cached. */
  seed?: (client: QueryClient) => void
  /** What rides beside the in-app marker in the entry's history state: `newSaleFor(id)` for an opening Customer. */
  entry?: object
  /** The place the host was opened from, one entry below it; `null` is an entry with no state and nothing below. */
  start?: { pathname: string } | null
  /** Renders under `<StrictMode>`, as the crossing tests do. */
  strict?: boolean
  holdCreate?: boolean
  /** What `POST /sales` does: answers 201, fails on the network, or never answers until `answerSave`. */
  save?: 'created' | 'network' | 'held'
  /** What the Sales route draws, where the host leaves to: a test's list that reads `GET /sales`. */
  sales?: ReactNode
  create?: () => Response
  /** Answers first: a request it returns nothing for falls through to the defaults below. */
  serve?: (url: string, init?: RequestInit) => Response | Promise<Response> | undefined
  /** The Products every date answers; `PRODUCTS` unless a test replaces it. */
  productsOn?: (date: string) => readonly Variety[]
  /** Dates whose Products read never answers until `release`. */
  holdProducts?: readonly string[]
} = {}): Harness {
  const lifecycle = { mounted: 0, unmounted: 0 }
  let me: Me = ME
  const meListeners = new Set<() => void>()
  const subscribeMe = (listener: () => void) => {
    meListeners.add(listener)
    return () => void meListeners.delete(listener)
  }
  const MeOutlet = () => <Outlet context={useSyncExternalStore(subscribeMe, () => me)} />
  const Lifecycle = ({ children }: { children: ReactNode }) => {
    useEffect(() => {
      lifecycle.mounted += 1
      return () => void (lifecycle.unmounted += 1)
    }, [])
    return children
  }
  const creates: unknown[] = []
  const saves: unknown[] = []
  const held = new Set<string>(holdProducts)
  const gates = new Map<string, (products?: readonly Variety[]) => void>()
  let answer: (response: Response) => void = () => undefined
  let answerSavePost: (response: Response | 'network') => void = () => undefined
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
        if (save === 'network') return Promise.reject(new TypeError('network down'))
        if (save === 'held') {
          return new Promise<Response>((resolve, reject) => {
            answerSavePost = (response) => (response === 'network' ? reject(new TypeError('network down')) : resolve(response))
          })
        }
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
      {
        element: (
          <FlashProvider>
            <MeOutlet />
          </FlashProvider>
        ),
        children: [
          { path: HOME, element: <h1>Home</h1> },
          { path: SALES, element: sales },
          { path: CUSTOMERS, element: <h1>Customers</h1> },
          { path: CUSTOMER, element: <h1>Customer file</h1> },
          { path: SALE_NEW, element: <Lifecycle><NewSaleSheetHost /></Lifecycle> },
        ],
      },
    ],
    start === null
      ? { initialEntries: [{ pathname: SALE_NEW }], initialIndex: 0 }
      : { initialEntries: entriesFrom(start, entry), initialIndex: 1 },
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const Mode = ({ children }: { children: ReactNode }) => (strict ? <StrictMode>{children}</StrictMode> : children)
  render(
    <Mode>
      <QueryClientProvider client={client}>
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
    lifecycle,
    setToday: (today) => {
      me = { ...ME, today }
      act(() => meListeners.forEach((listener) => listener()))
    },
    answerSave: (response) => answerSavePost(response),
    client,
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

/** The dialog's own Collect button, the one that sends the sale. */
export const tapCollect = (h: Harness) =>
  h.user.click(within(screen.getByRole('dialog', { name: /^The sale/ })).getByRole('button', { name: /^Collect/ }))

/** Opens Collect from the bar and picks a Payment method by its name. */
export async function chooseMethod(h: Harness, name: string): Promise<void> {
  await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
  const dialog = await screen.findByRole('dialog', { name: /^The sale/ })
  await h.user.click(await within(dialog).findByRole('button', { name: /^How they pay/ }))
  await h.user.click(await screen.findByRole('button', { name }))
}

/** A line, Collect, Cash and the save tapped. */
export async function saveSale(h: Harness): Promise<void> {
  await addLine(h)
  await chooseMethod(h, 'Cash')
  await tapCollect(h)
}
