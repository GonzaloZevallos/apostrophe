/**
 * `EntriesBehind` at the screen seam: the list drawn behind the entry sheet shows each quantity in its
 * Product's Unit, with no gram formatter of its own. The API is faked at `fetch`.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { Outlet, RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import type { Me } from '../../api/me'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { STOCK } from '../../routes'
import { SHOWN_EN } from '../../test/shownLanguage'
import EntriesBehind from './EntriesBehind'

const ME: Me = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-06', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

function wireEntry(id: number, over: Record<string, unknown> = {}) {
  return {
    id,
    date: '2026-10-05',
    product_id: 3,
    origin: 'purchase',
    unit: 'kilogram',
    quantity: 1.25,
    total_cost: 5000,
    cost_per_gram: 4000,
    note: null,
    ...over,
  }
}

function renderBehind(entries: unknown[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/stock') return Promise.resolve(jsonResponse({ total: 0, products: [], total_by_unit: [], entries }))
      return Promise.resolve(jsonResponse([{ id: 3, name: '24K Gold', current_price: null }]))
    }),
  )
  const router = createMemoryRouter([
    {
      element: (
        <MoneyFormatProvider format={ME.money}>
          <Outlet context={ME} />
        </MoneyFormatProvider>
      ),
      children: [{ path: STOCK, element: <EntriesBehind /> }],
    },
  ], { initialEntries: [STOCK] })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

test('a kg entry reads "1,25 kg" with its cost per kg, and no gram appears', async () => {
  renderBehind([wireEntry(21)])

  const [row] = await screen.findAllByRole('listitem')
  expect(within(row!).getByText('Purchase · 1,25 kg')).toBeInTheDocument()
  expect(within(row!).getByText('$ 4.000/kg')).toBeInTheDocument()
  expect(row!.textContent).not.toMatch(/\dg|\d\s?g\b|x\s?g\b/)
})

test("an entry with a Unit the app does not know shows the sentence and no cost label, beside a readable one", async () => {
  renderBehind([wireEntry(22, { unit: 'stone' }), wireEntry(21)])

  const rows = await screen.findAllByRole('listitem')
  expect(within(rows[0]!).getByText('Quantity cannot be shown')).toBeInTheDocument()
  expect(within(rows[0]!).queryByText(/^\$ [\d.]+\//)).toBeNull()
  expect(within(rows[1]!).getByText('Purchase · 1,25 kg')).toBeInTheDocument()
})
