/**
 * `NuevaVenta` and its starting place (`starting-place.md`), through a real data router at phone
 * width with `fetch` faked: opened by an in-app entry (state built with `inAppState(...)`), Close
 * and "Yes, discard it" go back through history, one step from the form, to where the seller
 * started, however many inner Sheets were opened and closed first. Opened with no state, they
 * replace the form with Sales. A save lands on the Sale detail either way.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Outlet, RouterProvider, type InitialEntry } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { inAppState } from '../../components/inAppState'
import { choosePaid, choosePaymentMethod } from '../../components/selectorTestKit'
import { SheetRouterProvider, sheetDepth } from '../../components/useSheetStack'
import FlashProvider from '../../flash/FlashProvider'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { CUSTOMER, CUSTOMERS, HOME, SALE, SALES, SALE_NEW, pathTo } from '../../routes'
import { withPaymentMethods } from '../../test-payment-methods'
import { stubViewport } from '../../test-viewport'
import { aProduct } from '../../test/products'
import SALE_DETAIL from '../../api/fixtures/sale-detail.json'
import { pickProduct } from './lineProduct'
import NuevaVenta from './NuevaVenta'

const ME = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-02', money: { symbol: '$', decimals: 0 } }
const ROSA = {
  ...aProduct(),
  id: 1,
  name: 'Rosa',
  unit: 'gram',
  current_price: { id: 9, effective_from: '2026-09-01', list_price: 1000, bulk_price: null, bulk_minimum: null },
}
const START = pathTo(CUSTOMER, { id: 3 })

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

beforeEach(() => {
  stubViewport('phone')
  vi.stubGlobal(
    'fetch',
    vi.fn(
      withPaymentMethods((path: string, init?: RequestInit) => {
        const method = init?.method ?? 'GET'
        if (method === 'GET' && path === '/api/products?on=2026-10-02') return Promise.resolve(jsonResponse(200, [ROSA]))
        if (method === 'GET' && path.startsWith('/expense-categories')) {
          return Promise.resolve(jsonResponse(200, [{ id: 1, name: 'Packaging' }]))
        }
        if (method === 'GET' && path === '/customers') return Promise.resolve(jsonResponse(200, []))
        if (method === 'GET' && path === '/pricing-settings') {
          return Promise.resolve(jsonResponse(200, { is_bulk_pricing: false, is_vip_customers: false }))
        }
        if (method === 'POST' && path === '/sales') return Promise.resolve(jsonResponse(201, { ...SALE_DETAIL, id: 42 }))
        return Promise.reject(new Error(`unexpected request: ${method} ${path}`))
      }),
    ),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

/** Every place a test can land, each a heading, so what is on screen says where the router is. */
function renderSale(entries: InitialEntry[]) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(
    [
      { path: HOME, element: <h1>Home screen</h1> },
      { path: CUSTOMERS, element: <h1>Customers screen</h1> },
      { path: CUSTOMER, element: <h1>Customer file screen</h1> },
      { path: SALES, element: <h1>Sales screen</h1> },
      { path: SALE, element: <h1>Sale detail screen</h1> },
      {
        element: (
          <FlashProvider>
            <MoneyFormatProvider format={ME.money}>
              <Outlet context={ME} />
            </MoneyFormatProvider>
          </FlashProvider>
        ),
        children: [{ path: SALE_NEW, element: <NuevaVenta /> }],
      },
    ],
    { initialEntries: entries, initialIndex: entries.length - 1 },
  )
  render(
    <QueryClientProvider client={queryClient}>
      <SheetRouterProvider router={router}>
        <RouterProvider router={router} />
      </SheetRouterProvider>
    </QueryClientProvider>,
  )
  return router
}

/** Home, then the starting place, then New sale opened from it with the in-app marker. */
const fromStart = (): InitialEntry[] => [HOME, START, { pathname: SALE_NEW, state: inAppState({ pathname: START }) }]

type User = ReturnType<typeof userEvent.setup>

const closeForm = () => userEvent.click(screen.getByRole('button', { name: 'Close' }))
const touch = (user: User) => user.type(screen.getByLabelText('Note'), 'para Ana')
const startPlace = () => screen.findByRole('heading', { name: 'Customer file screen' })

async function formReady() {
  await screen.findByRole('button', { name: 'Save sale' })
}

