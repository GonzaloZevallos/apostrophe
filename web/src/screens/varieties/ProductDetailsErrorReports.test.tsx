/**
 * The errors the price, Low-stock threshold and Catalog attributes writes of a Product catch,
 * recorded (`docs/product/error-records.md`): an unexpected one sends one report and shows what
 * the screen shows for any failure. `fetch` resolving nothing for a write makes `api/client.ts`
 * throw a real `TypeError`: a rejected `fetch` would be a `NetworkError`, which is expected and
 * not recorded.
 */

import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest'
import { keys } from '../../api/keys'
import { queryClient } from '../../queryClient'
import { VARIETY, VARIETY_PRICES, VARIETY_PRICE_NEW, pathTo } from '../../routes'
import { stubViewport } from '../../test-viewport'
import { type FetchImpl, ME, api, jsonResponse, renderVarieties, renderVarietiesInShell } from './renderVarieties'

const GENERIC_ERROR = 'Something went wrong. Try again.'
const PAGE = pathTo(VARIETY, { id: 1 })
const STOCK = {
  total: 18,
  entries: [],
  products: [{ product_id: 1, unit: 'gram', quantity: 18, status: 'low', sold_out_since: null, threshold: 20, days_left: 24 }],
}
const CATALOG = {
  text: 'texto',
  header: '',
  footer: '',
  products: [{ product_id: 1, name: '24K Gold', emoji: null, indica_share: null, aroma: null, shown: true, state: 'in' }],
}

// The stack of an error thrown under test names files that are not the app's, so it would be
// ignored as foreign (see `errorReports/report.test.ts`).
const stackTraceLimit = Error.stackTraceLimit
Error.stackTraceLimit = 0
afterAll(() => {
  Error.stackTraceLimit = stackTraceLimit
})

// The sender knows there is a Session by `me` in the app's own cache, not the harness's.
beforeEach(() => {
  stubViewport('computer')
  queryClient.setQueryData(keys.me(), ME)
})

afterEach(() => {
  vi.unstubAllGlobals()
  queryClient.clear()
})

/** The faked API for variety 1, taking reports; `overrides` replaces any one of its answers. */
function answering(overrides: Record<string, () => Response> = {}, write?: () => Promise<Response>): FetchImpl {
  const reads = api({
    'POST /error-reports': () => new Response(null, { status: 204 }),
    'GET /stock': () => jsonResponse(200, STOCK),
    'GET /catalog': () => jsonResponse(200, CATALOG),
    'GET /stock/products/1/movements': () => jsonResponse(200, []),
    ...overrides,
  })
  return (url, init) => {
    if (write !== undefined && url !== '/error-reports' && (init?.method ?? 'GET') !== 'GET') return write()
    return reads(url, init)
  }
}

const answersNothing = (): Promise<Response> => Promise.resolve(undefined as unknown as Response)

/** The kinds of the reports sent so far. */
function reportedKinds(): unknown[] {
  return vi
    .mocked(fetch)
    .mock.calls.filter(([url, init]) => url === '/error-reports' && init?.method === 'POST')
    .map(([, init]) => (JSON.parse(String(init?.body)) as { kind: unknown }).kind)
}

async function saveNewPrice(): Promise<void> {
  await userEvent.type(await screen.findByLabelText(/^List price/), '12000')
  await userEvent.click(screen.getByRole('button', { name: 'Save the price' }))
}

test('saving a price that fails unexpectedly sends one report and shows the generic error', async () => {
  renderVarieties([pathTo(VARIETY_PRICE_NEW, { id: 1 })], answering({}, answersNothing))

  await saveNewPrice()

  expect(await screen.findByText(GENERIC_ERROR)).toBeInTheDocument()
  await waitFor(() => expect(reportedKinds()).toEqual(['TypeError']))
})

test('deleting a price that fails unexpectedly sends one report and shows the generic error', async () => {
  renderVarieties([pathTo(VARIETY_PRICES, { id: 1 })], answering({}, answersNothing))

  const [newest] = await screen.findAllByRole('button', { name: 'Delete this price' })
  await userEvent.click(newest!)
  await userEvent.click(await screen.findByRole('button', { name: 'Yes, delete it' }))

  expect(await screen.findByText(GENERIC_ERROR)).toBeInTheDocument()
  await waitFor(() => expect(reportedKinds()).toEqual(['TypeError']))
})

test('saving the Low-stock threshold that fails unexpectedly sends one report and shows the generic error', async () => {
  renderVarietiesInShell([PAGE], answering({}, answersNothing))

  await userEvent.click(await screen.findByRole('button', { name: 'Edit warning' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Save the warning' }))

  expect(await screen.findByText(GENERIC_ERROR)).toBeInTheDocument()
  await waitFor(() => expect(reportedKinds()).toEqual(['TypeError']))
})

test('turning the Low-stock threshold off that fails unexpectedly sends one report and shows the generic error', async () => {
  renderVarietiesInShell([PAGE], answering({}, answersNothing))

  await userEvent.click(await screen.findByRole('switch', { name: 'Warn when running low' }))

  expect(await screen.findByText(GENERIC_ERROR)).toBeInTheDocument()
  await waitFor(() => expect(reportedKinds()).toEqual(['TypeError']))
})

test('saving the Catalog attributes that fails unexpectedly sends one report and shows the generic error', async () => {
  renderVarietiesInShell([PAGE], answering({}, answersNothing))

  await userEvent.click(await screen.findByRole('button', { name: 'Edit catalog' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Save the catalog' }))

  expect(await screen.findByText(GENERIC_ERROR)).toBeInTheDocument()
  await waitFor(() => expect(reportedKinds()).toEqual(['TypeError']))
})

test('saving a price with no connection shows the offline notice and sends no report', async () => {
  renderVarieties(
    [pathTo(VARIETY_PRICE_NEW, { id: 1 })],
    answering({}, () => Promise.reject(new TypeError('Failed to fetch'))),
  )

  await saveNewPrice()

  expect(await screen.findByText("You're offline")).toBeInTheDocument()
  expect(reportedKinds()).toEqual([])
})

/**
 * Saves the Low-stock threshold with the server refusing its decimals and the Unit unchanged, on
 * the app's own client, which reports a failed query. Resolves once the Stock reread is over.
 */
async function saveRefusedThreshold(reread: () => Response): Promise<void> {
  let stockReads = 0
  renderVarietiesInShell(
    [PAGE],
    answering({
      'GET /stock': () => {
        stockReads += 1
        return stockReads === 2 ? reread() : jsonResponse(200, STOCK)
      },
      'PUT /stock/products/1/threshold': () => jsonResponse(422, { code: 'quantity.too_many_decimals', detail: 'API words' }),
    }),
    queryClient,
  )

  await userEvent.click(await screen.findByRole('button', { name: 'Edit warning' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Save the warning' }))

  await waitFor(() => expect(stockReads).toBeGreaterThanOrEqual(2))
  await waitFor(() => expect(queryClient.isFetching()).toBe(0))
}

test('a Low-stock threshold refused for its decimals sends no report', async () => {
  await saveRefusedThreshold(() => jsonResponse(200, STOCK))

  await waitFor(() => expect(screen.getByRole('button', { name: 'Save the warning' })).toBeEnabled())
  expect(reportedKinds()).toEqual([])
})

test('a Stock reread that fails unexpectedly after that refusal sends one report', async () => {
  await saveRefusedThreshold(() => undefined as unknown as Response)

  expect(reportedKinds()).toEqual(['TypeError'])
})
