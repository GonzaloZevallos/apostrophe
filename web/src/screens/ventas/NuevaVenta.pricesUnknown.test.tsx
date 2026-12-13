/**
 * `NuevaVenta` while the prices are not known (`sales.md`, "Si una lectura falla"; Testing Library,
 * `fetch` faked): until both the Products and the Pricing settings answer for the date shown, no
 * price per unit, rule badge, line total or sale total shows; a read that failed or is paused shows
 * one notice in their place; and Save stays what it was — it reaches `POST /sales` and the server
 * decides. No test taps Save while `onlineManager` is offline.
 */

import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { choosePaid } from '../../components/selectorTestKit'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { SALE_NEW } from '../../routes'
import { withPaymentMethods } from '../../test-payment-methods'
import NuevaVenta from './NuevaVenta'
import { pickProduct } from './lineProduct'

const ME = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-02', money: { symbol: '$', decimals: 0 } }
const price = (list: number) => ({
  id: 9,
  effective_from: '2026-09-01',
  list_price: list,
  bulk_price: null,
  bulk_minimum: null,
})
const ROSA_TODAY = { id: 1, name: 'Rosa', current_price: price(1000) }
const ROSA_YESTERDAY = { id: 1, name: 'Rosa', current_price: price(1500) }
const SETTINGS = { is_bulk_pricing: true, is_vip_customers: false }
const OFFLINE = "You're offline"
const GENERIC = 'Something went wrong. Try again.'

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

interface Deferred {
  promise: Promise<Response>
  resolve: (response: Response) => void
}

function deferred(): Deferred {
  let resolve: (response: Response) => void = () => undefined
  const promise = new Promise<Response>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

type Answer = () => Promise<Response>

const ok = (body: unknown): Answer => () => Promise.resolve(json(200, body))
const down: Answer = () => Promise.reject(new TypeError('Failed to fetch'))

// What each read and the save answer now; a test reassigns them to change the world.
let products: (on: string) => Promise<Response>
let settings: Answer
let saveSale: Answer
let posts: unknown[]

beforeEach(() => {
  posts = []
  products = (on) => Promise.resolve(json(200, on === '2026-10-01' ? [ROSA_YESTERDAY] : [ROSA_TODAY]))
  settings = ok(SETTINGS)
  saveSale = () => Promise.resolve(json(422, { detail: 'refused', code: 'sale.payment_required' }))
  vi.stubGlobal(
    'fetch',
    vi.fn(
      withPaymentMethods((path: string, init?: RequestInit) => {
        if (init?.method === 'POST' && path === '/sales') {
          posts.push(JSON.parse(String(init.body)))
          return saveSale()
        }
        if (path.startsWith('/api/products?on=')) return products(path.slice('/api/products?on='.length))
        if (path === '/pricing-settings') return settings()
        return Promise.reject(new Error(`unexpected request: ${path}`))
      }),
    ),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  onlineManager.setOnline(true)
})

function renderForm() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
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
    <QueryClientProvider client={queryClient}>
      <SheetRouterProvider router={router}>
        <RouterProvider router={router} />
      </SheetRouterProvider>
    </QueryClientProvider>,
  )
}

/** No money anywhere on the form: no price per unit, badge, line total or total. */
function expectNoFigure(): void {
  expect(document.body.textContent).not.toContain('$')
  expect(screen.queryByText('list')).not.toBeInTheDocument()
}

async function fillRosa(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await pickProduct(user, 1, 'Rosa')
  await user.type(screen.getByLabelText('Line 1 grams'), '2')
}

function changeDate(value: string): void {
  fireEvent.change(screen.getByLabelText('Date'), { target: { value } })
}

test('(a) on load no price or total shows until both reads answer', async () => {
  const settingsRead = deferred()
  const productsRead = deferred()
  settings = () => settingsRead.promise
  products = () => productsRead.promise
  renderForm()
  expectNoFigure()

  await act(async () => {
    productsRead.resolve(json(200, [ROSA_TODAY]))
  })
  // The Products have answered, the settings have not: the form is still waiting.
  expectNoFigure()
  expect(screen.queryByRole('button', { name: 'Save sale' })).not.toBeInTheDocument()

  await act(async () => {
    settingsRead.resolve(json(200, SETTINGS))
  })
  expect(await screen.findByText('$ 0')).toBeInTheDocument()
})

