/**
 * The errors the Product screens catch, recorded (`docs/product/error-records.md`): an
 * unexpected one sends one report and shows what the screen shows for any failure. `fetch`
 * resolving nothing for a write makes `api/client.ts` throw a real `TypeError`: a rejected
 * `fetch` would be a `NetworkError`, which is expected and not recorded.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest'
import { keys } from '../../api/keys'
import { queryClient } from '../../queryClient'
import { VARIETY, pathTo } from '../../routes'
import { stubViewport } from '../../test-viewport'
import { type FetchImpl, ME, VARIETY_ROW, api, jsonResponse, renderVarietiesInShell } from './renderVarieties'
import VarietyNameForm from './VarietyNameForm'

const GENERIC_ERROR = 'Something went wrong. Try again.'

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

const STOCK = {
  total: 18,
  entries: [],
  products: [{ product_id: 1, unit: 'gram', quantity: 18, status: 'ok', sold_out_since: null, threshold: null, days_left: null }],
}

/** Every read the Product page makes; `product` overrides what `GET /api/products/1` answers,
 * as it is at the time of each read. */
function pageReads(product: object): FetchImpl {
  return api({
    'GET /api/products/1': () => jsonResponse(200, { ...VARIETY_ROW, ...product }),
    'GET /stock': () => jsonResponse(200, STOCK),
    'GET /stock?archived=true': () => jsonResponse(200, STOCK),
    'GET /stock/products/1/movements': () => jsonResponse(200, []),
    'GET /catalog': () => jsonResponse(200, { text: '', header: '', footer: '', products: [] }),
    'GET /catalog/archived': () => jsonResponse(200, []),
  })
}

/** Gives the write `call` the failure under test; `reads` answers everything else. */
function failing(call: string, write: () => Promise<Response>, reads: FetchImpl = api()): FetchImpl {
  return (url, init) => {
    if (url === '/error-reports') return Promise.resolve(new Response(null, { status: 204 }))
    if (`${init?.method ?? 'GET'} ${url}` === call) return write()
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

async function createAProduct(write: () => Promise<Response>): Promise<void> {
  vi.stubGlobal('fetch', vi.fn(failing('POST /api/products', write)))
  render(
    <QueryClientProvider client={new QueryClient()}>
      <VarietyNameForm onSaved={() => undefined} onDirtyChange={() => undefined} />
    </QueryClientProvider>,
  )
  await userEvent.type(screen.getByLabelText(/^Name/), 'Oil')
  await userEvent.click(screen.getByRole('button', { name: 'Add the product' }))
}

async function editTheProduct(write: () => Promise<Response>): Promise<void> {
  renderVarietiesInShell([pathTo(VARIETY, { id: 1 })], failing('PATCH /api/products/1', write, pageReads({ removal: null })))
  await userEvent.click(await screen.findByRole('button', { name: 'Edit product' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
}

async function restoreTheProduct(write: () => Promise<Response>): Promise<void> {
  const reads = pageReads({ archived: true, removal: null })
  renderVarietiesInShell([pathTo(VARIETY, { id: 1 })], failing('POST /api/products/1/restore', write, reads))
  await userEvent.click(await screen.findByRole('button', { name: 'Restore' }))
}

// Deleting and archiving share one confirmation and one catch, so this stands for both.
async function deleteTheProduct(write: () => Promise<Response>, product = { removal: 'delete' }): Promise<void> {
  renderVarietiesInShell([pathTo(VARIETY, { id: 1 })], failing('DELETE /api/products/1', write, pageReads(product)))
  await userEvent.click(await screen.findByRole('button', { name: 'Delete product' }))
  await userEvent.click(screen.getByRole('button', { name: 'Yes, delete it' }))
}

test.each([
  ['creating', createAProduct],
  ['editing', editTheProduct],
  ['restoring', restoreTheProduct],
  ['deleting', deleteTheProduct],
])(
  '%s a Product that fails unexpectedly sends one report and shows the generic error',
  async (_action, act) => {
    await act(answersNothing)

    expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC_ERROR)
    await waitFor(() => expect(reportedKinds()).toEqual(['TypeError']))
  },
)

test('a bug after the server accepted a new Product sends one report and shows the generic error', async () => {
  // A 201 with body `null`: reading the saved Product's id throws.
  await createAProduct(() => Promise.resolve(jsonResponse(201, null)))

  expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC_ERROR)
  await waitFor(() => expect(reportedKinds()).toEqual(['TypeError']))
})

test('editing a Product with no connection shows the offline notice and sends no report', async () => {
  await editTheProduct(() => Promise.reject(new TypeError('Failed to fetch')))

  expect(await screen.findByText("You're offline")).toBeInTheDocument()
  expect(reportedKinds()).toEqual([])
})

test('a delete refused because the Product has history sends no report', async () => {
  // As on the server: once refused, the page reads a Product that can only be archived.
  const product = { removal: 'delete' }
  await deleteTheProduct(() => {
    product.removal = 'archive'
    return Promise.resolve(jsonResponse(409, { code: 'variety.has_history' }))
  }, product)

  expect(await screen.findByRole('button', { name: 'Archive product' })).toBeInTheDocument()
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(reportedKinds()).toEqual([])
})
