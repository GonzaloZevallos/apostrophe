/**
 * The one harness that mounts the Stock entry form in a test, in the three hosts it has: `open` (the
 * form's open route, nothing locked), `sheet` (the real `EntradaStock` route, whose `ContentArea` is the
 * loading owner) and `step` (`OnboardingStepRoute slug="stock"` inside the real onboarding context, whose
 * `OnboardingStep` `ContentArea` is the owner). It renders no `ContentArea` of its own.
 *
 * `fetch` is the harness's, matched on the exact method, path and query: `GET /api/products`,
 * `GET /api/products?archived=true`, `GET /stock`, `GET /onboarding-progress`, `POST /stock/entries` and,
 * with an `initial` entry, `GET` and `PUT /stock/entries/{id}`. Any other request is recorded, rejects with
 * `unexpected request: <METHOD> <path>` and fails the test in the `afterEach` below, so a screen that turns
 * the rejection into its offline state cannot hide it. Every request is recorded. Each read can be held
 * until `release`, and `release` can give the answer the next read of it gets.
 */

import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { afterEach, expect, vi } from 'vitest'
import type { Me } from '../api/me'
import type { OnboardingProgress, StepSlug, StepState } from '../api/onboarding'
import type { StockEntry, StockEntryInput, StockView } from '../api/stock'
import { SheetRouterProvider, SheetStackProvider } from '../components/useSheetStack'
import FlashProvider from '../flash/FlashProvider'
import { MoneyFormatProvider } from '../format/MoneyFormatProvider'
import { CONTENT_AREA } from '../mobile-standard/contentArea'
import { HOME, ONBOARDING, ONBOARDING_STOCK, pathTo, STOCK_ENTRY, STOCK_ENTRY_NEW } from '../routes'
import EntradaStock from '../screens/EntradaStock'
import OnboardingLayout from '../screens/onboarding/OnboardingLayout'
import { OnboardingStepRoute } from '../screens/onboarding/OnboardingRoutes'
import StockEntryForm from '../screens/StockEntryForm'
import { ProductsSearchProvider } from '../screens/varieties/productsSearch'
import type { Variety } from '../screens/Variedades'
import { SHOWN_EN } from './shownLanguage'

export const TODAY = '2026-10-03'

/**
 * The Stock entry quantity input once its Product is chosen and its Unit is known: the field's own
 * accessible name starts `Quantity of {product} ` only then (D-69509906). A test types or reads a
 * figure only through this wait, never through the bare name `Quantity` (the pending field).
 */
export async function readyQuantity(product: string): Promise<HTMLElement> {
  const escaped = product.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return screen.findByRole('textbox', { name: new RegExp(`^Quantity of ${escaped} `) })
}

const ME: Me = { email: 'ana@x.com', business_name: 'La Huerta', today: TODAY, shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }

export type Host = 'open' | 'sheet' | 'step'

/** The reads the harness answers and can hold. */
export type Read = 'products' | 'archived' | 'stock' | 'progress'

interface Answers {
  products: readonly Variety[]
  archived: readonly Variety[]
  stock: StockView
  progress: OnboardingProgress
}

export interface StockFormSpec {
  products: readonly Variety[]
  archived: readonly Variety[]
  stock: StockView
  host: Host
  /** The entry being edited, on `open` and `sheet`. */
  initial?: StockEntry
  /** What the Onboarding answers on `step`; by default the Stock step is the one pending, aimed at the first Product. */
  progress?: OnboardingProgress
  /** Reads held from the first request, until `release`. */
  held?: readonly Read[]
  /** The business's Money format; two decimals are the only other the form's cost line needs. */
  money?: Me['money']
  /** What the form's `onDirtyChange` is given, on `open`. */
  onDirtyChange?: (dirty: boolean) => void
}

export interface RecordedRequest {
  method: string
  path: string
  body: unknown
}

export interface StockFormHarness {
  client: QueryClient
  /** Every request made, in order. */
  requests: readonly RecordedRequest[]
  /** No `POST` or `PUT` has been sent. */
  expectNothingSent: () => void
  /** The JSON body of the last `POST` or `PUT`. */
  lastBody: () => unknown
  /** The next requests of the read wait until `release`. */
  hold: (read: Read) => void
  /** Answers what waits on the read with its current answer and gives `next`, if any, to the reads after it. */
  release: <R extends Read>(read: R, next?: Answers[R]) => void
  /** The content area that carries `aria-busy`, or null when none does. */
  busyOwner: () => HTMLElement | null
  /** The requests no route matched, taken (and forgotten) by the test that expects them. */
  takeUnmatched: () => string[]
}

const ORDER: StepSlug[] = ['variety', 'stock', 'header_footer', 'bot', 'partner', 'categories']

