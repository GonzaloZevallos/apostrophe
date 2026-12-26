/**
 * `StockEntryForm` at the component seam: with a fixed variety and a fixed origin it names the
 * variety, shows the origin as a static chip, asks only grams and the optional cost, posts
 * through the owner's route, and hands the owner's refusal back inline instead of calling
 * `onSaved`. Without them it is the owner's whole form. The types accept the locked props
 * only on a new entry with no starting entry.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { SheetRouterProvider, SheetStackProvider } from '../components/useSheetStack'
import type { StockEntry } from '../api/stock'
import { HOME } from '../routes'
import { testT } from '../i18n/testing'
import { MoneyFormatProvider } from '../format/MoneyFormatProvider'
import StockEntryForm, { type StockEntryFormProps } from './StockEntryForm'
import type { Variety } from './Variedades'
import { aProduct } from '../test/products'
import { readyQuantity } from '../test/stockEntryFormHarness'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const VARIETIES = [
  aProduct({ id: 3, name: 'Sir Jack', archived: false, current_price: null }),
  aProduct({ id: 4, name: 'Gelato', archived: false, current_price: null }),
] satisfies Variety[]
const STOCK_VIEW = { total: 0, products: [], entries: [] }

/** The form where its hosts put it: inside the sheet stack of a router. */
function renderInStack(form: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter([
    { path: HOME, element: <SheetStackProvider>{form}</SheetStackProvider> },
  ])
  render(
    <QueryClientProvider client={client}>
      <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>
        <SheetRouterProvider router={router}>
          <RouterProvider router={router} />
        </SheetRouterProvider>
      </MoneyFormatProvider>
    </QueryClientProvider>,
  )
}

function renderForm(onSaved: () => void) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>
        <StockEntryForm
          mode="nuevo"
          today="2026-10-03"
          fixedVarietyId={3}
          fixedOrigin="opening_stock"
          onSaved={onSaved}
        />
      </MoneyFormatProvider>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('with a fixed variety and origin it posts the opening stock and offers no origin choice', async () => {
  const onSaved = vi.fn()
  const fetchMock = vi.fn((input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString()
    if (url === '/api/products') return Promise.resolve(jsonResponse(200, VARIETIES))
    if (url === '/stock') return Promise.resolve(jsonResponse(200, STOCK_VIEW))
    if (url === '/stock/entries' && init?.method === 'POST') {
      return Promise.resolve(
        jsonResponse(201, {
          id: 10,
          date: '2026-10-03',
          product_id: 3,
          origin: 'opening_stock',
          quantity: 30,
          total_cost: null,
          cost_per_gram: null,
          note: null,
        }),
      )
    }
    return Promise.resolve(jsonResponse(500, {}))
  })
  vi.stubGlobal('fetch', fetchMock)
  renderForm(onSaved)

  // The step's title already says it is opening stock, so no "Origin" label is drawn over the
  // static chip: not a button, not a radio, no other origin.
  const chip = screen.getByText('Initial stock')
  expect(screen.queryByText('Origin')).not.toBeInTheDocument()
  expect(chip.closest('button')).toBeNull()
  expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Purchase' })).not.toBeInTheDocument()
  // The variety is named, not chosen.
  expect(await screen.findByText('Sir Jack')).toBeInTheDocument()
  expect(screen.queryByLabelText('Product')).not.toBeInTheDocument()
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()

  await userEvent.type(await readyQuantity('Sir Jack'), '30')
  await userEvent.click(screen.getByRole('button', { name: 'Save the entry' }))

  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
  const post = fetchMock.mock.calls.find(([url]) => String(url) === '/stock/entries')
  // The date is the `today` prop, with no field for it; no note, and no cost when none is typed.
  expect(JSON.parse(String(post?.[1]?.body))).toEqual({
    product_id: 3,
    origin: 'opening_stock',
    quantity: '30',
    date: '2026-10-03',
  })
})

