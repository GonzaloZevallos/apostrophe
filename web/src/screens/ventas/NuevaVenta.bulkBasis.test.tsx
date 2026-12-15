/**
 * `NuevaVenta` reaches the Bulk minimum with the whole Sale (`sales.md`): the quantities of its
 * lines add up, so 5 of A and 5 of B at a minimum of 10 both take the bulk price, and the
 * preview follows every line added, removed or half-typed. Testing Library, `fetch` faked.
 */

import { pickProduct, productField } from './lineProduct'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import App from '../../App'
import { queryClient } from '../../queryClient'
import { router } from '../../router'
import { HOME, SALE_NEW } from '../../routes'
import { withPaymentMethods } from '../../test-payment-methods'
import { aProduct } from '../../test/products'

const ME = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-02', money: { symbol: '$', decimals: 0 } }

function product(id: number, name: string) {
  return {
    ...aProduct(),
    id,
    name,
    unit: 'gram',
    current_price: {
      id: 10 + id,
      effective_from: '2026-09-01',
      list_price: 14000,
      bulk_price: 13000,
      bulk_minimum: 10,
      vip_price: null,
      type_prices: [],
    },
  }
}

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

const LIST = '$ 14.000 x g'
const BULK = '$ 13.000 x g'

async function openSale(): Promise<ReturnType<typeof userEvent.setup>> {
  const handlers: Record<string, () => Response> = {
    'GET /auth/me': () => json(ME),
    'GET /api/products?on=2026-10-02': () => json([product(3, 'Jazmín'), product(4, 'Rosa')]),
    'GET /pricing-settings': () => json({ is_bulk_pricing: true, is_vip_customers: false }),
  }
  const mock = vi.fn((path: string, init?: RequestInit) => {
    const handler = handlers[`${init?.method ?? 'GET'} ${path}`]
    return handler === undefined
      ? Promise.reject(new Error(`unexpected request: ${path}`))
      : Promise.resolve(handler())
  })
  vi.stubGlobal('fetch', withPaymentMethods(mock))
  await act(() => router.navigate(SALE_NEW))
  render(<App />)
  await screen.findByText('New sale')
  const user = userEvent.setup()
  await waitFor(() => expect(productField(1)).toBeEnabled())
  return user
}

async function fillLine(user: ReturnType<typeof userEvent.setup>, n: number, name: string, grams: string) {
  await pickProduct(user, n, name)
  if (grams !== '') await user.type(screen.getByLabelText(`Line ${n} grams`), grams)
}

async function addLine(user: ReturnType<typeof userEvent.setup>, n: number, name: string, grams: string) {
  await user.click(screen.getByRole('button', { name: 'Add another product' }))
  await fillLine(user, n, name, grams)
}

afterEach(async () => {
  vi.unstubAllGlobals()
  queryClient.clear()
  await act(() => router.navigate(HOME))
})

test('adding a second line of 5 reaches the minimum of 10 and turns both lines to bulk', async () => {
  const user = await openSale()
  await fillLine(user, 1, 'Jazmín', '5')
  expect(await screen.findByText(LIST)).toBeInTheDocument()
  expect(screen.queryByText('bulk')).not.toBeInTheDocument()

  await addLine(user, 2, 'Rosa', '5')

  await waitFor(() => expect(screen.getAllByText(BULK)).toHaveLength(2))
  expect(screen.getAllByText('bulk')).toHaveLength(2)
  expect(screen.queryByText(LIST)).not.toBeInTheDocument()
})

test('removing the second line brings the first back to list', async () => {
  const user = await openSale()
  await fillLine(user, 1, 'Jazmín', '5')
  await addLine(user, 2, 'Rosa', '5')
  await waitFor(() => expect(screen.getAllByText(BULK)).toHaveLength(2))

  await user.click(screen.getByRole('button', { name: 'Remove line 2' }))

  expect(await screen.findByText(LIST)).toBeInTheDocument()
  expect(screen.queryByText(BULK)).not.toBeInTheDocument()
  expect(screen.queryByText('bulk')).not.toBeInTheDocument()
})

test('a half-typed third line adds nothing and keeps the others at bulk', async () => {
  const user = await openSale()
  await fillLine(user, 1, 'Jazmín', '5')
  await addLine(user, 2, 'Rosa', '5')
  await waitFor(() => expect(screen.getAllByText(BULK)).toHaveLength(2))

  await addLine(user, 3, 'Jazmín', '')

  expect(screen.getAllByText(BULK)).toHaveLength(2)
  expect(screen.getAllByText('bulk')).toHaveLength(2)
  expect(screen.queryByText(LIST)).not.toBeInTheDocument()
})