/** Opens and closes the Expense Sheet, then a line's Product list, leaving the form as it was. */
async function openAndCloseInnerSheets(user: User, router: ReturnType<typeof renderSale>) {
  await user.click(await screen.findByRole('button', { name: 'Expense' }))
  const expense = await screen.findByRole('dialog', { name: 'Add expense' })
  await user.click(within(expense).getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add expense' })).not.toBeInTheDocument())

  await waitFor(() => expect(screen.getByRole('button', { name: /^Line 1 product/ })).toBeEnabled())
  await user.click(screen.getByRole('button', { name: /^Line 1 product/ }))
  const list = await screen.findByRole('dialog', { name: 'Line 1 product options' })
  await user.click(within(list).getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Line 1 product options' })).not.toBeInTheDocument())

  expect(router.state.location.pathname).toBe(SALE_NEW)
  expect(sheetDepth(router.state.location.state)).toBe(0)
}

test('opened from a starting place, Close on a clean form goes back through history to it', async () => {
  const router = renderSale(fromStart())
  await formReady()

  await closeForm()

  expect(await startPlace()).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(START)
  expect(router.state.historyAction).toBe('POP')
})

test('after an Expense Sheet and a line list were opened and closed, Close still lands on the starting place, one step back', async () => {
  const user = userEvent.setup()
  const router = renderSale(fromStart())
  await formReady()

  await openAndCloseInnerSheets(user, router)
  await user.click(screen.getByRole('button', { name: 'Close' }))

  expect(await startPlace()).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(START)
  expect(router.state.historyAction).toBe('POP')
  // One step from the form: the screen before the starting place is not where it went.
  expect(screen.queryByRole('heading', { name: 'Home screen' })).not.toBeInTheDocument()
})

test('a dirty form: Close asks, and "Yes, discard it" goes back through history to the starting place', async () => {
  const user = userEvent.setup()
  const router = renderSale(fromStart())
  await formReady()
  await touch(user)

  await user.click(screen.getByRole('button', { name: 'Close' }))
  const question = await screen.findByRole('alertdialog', { name: 'Discard the sale?' })
  expect(router.state.location.pathname).toBe(SALE_NEW)
  await user.click(within(question).getByRole('button', { name: 'Yes, discard it' }))

  expect(await startPlace()).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(START)
  expect(router.state.historyAction).toBe('POP')
})

test('a dirty form after inner Sheets: discarding still lands on the starting place in one step', async () => {
  const user = userEvent.setup()
  const router = renderSale(fromStart())
  await formReady()
  await touch(user)
  await openAndCloseInnerSheets(user, router)

  await user.click(screen.getByRole('button', { name: 'Close' }))
  await user.click(within(await screen.findByRole('alertdialog', { name: 'Discard the sale?' })).getByRole('button', { name: 'Yes, discard it' }))

  expect(await startPlace()).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(START)
  expect(screen.queryByRole('heading', { name: 'Home screen' })).not.toBeInTheDocument()
})

test('with no state, Close replaces the form with Sales even with a screen behind it', async () => {
  const router = renderSale([START, SALE_NEW])
  await formReady()

  await closeForm()

  expect(await screen.findByRole('heading', { name: 'Sales screen' })).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(SALES)
  expect(router.state.historyAction).toBe('REPLACE')
})

test('with no state, "Yes, discard it" replaces the form with Sales', async () => {
  const user = userEvent.setup()
  const router = renderSale([START, SALE_NEW])
  await formReady()
  await touch(user)

  await user.click(screen.getByRole('button', { name: 'Close' }))
  await user.click(within(await screen.findByRole('alertdialog', { name: 'Discard the sale?' })).getByRole('button', { name: 'Yes, discard it' }))

  expect(await screen.findByRole('heading', { name: 'Sales screen' })).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(SALES)
  expect(router.state.historyAction).toBe('REPLACE')
})

test.each([
  ['from a starting place', fromStart],
  ['with no state', (): InitialEntry[] => [START, SALE_NEW]],
])('a save lands on the Sale detail, %s', async (_name, entries) => {
  const user = userEvent.setup()
  const router = renderSale(entries())
  await formReady()

  await pickProduct(user, 1, 'Rosa')
  await user.type(screen.getByLabelText('Line 1 grams'), '2')
  await choosePaid(user)
  await choosePaymentMethod(user, 'Cash')
  await user.click(screen.getByRole('button', { name: 'Save sale' }))

  expect(await screen.findByRole('heading', { name: 'Sale detail screen' })).toBeInTheDocument()
  expect(router.state.location.pathname).toBe(pathTo(SALE, { id: 42 }))
  expect(router.state.historyAction).toBe('REPLACE')
})