test('the locked form asks only for grams and the optional cost, and the no-cost line sits in the cost field', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/products') return Promise.resolve(jsonResponse(200, VARIETIES))
      if (url === '/stock') return Promise.resolve(jsonResponse(200, STOCK_VIEW))
      return Promise.resolve(jsonResponse(500, {}))
    }),
  )
  renderForm(vi.fn())

  await screen.findByText('Sir Jack')
  expect(screen.queryByLabelText('Date')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('Note')).not.toBeInTheDocument()
  expect(await readyQuantity('Sir Jack')).toBeInTheDocument()
  expect(screen.getAllByRole('textbox')).toHaveLength(2)
  expect(screen.getByLabelText(/^Total cost/)).toBeInTheDocument()
  const costField = screen.getByLabelText(/^Total cost/).closest('label')
  expect(costField).toHaveTextContent('Optional · if you leave it out, the lot costs $ 0')
  expect(screen.queryByText('Required for a purchase')).not.toBeInTheDocument()
})

test('with a cost typed, the locked form posts it', async () => {
  const fetchMock = vi.fn((input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString()
    if (url === '/api/products') return Promise.resolve(jsonResponse(200, VARIETIES))
    if (url === '/stock') return Promise.resolve(jsonResponse(200, STOCK_VIEW))
    if (init?.method === 'POST') return Promise.resolve(jsonResponse(201, {}))
    return Promise.resolve(jsonResponse(500, {}))
  })
  vi.stubGlobal('fetch', fetchMock)
  const onSaved = vi.fn()
  renderForm(onSaved)

  await screen.findByText('Sir Jack')
  await userEvent.type(await readyQuantity('Sir Jack'), '30')
  await userEvent.type(screen.getByLabelText(/^Total cost/), '9000')
  await userEvent.click(screen.getByRole('button', { name: 'Save the entry' }))
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
  const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
  expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({ total_cost: 9000 })
})

test('without the locked props the form is the owner\'s whole form', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/products') return Promise.resolve(jsonResponse(200, VARIETIES))
      if (url === '/stock') return Promise.resolve(jsonResponse(200, STOCK_VIEW))
      return Promise.resolve(jsonResponse(500, {}))
    }),
  )
  renderInStack(<StockEntryForm mode="nuevo" today="2026-10-03" onSaved={vi.fn()} />)

  expect(await screen.findByLabelText('Date')).toHaveValue('2026-10-03')
  await waitFor(() => expect(screen.getByRole('button', { name: /^Product/ })).toBeEnabled())
  expect(screen.getByLabelText('Note')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Purchase' })).toBeInTheDocument()
  expect(screen.getByText('Required for a purchase')).toBeInTheDocument()
})

// The locked props are accepted only on a new entry with no starting entry: these are the
// shapes tsc must reject (a type that is `true` only when the props do not accept them).
type Rejected<Shape> = Shape extends StockEntryFormProps ? false : true
const base = { today: '2026-10-03', onSaved: () => undefined }
type LockedEdit = Rejected<typeof base & { mode: 'editar'; fixedVarietyId: number; fixedOrigin: 'opening_stock' }>
type LockedWithInitial = Rejected<
  typeof base & { mode: 'nuevo'; initial: StockEntry; fixedVarietyId: number; fixedOrigin: 'opening_stock' }
>
type LockedNew = Rejected<typeof base & { mode: 'nuevo'; fixedVarietyId: number; fixedOrigin: 'opening_stock' }>

test('the types reject a locked edit and a locked new entry with an initial one', () => {
  const lockedEditRejected: LockedEdit = true
  const lockedInitialRejected: LockedWithInitial = true
  const lockedNewAccepted: LockedNew = false
  expect([lockedEditRejected, lockedInitialRejected, lockedNewAccepted]).toEqual([true, true, false])
})

