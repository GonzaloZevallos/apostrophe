/**
 * The one harness that mounts `CollectSheet` in a test. One
 * component holds `useSaleDraft` and `useNewSalePricing` over a faked `fetch`, the same structure as
 * `NewSaleSheetHost`, and opens the Sheet once the Sale is priced, as the host does on a tap on Collect: it takes the
 * `{date, total}` snapshot then (total is the goods total) and again on every reopening after Close.
 *
 * `fetch` is the harness's: Products (`/api/products?on=`, per date: a list, a 500, or held until
 * `release`), Pricing settings, suggestions and Stock answer here, a read can be broken (the Pricing
 * settings can also answer once and then fail or stay held), and every
 * other request goes to the test's own `fetch` handler (the payment methods and `POST /sales`).
 */

import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render } from '@testing-library/react'
import { useEffect, useLayoutEffect, useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { vi } from 'vitest'
import { SheetRouterProvider, SheetStackProvider } from '../components/useSheetStack'
import { MoneyFormatProvider } from '../format/MoneyFormatProvider'
import { HOME } from '../routes'
import type { CustomerView } from '../sales/newSaleView'
import type { PricedSale } from '../sales/pricing'
import type { DraftChoice } from '../sales/saleDraft'
import { lineEditOf } from '../sales/saleLines'
import { useNewSalePricing } from '../sales/useNewSalePricing'
import { type SaleDraftApi, useSaleDraft } from '../sales/useSaleDraft'
import type { Variety } from '../screens/Variedades'
import { renderWithViewport } from '../test-viewport'
import { aProduct } from './products'
import CollectSheet, { type SavedSale } from '../screens/ventas/CollectSheet'

export const TODAY = '2026-10-02'

type PriceEntry = NonNullable<Variety['current_price']>
export const priceEntry = (list: number): PriceEntry => ({
  id: 1,
  effective_from: '2026-09-01',
  list_price: list,
  bulk_price: null,
  bulk_minimum: null,
  vip_price: null,
})
export const productOf = (id: number, name: string, list: number | null): Variety =>
  aProduct({ id, name, archived: false, current_price: list === null ? null : priceEntry(list) })

export type Read = 'products' | 'settings' | 'suggestions' | 'stock'

/** What a date's Products read answers: the list, a 500, or nothing until `release(date)`. */
export type ProductsAnswer = readonly Variety[] | 'broken' | 'held'

export interface LineSpec {
  productId: number
  /** As typed in the quantity field. */
  quantity: string
  gift?: boolean
  /** A Special price, as typed in the line's detail. */
  special?: string
}

export interface CollectSpec {
  lines: readonly LineSpec[]
  /** What `GET /api/products?on=` answers for `date`; `call` counts that date's requests from 1. */
  products: readonly Variety[] | ((date: string, call: number) => ProductsAnswer)
  customerId?: number | null
  /** What the Sheet shows for the Customer; `null` while the name has not arrived. */
  customerName?: string | null
  proposal?: number | null
  initialChoice?: DraftChoice
  shipping?: string
  note?: string
  decimals?: number
  /** Reads that fail with a 500 whatever the date. */
  broken?: readonly Exclude<Read, 'products'>[]
  /** What the Pricing settings do after the answer the Sheet opens with: a later request (another date's)
   * fails with a 500, or never answers. */
  settingsLater?: 'broken' | 'held'
  /** The test's own requests (payment methods, `POST /sales`); `undefined` hands the request on. */
  fetch?: (path: string, init?: RequestInit) => Response | Promise<Response> | undefined
  /** The phone goes offline as the Sheet opens, so the reads the Sheet starts are paused. */
  offlineOnOpen?: boolean
  /** Told the draft after every change to it. */
  onDraft?: (draft: SaleDraftApi) => void
  onClose?: () => void
  onSaved?: (sale: SavedSale) => void
  onSavingChange?: (saving: boolean) => void
  /** Passed to the Sheet as it is: with none, it offers no way to choose a Customer. */
  onChooseCustomer?: () => void
  /**
   * Mounts Collect as a computer: the viewport and the Sheet's own `computer` together, as the host has
   * them. A test file that passes it calls `vi.unstubAllGlobals()` after each test.
   */
  computer?: boolean
}

export interface RenderedCollect {
  unmount: () => void
  /** The draft the Sheet and the pricing share. */
  draft: () => SaleDraftApi
  /** Every request made, as `METHOD path`. */
  requests: string[]
  /** Opens Collect again after Close, with a fresh snapshot of the Sale as it is now. */
  reopen: () => void
  /** Answers a Products read held for `date`. */
  release: (date: string) => void
}

/**
 * The draft lines, Products and shipping that price to the totals of `priced` (a `PricedSale` fixture of
 * a test): line 0 carries what is left of the goods once every other line took 500, and a sale whose
 * goods are 0 is gift lines. A line the fixture left unpriced is a Product with no price. Fixture
 * set-up for a test only: no production code is involved.
 */
export function casePricing(priced: PricedSale): Pick<CollectSpec, 'lines' | 'products' | 'shipping'> {
  const { total, shippingCharged } = priced.totals
  const shipping = Math.min(shippingCharged, total)
  const goods = total - shipping
  const others = priced.lines.slice(1).filter((line) => line.pricing !== null).length * 500
  const first = goods - others
  const exact = first % 5 === 0
  const lines: LineSpec[] = priced.lines.map((_line, index) => ({
    productId: 7 + index,
    quantity: index === 0 && (goods === 0 || exact) ? '2,5' : '1',
    gift: goods === 0 ? true : undefined,
  }))
  const products = priced.lines.map((line, index) =>
    productOf(7 + index, `Product ${7 + index}`, line.pricing === null ? null : index === 0 ? (exact ? (first * 2) / 5 : first) : 500),
  )
  return { lines, products, shipping: String(shipping).replace('.', ',') }
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

export function renderCollect(spec: CollectSpec): RenderedCollect {
  const { decimals = 0, customerId = null, proposal = null, shipping = '0', note = '', broken = [], computer = false } = spec
  const customerName = spec.customerName === undefined ? 'Ana Paz' : spec.customerName
  const requests: string[] = []
  const calls = new Map<string, number>()
  const gates = new Map<string, () => void>()
  let settingsCalls = 0
  const productsOn = spec.products

  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const path = String(input)
      requests.push(`${init?.method ?? 'GET'} ${path}`)
      const own = spec.fetch?.(path, init)
      if (own !== undefined) return Promise.resolve(own)
      if (path === '/pricing-settings') {
        settingsCalls += 1
        const later = settingsCalls > 1 ? spec.settingsLater : undefined
        if (later === 'held') return new Promise<Response>(() => undefined)
        return Promise.resolve(
          later === 'broken' || broken.includes('settings')
            ? json(500, {})
            : json(200, { is_bulk_pricing: true, is_vip_customers: false }),
        )
      }
      if (path === '/stock') {
        return Promise.resolve(broken.includes('stock') ? json(500, {}) : json(200, { total: 0, entries: [], products: [] }))
      }
      if (/^\/sales\/suggestions/.test(path)) {
        return Promise.resolve(
          broken.includes('suggestions')
            ? json(500, {})
            : json(200, { recent_customer_ids: [], most_sold_product_ids: [7, 8], last_payment_method_id: null }),
        )
      }
      if (path.startsWith('/api/products?on=')) {
        const date = decodeURIComponent(path.slice('/api/products?on='.length))
        const call = (calls.get(date) ?? 0) + 1
        calls.set(date, call)
        const answer = typeof productsOn === 'function' ? productsOn(date, call) : productsOn
        if (answer === 'broken') return Promise.resolve(json(500, {}))
        if (answer === 'held') {
          // Released with the answer the date gives its next request, which must be a list.
          return new Promise<Response>((resolve) => {
            gates.set(date, () => {
              const later = typeof productsOn === 'function' ? productsOn(date, call + 1) : productsOn
              resolve(typeof later === 'string' ? json(500, {}) : json(200, later))
            })
          })
        }
        return Promise.resolve(json(200, answer))
      }
      return Promise.reject(new Error(`unexpected request: ${path}`))
    }),
  )

  let current: SaleDraftApi | null = null
  let reopen: () => void = () => undefined

  function Host() {
    const draft = useSaleDraft({ today: TODAY, customerId, shipping })
    const customer: CustomerView =
      customerId === null ? { kind: 'none' } : { kind: 'known', name: 'Ana Paz', typeId: null, typeName: null }
    const { pricing, lineProblems, nameOf } = useNewSalePricing({ state: draft.state, customer })
    const { proposeMethod, setChoice, addProduct, writeQuantity, editLine, setNote } = draft
    useEffect(() => {
      proposeMethod(proposal)
      if (spec.initialChoice !== undefined) setChoice(spec.initialChoice)
      for (const line of spec.lines) {
        addProduct(line.productId)
        writeQuantity(line.productId, line.quantity, false)
        if (line.gift === true || line.special !== undefined) {
          const edited = lineEditOf(
            { quantityText: line.quantity, gift: line.gift === true, specialText: line.special ?? '' },
            'gram',
            { symbol: '$', decimals },
          )
          if (!edited.ok) throw new Error(`the line ${line.productId} cannot be edited: ${JSON.stringify(edited.refusal)}`)
          editLine(line.productId, edited.edit)
        }
      }
      setNote(note)
    }, [proposeMethod, setChoice, addProduct, writeQuantity, editLine, setNote])
    useEffect(() => {
      current = draft
      spec.onDraft?.(draft)
    }, [draft])
    const shown = pricing.kind === 'priced'
    // A layout effect of the parent runs before the Sheet's own reads subscribe (a passive effect).
    useLayoutEffect(() => {
      if (shown && spec.offlineOnOpen === true) onlineManager.setOnline(false)
    }, [shown])
    // The snapshot is taken as the host's `onCollect` takes it, the first time the Sale is priced and on each reopening.
    const [opened, setOpened] = useState<{ date: string; total: number } | null>(null)
    const [wanted, setWanted] = useState(true)
    useEffect(() => {
      reopen = () => setWanted(true)
    }, [])
    if (wanted && opened === null && pricing.kind === 'priced') {
      setOpened({ date: draft.state.date, total: pricing.sale.totals.goods })
    }
    if (opened === null || !wanted) return null
    return (
      <CollectSheet
        draft={draft}
        pricing={pricing}
        lineProblems={lineProblems}
        nameOf={nameOf}
        opened={opened}
        customerName={customerName}
        onClose={() => {
          setOpened(null)
          setWanted(false)
          spec.onClose?.()
        }}
        onSaved={spec.onSaved ?? (() => undefined)}
        onSavingChange={spec.onSavingChange ?? (() => undefined)}
        onChooseCustomer={spec.onChooseCustomer}
        computer={computer}
        computerClass="pantalla cobro-modal"
        computerDialog
      />
    )
  }

  const router = createMemoryRouter(
    [
      {
        path: HOME,
        element: (
          <SheetStackProvider>
            <Host />
          </SheetStackProvider>
        ),
      },
    ],
    { initialEntries: [HOME] },
  )
  const mount = () =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MoneyFormatProvider format={{ symbol: '$', decimals }}>
          <SheetRouterProvider router={router}>
            <RouterProvider router={router} />
          </SheetRouterProvider>
        </MoneyFormatProvider>
      </QueryClientProvider>,
    )
  const view = computer ? renderWithViewport('computer', mount) : mount()
  return {
    unmount: view.unmount,
    draft: () => {
      if (current === null) throw new Error('the Sheet is not mounted')
      return current
    },
    requests,
    reopen: () => act(() => reopen()),
    release: (date) => {
      const open = gates.get(date)
      if (open === undefined) throw new Error(`products for ${date} were not asked for`)
      gates.delete(date)
      act(() => open())
    },
  }
}
