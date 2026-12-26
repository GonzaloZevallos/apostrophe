/**
 * The errors the expense screens catch, recorded (`docs/product/error-records.md`): an
 * unexpected one sends one report and shows what the screen shows for any failure. `fetch`
 * resolving nothing for a write makes `api/client.ts` throw a real `TypeError`: a rejected
 * `fetch` would be a `NetworkError`, which is expected and not recorded.
 */

import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest'
import { keys } from '../../api/keys'
import { ERROR_GENERICO_MENSAJE } from '../../components/ErrorGenerico'
import { queryClient } from '../../queryClient'
import { EXPENSES, EXPENSE_NEW } from '../../routes'
import { stubViewport } from '../../test-viewport'
import { type FetchImpl, ME, chooseCategory, jsonResponse, renderExpenses } from './renderExpenses'

const CATEGORIES = [{ id: 1, name: 'Packaging' }]
const EXPENSE = { id: 9, spent_on: '2026-10-01', category_id: 1, amount: 4500, detail: 'Bolsas', payment_method: null }
const MONTH = { month: '2026-10', total: 4500, categories: [{ id: 1, name: 'Packaging', subtotal: 4500, expenses: [EXPENSE] }] }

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

/** Answers the reads; every write gets `write`, the failure under test. */
function failing(write: () => Promise<Response>): FetchImpl {
  return async (url, init) => {
    if (url === '/error-reports') return new Response(null, { status: 204 })
    if ((init?.method ?? 'GET') !== 'GET') return write()
    if (url.startsWith('/expenses?month=')) return jsonResponse(200, MONTH)
    if (url.startsWith('/expense-categories')) return jsonResponse(200, CATEGORIES)
    return jsonResponse(200, [])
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

async function saveNewExpense(): Promise<void> {
  await chooseCategory('Packaging')
  await userEvent.type(screen.getByLabelText('Amount'), '1000')
  await userEvent.click(screen.getByRole('button', { name: /^Save expense/ }))
}

test('saving an expense that fails unexpectedly sends one report and shows the generic error', async () => {
  renderExpenses([EXPENSE_NEW], failing(answersNothing))

  await saveNewExpense()

  expect(await screen.findByRole('alert')).toHaveTextContent(ERROR_GENERICO_MENSAJE)
  await waitFor(() => expect(reportedKinds()).toEqual(['TypeError']))
})

test('creating a category that fails unexpectedly sends one report and shows the generic error', async () => {
  renderExpenses([EXPENSE_NEW], failing(answersNothing))

  await userEvent.click(await screen.findByRole('button', { name: 'Create a new category' }))
  await userEvent.type(screen.getByLabelText('New category name'), 'Flete')
  await userEvent.click(screen.getByRole('button', { name: 'Create category' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(ERROR_GENERICO_MENSAJE)
  await waitFor(() => expect(reportedKinds()).toEqual(['TypeError']))
})

test('deleting an expense that fails unexpectedly sends one report and shows the generic error', async () => {
  renderExpenses([EXPENSES], failing(answersNothing))

  await userEvent.click(await screen.findByText('Bolsas'))
  await userEvent.click(await screen.findByRole('button', { name: 'Delete expense' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Yes, delete it' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(ERROR_GENERICO_MENSAJE)
  await waitFor(() => expect(reportedKinds()).toEqual(['TypeError']))
})

test('saving an expense with no connection shows the offline notice and sends no report', async () => {
  renderExpenses(
    [EXPENSE_NEW],
    failing(() => Promise.reject(new TypeError('Failed to fetch'))),
  )

  await saveNewExpense()

  expect(await screen.findByText("You're offline")).toBeInTheDocument()
  expect(reportedKinds()).toEqual([])
})