test('the owner refuses the entry inline and the form does not report it saved', async () => {
  const onSaved = vi.fn()
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/products') return Promise.resolve(jsonResponse(200, VARIETIES))
      if (url === '/stock') return Promise.resolve(jsonResponse(200, STOCK_VIEW))
      if (init?.method === 'POST') {
        return Promise.resolve(jsonResponse(422, { code: 'stock.date_in_future' }))
      }
      return Promise.resolve(jsonResponse(500, {}))
    }),
  )
  renderForm(onSaved)

  await screen.findByText('Sir Jack')
  await userEvent.type(await readyQuantity('Sir Jack'), '30')
  await userEvent.click(screen.getByRole('button', { name: 'Save the entry' }))

  expect(await screen.findByText('The date cannot be in the future')).toBeInTheDocument()
  expect(onSaved).not.toHaveBeenCalled()
})

test("an edit preselects the product whose id is the entry's product_id", async () => {
  const entry = {
    id: 10,
    date: '2026-10-03',
    product_id: VARIETIES[1]!.id,
    origin: 'purchase',
    unit: 'gram',
    quantity: 30,
    total_cost: null,
    cost_per_gram: null,
    note: null,
  } satisfies StockEntry
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/products') return Promise.resolve(jsonResponse(200, VARIETIES))
      if (url === '/stock') return Promise.resolve(jsonResponse(200, { ...STOCK_VIEW, entries: [entry] }))
      return Promise.resolve(jsonResponse(500, {}))
    }),
  )
  renderInStack(<StockEntryForm mode="editar" initial={entry} today="2026-10-03" onSaved={vi.fn()} />)

  const field = await screen.findByRole('button', { name: /^Product/ })
  await waitFor(() => expect(field).toHaveTextContent(VARIETIES[1]!.name))
})

test('when the archived list cannot be reached, the product button is named by the offline retry key and a tap asks again', async () => {
  const entry = {
    id: 10,
    date: '2026-10-03',
    product_id: 99,
    origin: 'purchase',
    unit: 'gram',
    quantity: 30,
    total_cost: null,
    cost_per_gram: null,
    note: null,
  } satisfies StockEntry
  const archivedReads = vi.fn()
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/products') return Promise.resolve(jsonResponse(200, VARIETIES))
      if (url === '/api/products?archived=true') {
        archivedReads()
        return archivedReads.mock.calls.length === 1
          ? Promise.reject(new TypeError('offline'))
          : Promise.resolve(jsonResponse(200, [aProduct({ id: 99, name: 'Old Gelato', archived: true, current_price: null })]))
      }
      if (url === '/stock') return Promise.resolve(jsonResponse(200, { ...STOCK_VIEW, entries: [entry] }))
      return Promise.resolve(jsonResponse(500, {}))
    }),
  )
  renderInStack(<StockEntryForm mode="editar" initial={entry} today="2026-10-03" onSaved={vi.fn()} />)

  const retry = await screen.findByRole('button', { name: testT('common:offlineRetry') })
  expect(archivedReads).toHaveBeenCalledTimes(1)
  await userEvent.click(retry)

  await waitFor(() => expect(archivedReads).toHaveBeenCalledTimes(2))
  expect(await screen.findByRole('button', { name: /^Product/ })).toHaveTextContent('Old Gelato')
  expect(screen.queryByRole('button', { name: testT('common:offlineRetry') })).toBeNull()
})

test('the Origin choice is a group named by its title, and the unit cost line is field help', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url === '/api/products') return Promise.resolve(jsonResponse(200, VARIETIES))
      if (url === '/stock') return Promise.resolve(jsonResponse(200, STOCK_VIEW))
      return Promise.resolve(jsonResponse(500, {}))
    }),
  )
  renderInStack(<StockEntryForm mode="nuevo" today="2026-10-03" onSaved={vi.fn()} />)

  expect(await screen.findByRole('group', { name: 'Origin' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /^Product/ }))
  await userEvent.click(await screen.findByRole('button', { name: VARIETIES[0]?.name }))
  await userEvent.type(await screen.findByRole('textbox', { name: /^Quantity of/ }), '10')
  await userEvent.type(screen.getByLabelText(/^Total cost/), '9000')
  const unitCost = await screen.findByText(/^It comes to/)
  expect(unitCost).toHaveClass('campo__ayuda')
  expect(unitCost).not.toHaveClass('pie')
})

