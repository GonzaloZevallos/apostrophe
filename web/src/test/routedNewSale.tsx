/**
 * Test harness for the routed New sale cases: the whole app (`<App />` over the real `router`
 * singleton and the module-level `queryClient`), reached with `router.navigate(path)` and rendered
 * through `renderWithViewport`, never a `matchMedia` stub of its own. `fetch` is faked here and only
 * here: every request is keyed `${METHOD} ${pathname}` (the query string is dropped), counted when it
 * starts, and answered from a default table; a test can `hold(key)` a call and `release(key)` it. A
 * request the table does not list is answered 404, recorded, and fails the test that made it.
 *
 * The harness registers its own `afterEach` at import. Vitest runs `afterEach` hooks as a stack, so it
 * runs before Testing Library's own cleanup, and it does the teardown in the one order that is safe:
 * snapshot the counts, unmount the app, reject the held calls, clear the client, leave the route, then
 * fail the test if any request was made after the unmount.
 * `newSaleHost.tsx` is imported from (`json`, `ANA`) and not changed.
 */

import { act, cleanup, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { afterEach, expect, vi } from 'vitest'
import type { Me } from '../api/me'
import App from '../App'
import { queryClient } from '../queryClient'
import { LOGIN, type Viewport } from '../routes'
import { router } from '../router'
import { FORMAT, PRODUCTS, TODAY } from '../screens/ventas/renderNuevaVentaSheet'
import { renderWithViewport } from '../test-viewport'
import { PHONE_COUNTRIES } from '../screens/stubFetchWithSettings'
import { METHODS_ANSWER } from '../test-payment-methods'
import panelFixture from '../api/fixtures/panel.json'
import { ANA, json } from './newSaleHost'
import { SHOWN_EN } from './shownLanguage'

export const BUSINESS_NAME = 'La Huerta'

const ME: Me = { email: 'ana@x.com', business_name: BUSINESS_NAME, today: TODAY, shown_language: SHOWN_EN, money: FORMAT }

type Answer = () => Response

/** How many Sales the fake's `POST /sales` took and its `DELETE /sales/:id` has not taken back. */
let landed = 0

const SOLD = 1000
const SOLD_TODAY = panelFixture.periods.today

function landSale(): Response {
  landed += 1
  return json(201, { id: 55 })
}

function takeBack(): Response {
  landed -= 1
  return new Response(null, { status: 204 })
}

/** The Panel with the Sales that landed counted in today's figures, as the server would answer it. */
function panelNow(): unknown {
  const today = { ...SOLD_TODAY, sales: SOLD_TODAY.sales + SOLD * landed, sales_count: SOLD_TODAY.sales_count + landed }
  return { ...panelFixture, periods: { ...panelFixture.periods, today } }
}

/** Ana as the server reads her: what the landed Sales left her owing. */
const anaNow = (): unknown => ({ ...ANA, balance: SOLD * landed, standing: landed > 0 ? 'owes' : 'settled' })

const ROSA_STOCK = 20

/** Rosa's stock, less one for each Sale that landed. */
const stockNow = (): unknown => ({
  total: ROSA_STOCK - landed,
  entries: [],
  products: [
    { product_id: 1, unit: 'gram', quantity: ROSA_STOCK - landed, status: 'ok', sold_out_since: null, threshold: null, days_left: null },
  ],
})

/** What each listed request answers when no test says otherwise; the first pattern that matches wins. */
const DEFAULTS: readonly (readonly [RegExp, Answer])[] = [
  [/^GET \/auth\/me$/, () => json(200, ME)],
  [/^GET \/panel$/, () => json(200, panelNow())],
  [/^GET \/pinned-catalog\/status$/, () => json(200, { status: null })],
  [/^GET \/first-run$/, () => json(200, { kind: 'none', checklist: [], import_notice: false, nothing_qualifies: false })],
  [/^GET \/pricing-settings$/, () => json(200, { is_bulk_pricing: true, is_vip_customers: false })],
  [/^GET \/sales$/, () => json(200, [])],
  [/^POST \/sales$/, () => landSale()],
  [/^DELETE \/sales\/\d+$/, () => takeBack()],
  [/^GET \/customers$/, () => json(200, [ANA])],
  [/^GET \/customers\/5$/, () => json(200, anaNow())],
  [/^GET \/customers\/5\/account$/, () => json(200, accountNow())],
  [/^GET \/api\/products$/, () => json(200, PRODUCTS)],
  [
    /^GET \/payments\/debtors$/,
    () => json(200, { total_owed: 0, sales_owing_count: 0, customer_count: 1, debtor_count: 0, buckets: { this_week: 0, days_8_30: 0, over_30: 0 }, debtors: [] }),
  ],
  [/^GET \/catalog$/, () => json(200, { text: null, header: '', footer: '', products: [] })],
  [/^GET \/catalog\/archived$/, () => json(200, [])],
  [
    /^GET \/pinned-catalog$/,
    () => json(200, { token_saved_on: null, own_chat: null, channel_chat: null, can_publish: false, publish_blocked_by: null, status: null }),
  ],
  [/^GET \/phone-countries$/, () => json(200, PHONE_COUNTRIES)],
  [/^GET \/api\/customer-types$/, () => json(200, [])],
  [/^GET \/stock$/, () => json(200, stockNow())],
  [/^GET \/api\/payment-methods$/, () => json(200, METHODS_ANSWER)],
  [
    /^GET \/api\/sales\/suggestions$/,
    () => json(200, { recent_customer_ids: [5], most_sold_product_ids: [1, 2, 3], last_payment_method_id: null }),
  ],
]

/** Ana's Account: one Sale row per Sale that landed. */
function accountNow(): unknown {
  const balance = SOLD * landed
  return {
    balance,
    owing_since: landed > 0 ? TODAY : null,
    standing: landed > 0 ? 'owes' : 'settled',
    age_days: landed > 0 ? 0 : null,
    still_owing: landed > 0 ? [{ sale_number: 1, date: TODAY, remaining: balance }] : [],
    rows:
      landed > 0
        ? [
            {
              kind: 'sale',
              date: TODAY,
              running_balance: balance,
              standing: 'owes',
              number: 1,
              sale: { id: 55, total: balance, how_paid: 'owing', payment_method: null },
            },
          ]
        : [],
  }
}

interface Waiting {
  resolve: (response: Response) => void
  reject: (reason: unknown) => void
}

const counts = new Map<string, number>()
const held = new Set<string>()
const waiting = new Map<string, Waiting[]>()
const unlisted: string[] = []
const once = new Map<string, (() => Promise<Response>)[]>()

function answerFor(key: string): Response | undefined {
  return DEFAULTS.find(([pattern]) => pattern.test(key))?.[1]()
}

const fake: typeof fetch = (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
  const key = `${method} ${new URL(url, 'http://localhost').pathname}`
  counts.set(key, (counts.get(key) ?? 0) + 1)
  const next = once.get(key)?.shift()
  if (next !== undefined) return next()
  if (held.has(key)) {
    return new Promise<Response>((resolve, reject) => {
      waiting.set(key, [...(waiting.get(key) ?? []), { resolve, reject }])
    })
  }
  const answer = answerFor(key)
  if (answer === undefined) {
    unlisted.push(key)
    return Promise.resolve(json(404, {}))
  }
  return Promise.resolve(answer)
}

/** How many times the key (`GET /panel`) was requested since the test began. */
export const calls = (key: string): number => counts.get(key) ?? 0

/** Answers the next call of this key with `answer` (before any hold); later calls get the default again. */
export function answerOnce(key: string, answer: () => Promise<Response>): void {
  once.set(key, [...(once.get(key) ?? []), answer])
}

/** Holds this key's next and later calls until `release`. */
export function hold(key: string): void {
  held.add(key)
}

/** Answers the held calls of this key (with its default answer when none is given) and stops holding it. */
export function release(key: string, response?: Response): void {
  held.delete(key)
  const pending = waiting.get(key) ?? []
  waiting.delete(key)
  for (const call of pending) {
    const answer = response?.clone() ?? answerFor(key)
    call.resolve(answer ?? json(404, {}))
  }
}

/** Fails naming each request the table does not list. */
export function expectNoUnlisted(): void {
  expect(unlisted, 'requests the fake does not list (answered 404)').toEqual([])
}

/**
 * Navigates the real router singleton to `path`, then renders the whole app in that viewport
 * (under `StrictMode` when `strict`). Returns the `userEvent` instance of the test.
 */
export async function mountApp(
  path: string,
  { viewport, strict = false }: { viewport: Viewport; strict?: boolean },
): Promise<ReturnType<typeof userEvent.setup>> {
  vi.stubGlobal('fetch', fake)
  await act(() => router.navigate(path))
  renderWithViewport(viewport, () => render(strict ? <StrictMode><App /></StrictMode> : <App />))
  return userEvent.setup()
}

function requestsAfter(snapshot: ReadonlyMap<string, number>): string[] {
  return [...counts].filter(([key, count]) => count > (snapshot.get(key) ?? 0)).map(([key]) => key)
}

afterEach(async () => {
  const snapshot = new Map(counts)
  try {
    cleanup()
    const aborted = new DOMException('The app was unmounted', 'AbortError')
    for (const pending of waiting.values()) for (const call of pending) call.reject(aborted)
    waiting.clear()
    held.clear()
    queryClient.clear()
    await act(() => router.navigate(LOGIN, { replace: true }))
    expect(requestsAfter(snapshot), 'requests made after the app was unmounted').toEqual([])
    expectNoUnlisted()
  } finally {
    counts.clear()
    once.clear()
    landed = 0
    unlisted.length = 0
    vi.unstubAllGlobals()
  }
})
