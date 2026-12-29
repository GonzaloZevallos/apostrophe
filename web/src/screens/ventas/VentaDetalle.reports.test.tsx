/**
 * The error `NuevaVentaCliente` catches, recorded (`docs/product/error-records.md`), through its
 * one live mount: Assign customer on the Sale detail. `fetch` resolving nothing for the write makes
 * `api/client.ts` throw a real `TypeError`: a rejected `fetch` would be a `NetworkError`, which is
 * expected and not recorded.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest'
import { keys } from '../../api/keys'
import SALE_DETAIL from '../../api/fixtures/sale-detail.json'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { flashLayoutRoute } from '../../test/flashLayoutRoute'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { queryClient } from '../../queryClient'
import { CUSTOMERS, pathTo, SALE } from '../../routes'
import { PHONE_COUNTRIES } from '../stubFetchWithSettings'
import VentaDetalle from './VentaDetalle'

// The stack of an error thrown under test names files that are not the app's, so it would be
// ignored as foreign (see `errorReports/report.test.ts`).
const stackTraceLimit = Error.stackTraceLimit
Error.stackTraceLimit = 0
afterAll(() => {
  Error.stackTraceLimit = stackTraceLimit
})

// The sender knows there is a Session by `me` in the app's own cache, not the screen's client.
beforeEach(() => {
  queryClient.setQueryData(keys.me(), { email: 'ana@x.com' })
})

afterEach(() => {
  vi.unstubAllGlobals()
  queryClient.clear()
})

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

test('creating a Customer that fails unexpectedly sends one report and shows the generic error', async () => {
  const fetchMock = vi.fn(async (path: string, init?: RequestInit): Promise<Response> => {
    if (path === '/error-reports') return new Response(null, { status: 204 })
    if ((init?.method ?? 'GET') !== 'GET') return undefined as unknown as Response
    if (path.startsWith(pathTo(CUSTOMERS))) return jsonResponse(200, [])
    if (path === '/phone-countries') return jsonResponse(200, PHONE_COUNTRIES)
    return jsonResponse(200, { ...SALE_DETAIL, customer: null })
  })
  vi.stubGlobal('fetch', fetchMock)
  const user = userEvent.setup()
  const router = createMemoryRouter([flashLayoutRoute([{ path: SALE, element: <VentaDetalle /> }])], {
    initialEntries: [pathTo(SALE, { id: 10 })],
  })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>
        <SheetRouterProvider router={router}>
          <RouterProvider router={router} />
        </SheetRouterProvider>
      </MoneyFormatProvider>
    </QueryClientProvider>,
  )

  await user.click(await screen.findByRole('button', { name: 'Assign customer' }))
  await user.click(screen.getByRole('button', { name: 'New customer' }))
  await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Ana')
  const create = screen.getByRole('button', { name: 'Create customer' })
  await waitFor(() => expect(create).toBeEnabled())
  await user.click(create)

  expect(await screen.findByRole('alert')).toHaveTextContent('Check the details and try again.')
  const reports = fetchMock.mock.calls.filter(([path]) => path === '/error-reports')
  expect(reports.map(([, init]) => (JSON.parse(String(init?.body)) as { kind: unknown }).kind)).toEqual(['TypeError'])
})
