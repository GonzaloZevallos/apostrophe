/**
 * The error `NuevaVenta`'s Save catches, recorded (`docs/product/error-records.md`). A 201 whose
 * body is `null` makes `saved.id` throw after the mutation has succeeded. Only tests mount this
 * screen, so `CollectSheet.test.tsx` covers the save the running app makes.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest'
import { keys } from '../../api/keys'
import { choosePaid, choosePaymentMethod } from '../../components/selectorTestKit'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { queryClient } from '../../queryClient'
import { SALE_NEW } from '../../routes'
import { withPaymentMethods } from '../../test-payment-methods'
import { stubViewport } from '../../test-viewport'
import { aProduct } from '../../test/products'
import NuevaVenta from './NuevaVenta'

const ME = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-02', money: { symbol: '$', decimals: 0 } }
const ROSA = aProduct({
  id: 1,
  name: 'Rosa',
  current_price: {
    id: 9,
    effective_from: '2026-09-01',
    list_price: 1000,
    bulk_price: null,
    bulk_minimum: null,
    vip_price: null,
  },
})

// The stack of an error thrown under test names files that are not the app's, so it would be
// ignored as foreign (see `errorReports/report.test.ts`).
const stackTraceLimit = Error.stackTraceLimit
Error.stackTraceLimit = 0
afterAll(() => {
  Error.stackTraceLimit = stackTraceLimit
})

// The sender knows there is a Session by `me` in the app's own cache, not the screen's client.
beforeEach(() => {
  stubViewport('phone')
  queryClient.setQueryData(keys.me(), ME)
})

afterEach(() => {
  document.documentElement.classList.remove('html--formulario-fijo')
  vi.unstubAllGlobals()
  queryClient.clear()
})

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

test('a save that fails unexpectedly after it was accepted sends one report and shows the generic error', async () => {
  const fetchMock = vi.fn(
    withPaymentMethods((path: string, init?: RequestInit) => {
      if (path === '/error-reports') return Promise.resolve(new Response(null, { status: 204 }))
      if (init?.method === 'POST' && path === '/sales') return Promise.resolve(json(201, null))
      if (path.startsWith('/api/products?on=')) return Promise.resolve(json(200, [ROSA]))
      if (path === '/pricing-settings') {
        return Promise.resolve(json(200, { is_bulk_pricing: false, is_vip_customers: false }))
      }
      return Promise.resolve(json(200, []))
    }),
  )
  vi.stubGlobal('fetch', fetchMock)
  const router = createMemoryRouter(
    [
      {
        element: (
          <MoneyFormatProvider format={ME.money}>
            <Outlet context={ME} />
          </MoneyFormatProvider>
        ),
        children: [{ path: SALE_NEW, element: <NuevaVenta /> }],
      },
    ],
    { initialEntries: [SALE_NEW] },
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SheetRouterProvider router={router}>
        <RouterProvider router={router} />
      </SheetRouterProvider>
    </QueryClientProvider>,
  )
  const user = userEvent.setup()

  await user.click(await screen.findByRole('button', { name: /Line 1 product/ }))
  await user.click(await screen.findByRole('button', { name: /Rosa/ }))
  await user.type(screen.getByLabelText('Line 1 grams'), '3')
  await choosePaid(userEvent)
  await choosePaymentMethod(userEvent, 'Cash')
  await user.click(screen.getByRole('button', { name: 'Save sale' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong. Try again.')
  const reports = fetchMock.mock.calls.filter(([path]) => path === '/error-reports')
  expect(reports.map(([, init]) => (JSON.parse(String(init?.body)) as { kind: unknown }).kind)).toEqual(['TypeError'])
})
