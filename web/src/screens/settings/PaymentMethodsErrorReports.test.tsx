/**
 * The errors Payment methods catches, recorded (`docs/product/error-records.md`): an unexpected
 * move sends one report and shows what a failed move shows. `fetch` resolving nothing for the
 * write makes `api/client.ts` throw a real `TypeError`: a rejected `fetch` would be a
 * `NetworkError`, which is expected and not recorded.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest'
import { keys } from '../../api/keys'
import type { Me } from '../../api/me'
import { queryClient } from '../../queryClient'
import { SETTINGS_PAYMENT_METHODS } from '../../routes'
import { stubViewport } from '../../test-viewport'
import { SHOWN_EN } from '../../test/shownLanguage'
import PaymentMethods from './PaymentMethods'

const ME: Me = { email: 'vos@lahuerta.com', business_name: 'La Huerta', today: '2026-10-02', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }

const METHODS = [
  { id: 1, name: 'Cash', icon: 'banknote', position: 1, in_use: true },
  { id: 2, name: 'Transfer', icon: 'bank', position: 2, in_use: false },
]

const MOVE_FAILED = "Couldn't move it. Try again."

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

/** Answers the list; every write gets `write`, the failure under test. */
function renderFailing(write: () => Promise<Response>): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/error-reports') return new Response(null, { status: 204 })
      if ((init?.method ?? 'GET') !== 'GET') return write()
      return new Response(JSON.stringify(METHODS), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }),
  )
  const router = createMemoryRouter([{ path: SETTINGS_PAYMENT_METHODS, element: <PaymentMethods /> }], {
    initialEntries: [SETTINGS_PAYMENT_METHODS],
  })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

/** The kinds of the reports sent so far. */
function reportedKinds(): unknown[] {
  return vi
    .mocked(fetch)
    .mock.calls.filter(([url, init]) => url === '/error-reports' && init?.method === 'POST')
    .map(([, init]) => (JSON.parse(String(init?.body)) as { kind: unknown }).kind)
}

test('a move that fails unexpectedly sends one report and shows that it could not move', async () => {
  renderFailing(() => Promise.resolve(undefined as unknown as Response))

  await userEvent.click(await screen.findByRole('button', { name: 'Move Cash down' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(MOVE_FAILED)
  await waitFor(() => expect(reportedKinds()).toEqual(['TypeError']))
})

test('a move that loses the connection shows that it could not move and sends no report', async () => {
  renderFailing(() => Promise.reject(new TypeError('Failed to fetch')))

  await userEvent.click(await screen.findByRole('button', { name: 'Move Cash down' }))

  expect(await screen.findByRole('alert')).toHaveTextContent(MOVE_FAILED)
  expect(reportedKinds()).toEqual([])
})