test('(b) after a date change no price or total shows until both reads answer for that date', async () => {
  const user = userEvent.setup()
  renderForm()
  await fillRosa(user)
  expect(screen.getByText('$ 1.000 x g')).toBeInTheDocument()
  expect(screen.getAllByText('$ 2.000').length).toBeGreaterThanOrEqual(1)

  const settingsRead = deferred()
  settings = () => settingsRead.promise
  changeDate('2026-10-01')
  // The Products for the new day come at once; the settings are still awaited.
  await waitFor(() => expect(screen.getByLabelText('Date')).toHaveValue('2026-10-01'))
  await act(async () => {
    await Promise.resolve()
  })
  expectNoFigure()
  expect(screen.getByLabelText('Line 1 grams')).toHaveValue('2')

  await act(async () => {
    settingsRead.resolve(json(200, SETTINGS))
  })
  expect(await screen.findByText('$ 1.500 x g')).toBeInTheDocument()
  expect(screen.getAllByText('$ 3.000').length).toBeGreaterThanOrEqual(1)
})

test('(c) the settings read fails online: one Offline notice, no figure, and a failed save does not add a second', async () => {
  const user = userEvent.setup()
  settings = down
  renderForm()

  expect(await screen.findByText(OFFLINE)).toBeInTheDocument()
  expect(screen.getAllByText(OFFLINE)).toHaveLength(1)
  expectNoFigure()
  await fillRosa(user)
  expectNoFigure()
  expect(screen.queryByText('Rosa has no price for that date')).not.toBeInTheDocument()

  saveSale = down
  await user.click(screen.getByRole('button', { name: 'Save sale' }))
  await waitFor(() => expect(posts).toHaveLength(1))
  await act(async () => {
    await Promise.resolve()
  })
  expect(screen.getAllByText(OFFLINE)).toHaveLength(1)
  expectNoFigure()
})

test("(c') the reads are paused offline: one Offline notice, no figure, Save is not disabled", async () => {
  onlineManager.setOnline(false)
  renderForm()

  expect(await screen.findByText(OFFLINE)).toBeInTheDocument()
  expect(screen.getAllByText(OFFLINE)).toHaveLength(1)
  expectNoFigure()
  expect(screen.getByRole('button', { name: 'Save sale' })).toBeEnabled()
})

test("(c'') the settings read answers 500: the generic error shows once, also after a refused save", async () => {
  const user = userEvent.setup()
  settings = () => Promise.resolve(json(500, {}))
  renderForm()

  expect(await screen.findByText(GENERIC)).toBeInTheDocument()
  expect(screen.getAllByText(GENERIC)).toHaveLength(1)
  expect(screen.queryByText(OFFLINE)).not.toBeInTheDocument()
  expectNoFigure()

  await fillRosa(user)
  saveSale = () => Promise.resolve(json(500, {}))
  await user.click(screen.getByRole('button', { name: 'Save sale' }))
  await waitFor(() => expect(posts).toHaveLength(1))
  await act(async () => {
    await Promise.resolve()
  })
  expect(screen.getAllByText(GENERIC)).toHaveLength(1)
})

test('(d) the products read fails after a date change: no no-price message, and Save reaches POST /sales', async () => {
  const user = userEvent.setup()
  renderForm()
  await fillRosa(user)

  products = () => Promise.reject(new TypeError('Failed to fetch'))
  changeDate('2026-10-01')

  expect(await screen.findByText(OFFLINE)).toBeInTheDocument()
  expect(screen.queryByText('Rosa has no price for that date')).not.toBeInTheDocument()
  expectNoFigure()
  expect(screen.getByRole('button', { name: 'Save sale' })).toBeEnabled()

  // With no Customer, as typed.
  await user.click(screen.getByRole('button', { name: 'Save sale' }))
  await waitFor(() => expect(posts).toHaveLength(1))
  expect(posts[0]).toMatchObject({ customer_id: null, date: '2026-10-01' })
  expect(screen.queryByText('Rosa has no price for that date')).not.toBeInTheDocument()

  // Paid with no method: the form does not judge it against a total it does not know; the server does.
  await choosePaid(user)
  await user.click(screen.getByRole('button', { name: 'Save sale' }))
  await waitFor(() => expect(posts).toHaveLength(2))
  const refusal = await screen.findByText('Pick how it was paid, or leave the sale owing')
  expect(refusal.parentElement).toContainElement(screen.getByRole('button', { name: /^Payment method/ }))
  expect(screen.queryByText('Rosa has no price for that date')).not.toBeInTheDocument()
})

test('(e) a later successful read removes the notice and shows the figures, with what was typed kept', async () => {
  const user = userEvent.setup()
  renderForm()
  await fillRosa(user)

  settings = down
  changeDate('2026-10-01')
  expect(await screen.findByText(OFFLINE)).toBeInTheDocument()
  expectNoFigure()

  settings = ok(SETTINGS)
  // A date nobody has read yet, so the figures can only come from a new successful read.
  changeDate('2026-09-30')

  expect(await screen.findByText('$ 1.000 x g')).toBeInTheDocument()
  expect(screen.queryByText(OFFLINE)).not.toBeInTheDocument()
  expect(screen.getByLabelText('Line 1 grams')).toHaveValue('2')
  expect(screen.getAllByText('$ 2.000').length).toBeGreaterThanOrEqual(1)
})