function stockStepProgress(products: readonly Variety[]): OnboardingProgress {
  const states: StepState[] = ['done', 'pending', 'pending', 'pending', 'pending', 'pending']
  const target = products[0]
  return {
    offered: true,
    over: false,
    count: 1,
    resume: 'stock',
    steps: ORDER.map((step, index) => ({ step, state: states[index] ?? 'pending' })),
    can_skip_rest: false,
    products_count: products.length,
    stock_entries_count: 0,
    price_target: null,
    priced_target: null,
    stock_target: target === undefined ? null : { id: target.id, name: target.name },
  }
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

interface Gate {
  held: boolean
  waiting: (() => void)[]
}

let unmatched: string[] = []

afterEach(() => {
  cleanup()
  onlineManager.setOnline(true)
  vi.unstubAllGlobals()
  const left = unmatched
  unmatched = []
  expect(left).toEqual([])
})

export function renderStockForm(spec: StockFormSpec): StockFormHarness {
  const me: Me = { ...ME, money: spec.money ?? ME.money }
  const answers: Answers = {
    products: spec.products,
    archived: spec.archived,
    stock: spec.stock,
    progress: spec.progress ?? stockStepProgress(spec.products),
  }
  const gates: Record<Read, Gate> = {
    products: { held: false, waiting: [] },
    archived: { held: false, waiting: [] },
    stock: { held: false, waiting: [] },
    progress: { held: false, waiting: [] },
  }
  for (const read of spec.held ?? []) gates[read].held = true
  const requests: RecordedRequest[] = []

  /** A read answers now, or when `release` comes, with the answer the read has by then. */
  function read<R extends Read>(which: R): Promise<Response> {
    const gate = gates[which]
    if (!gate.held) return Promise.resolve(json(200, answers[which]))
    return new Promise<Response>((resolve) => {
      gate.waiting.push(() => resolve(json(200, answers[which])))
    })
  }

  function saved(body: StockEntryInput, id: number): StockEntry {
    const product = spec.products.find((candidate) => candidate.id === body.product_id)
    if (product === undefined) throw new Error(`the harness has no Product ${body.product_id} to save an entry for`)
    return {
      id,
      date: body.date ?? TODAY,
      product_id: body.product_id,
      origin: body.origin,
      unit: product.unit,
      quantity: Number(body.quantity),
      total_cost: body.total_cost ?? null,
      cost_per_gram: null,
      note: body.note ?? null,
    }
  }

  const entryPath = spec.initial === undefined ? null : `/stock/entries/${spec.initial.id}`

  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const path = String(input)
      const method = init?.method ?? 'GET'
      const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
      requests.push({ method, path, body })
      const key = `${method} ${path}`
      if (key === 'GET /api/products') return read('products')
      if (key === 'GET /api/products?archived=true') return read('archived')
      if (key === 'GET /stock') return read('stock')
      if (key === 'GET /onboarding-progress') return read('progress')
      if (key === 'POST /stock/entries') return Promise.resolve(json(201, saved(body as StockEntryInput, 99)))
      if (spec.initial !== undefined && entryPath !== null) {
        if (key === `GET ${entryPath}`) return Promise.resolve(json(200, spec.initial))
        if (key === `PUT ${entryPath}`) return Promise.resolve(json(200, saved(body as StockEntryInput, spec.initial.id)))
      }
      unmatched.push(key)
      return Promise.reject(new Error(`unexpected request: ${key}`))
    }),
  )

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })

  function Provide() {
    return (
      <FlashProvider>
        <MoneyFormatProvider format={me.money}>
          <ProductsSearchProvider>
            <Outlet context={me} />
          </ProductsSearchProvider>
        </MoneyFormatProvider>
      </FlashProvider>
    )
  }

  const initial = spec.initial
  const router =
    spec.host === 'open'
      ? createMemoryRouter([
          {
            path: HOME,
            element: (
              <SheetStackProvider>
                <MoneyFormatProvider format={me.money}>
                  {initial === undefined ? (
                    <StockEntryForm mode="nuevo" today={TODAY} onSaved={vi.fn()} onDirtyChange={spec.onDirtyChange} />
                  ) : (
                    <StockEntryForm mode="editar" initial={initial} entryId={String(initial.id)} today={TODAY} onSaved={vi.fn()} onDirtyChange={spec.onDirtyChange} />
                  )}
                </MoneyFormatProvider>
              </SheetStackProvider>
            ),
          },
        ])
      : spec.host === 'sheet'
        ? createMemoryRouter(
            [
              {
                element: <Provide />,
                children: [
                  { path: STOCK_ENTRY_NEW, element: <EntradaStock mode="nuevo" /> },
                  { path: STOCK_ENTRY, element: <EntradaStock mode="editar" /> },
                ],
              },
            ],
            { initialEntries: [initial === undefined ? STOCK_ENTRY_NEW : pathTo(STOCK_ENTRY, { id: initial.id })] },
          )
        : createMemoryRouter(
            [
              {
                element: <Provide />,
                children: [
                  {
                    path: ONBOARDING,
                    element: <OnboardingLayout />,
                    children: [{ path: 'stock', element: <OnboardingStepRoute slug="stock" /> }],
                  },
                ],
              },
            ],
            { initialEntries: [ONBOARDING_STOCK] },
          )

  render(
    <QueryClientProvider client={client}>
      <SheetRouterProvider router={router}>
        <RouterProvider router={router} />
      </SheetRouterProvider>
    </QueryClientProvider>,
  )

  return {
    client,
    requests,
    expectNothingSent: () => {
      expect(requests.filter(({ method }) => method === 'POST' || method === 'PUT')).toEqual([])
    },
    lastBody: () => {
      const writes = requests.filter(({ method }) => method === 'POST' || method === 'PUT')
      const last = writes[writes.length - 1]
      if (last === undefined) throw new Error('no POST or PUT was sent')
      return last.body
    },
    hold: (which) => {
      gates[which].held = true
    },
    release: (which, next) => {
      const gate = gates[which]
      gate.held = false
      const waiting = gate.waiting
      gate.waiting = []
      for (const answer of waiting) answer()
      if (next !== undefined) answers[which] = next
    },
    busyOwner: () => document.body.querySelector<HTMLElement>(`${CONTENT_AREA.any}[aria-busy]`),
    takeUnmatched: () => {
      const taken = unmatched
      unmatched = []
      return taken
    },
  }
}