const SAVE = 'Save the entry'
const ABOVE_ZERO = 'Enter a quantity above 0.'

/** A `fetch` whose Products read waits until `release`; it records every write. */
function holdProducts() {
  let release = (): void => undefined
  const products = new Promise<Response>((resolve) => {
    release = () => resolve(jsonResponse(200, VARIETIES))
  })
  const fetchMock = vi.fn((input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString()
    if (url === '/api/products') return products
    if (url === '/stock') return Promise.resolve(jsonResponse(200, STOCK_VIEW))
    if (url === '/stock/entries' && init?.method === 'POST') return Promise.resolve(jsonResponse(201, {}))
    return Promise.resolve(jsonResponse(500, {}))
  })
  vi.stubGlobal('fetch', fetchMock)
  const writes = () => fetchMock.mock.calls.filter(([, init]) => init?.method !== undefined && init.method !== 'GET')
  return { release, writes }
}

test('while the Unit loads, Save is unavailable and busy, and a tap on it leaves nothing behind', async () => {
  const { release, writes } = holdProducts()
  const onSaved = vi.fn()
  renderInStack(<StockEntryForm mode="nuevo" today="2026-10-03" preselectedVarietyId={3} onSaved={onSaved} />)

  const save = await screen.findByRole('button', { name: SAVE })
  expect(save).toHaveAttribute('aria-disabled', 'true')
  expect(save).toHaveAttribute('aria-busy', 'true')
  expect(save).toBeEnabled()

  await userEvent.click(save)
  expect(screen.queryAllByRole('alert')).toHaveLength(0)
  expect(writes()).toHaveLength(0)

  release()
  const quantity = await readyQuantity('Sir Jack')
  expect(save).not.toHaveAttribute('aria-disabled')
  expect(save).not.toHaveAttribute('aria-busy')
  expect(screen.queryAllByRole('alert')).toHaveLength(0)
  expect(screen.queryByText(ABOVE_ZERO)).toBeNull()
  expect(writes()).toHaveLength(0)

  await userEvent.type(quantity, '30')
  await userEvent.type(screen.getByLabelText(/^Total cost/), '9000')
  await userEvent.click(save)
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
  expect(writes()).toHaveLength(1)
})

test('while the Unit loads, Enter in Total cost leaves nothing behind', async () => {
  const { release, writes } = holdProducts()
  const onSaved = vi.fn()
  renderInStack(<StockEntryForm mode="nuevo" today="2026-10-03" preselectedVarietyId={3} onSaved={onSaved} />)

  const save = await screen.findByRole('button', { name: SAVE })
  expect(save).toHaveAttribute('aria-disabled', 'true')
  expect(save).toHaveAttribute('aria-busy', 'true')
  expect(save).toBeEnabled()

  await userEvent.type(screen.getByLabelText(/^Total cost/), '9000{Enter}')
  expect(screen.queryAllByRole('alert')).toHaveLength(0)
  expect(writes()).toHaveLength(0)

  release()
  const quantity = await readyQuantity('Sir Jack')
  expect(save).not.toHaveAttribute('aria-disabled')
  expect(save).not.toHaveAttribute('aria-busy')
  expect(screen.queryAllByRole('alert')).toHaveLength(0)
  expect(screen.queryByText(ABOVE_ZERO)).toBeNull()
  expect(writes()).toHaveLength(0)

  await userEvent.type(quantity, '30')
  await userEvent.click(save)
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
  expect(writes()).toHaveLength(1)
})
