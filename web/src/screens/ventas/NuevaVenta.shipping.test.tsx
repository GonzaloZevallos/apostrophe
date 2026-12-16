/**
 * The routed `NuevaVenta` still refuses a blank Shipping charged, and for any other unreadable text it
 * shows what `shippingRefusalOf` answers. The blank is the one deliberate difference between the screen
 * and the helper (the helper's blank is priced as $0 by `pricedSaleOf`, which no route mounts until the
 * GH-496 flip). Testing Library, `fetch` faked.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { SALES_TEXT } from '../../copy/sales'
import FlashProvider from '../../flash/FlashProvider'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { SALES, SALE_NEW } from '../../routes'
import { shippingRefusalOf } from '../../sales/shipping'
import { withPaymentMethods } from '../../test-payment-methods'
import { stubViewport } from '../../test-viewport'
import NuevaVenta from './NuevaVenta'
import { aProduct } from '../../test/products'

const ROSA = {
  ...aProduct(),
  id: 1,
  name: 'Rosa',
  unit: 'gram',
  current_price: { id: 9, effective_from: '2026-09-01', list_price: 1000, bulk_price: null, bulk_minimum: null },
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

let sales: string[] = []

beforeEach(() => {
  stubViewport('phone')
  sales = []
  vi.stubGlobal(
    'fetch',
    vi.fn(
      withPaymentMethods((path: string, init?: RequestInit) => {
        const method = init?.method ?? 'GET'
        if (method === 'GET' && path === '/api/products?on=2026-10-02') return Promise.resolve(jsonResponse(200, [ROSA]))
        if (method === 'GET' && path === '/customers') return Promise.resolve(jsonResponse(200, []))
        if (method === 'GET' && path === '/pricing-settings') {
          return Promise.resolve(jsonResponse(200, { is_bulk_pricing: false, is_vip_customers: false }))
        }
        if (method === 'POST' && path === '/sales') sales.push(path)
        return Promise.reject(new Error(`unexpected request: ${method} ${path}`))
      }),
    ),
  )
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function renderSale(decimals: number) {
  const money = { symbol: '$', decimals }
  const me = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-02', money }
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(
    [
      { path: SALES, element: <h1>Lista de ventas</h1> },
      {
        element: (
          <FlashProvider>
            <MoneyFormatProvider format={money}>
              <Outlet context={me} />
            </MoneyFormatProvider>
          </FlashProvider>
        ),
        children: [{ path: SALE_NEW, element: <NuevaVenta /> }],
      },
    ],
    { initialEntries: [SALES, SALE_NEW], initialIndex: 1 },
  )
  render(
    <QueryClientProvider client={queryClient}>
      <SheetRouterProvider router={router}>
        <RouterProvider router={router} />
      </SheetRouterProvider>
    </QueryClientProvider>,
  )
  return money
}

const ROWS = [0, 2].flatMap((decimals) => ['', '-5', 'abc', '1,234'].map((text) => ({ decimals, text })))

test.each(ROWS)('shipping $text at $decimals decimals is refused as the helper says', async ({ decimals, text }) => {
  const user = userEvent.setup()
  const format = renderSale(decimals)
  await user.click(await screen.findByRole('button', { name: /Line 1 product/ }))
  await user.click(await screen.findByRole('button', { name: /Rosa/ }))
  await user.type(screen.getByLabelText('Line 1 grams'), '3')
  await user.clear(screen.getByLabelText('Shipping'))
  if (text !== '') await user.type(screen.getByLabelText('Shipping'), text)
  await user.click(screen.getByRole('button', { name: 'Save sale' }))

  const refusal = shippingRefusalOf(text, format)
  if (text === '') {
    // The one deliberate difference: the helper answers null for a blank, the routed screen still refuses it.
    expect(refusal).toBeNull()
    expect(await screen.findByRole('alert')).toHaveTextContent(SALES_TEXT.shippingNotNegative)
  } else {
    expect(refusal).not.toBeNull()
    expect(await screen.findByRole('alert')).toHaveTextContent(refusal ?? '')
  }
  expect(sales).toHaveLength(0)
})
