/**
 * The customer screens and Ventas follow Clientes VIP (`pricing-settings.md`): while it is off
 * the VIP mark and the VIP field are hidden, with nothing in their place; while it is on they
 * show. Testing Library, `fetch` faked at the API.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { afterEach, expect, test, vi } from 'vitest'
import type { Me } from '../../api/me'
import { SHOWN_EN } from '../../test/shownLanguage'
import FlashProvider from '../../flash/FlashProvider'
import { CUSTOMER, CUSTOMERS, CUSTOMER_NEW, SALES, pathTo } from '../../routes'
import Ventas from '../ventas/Ventas'
import ClienteFicha from './ClienteFicha'
import Clientes from './Clientes'
import ClientesLayout from './ClientesLayout'
import ClienteForm from './ClienteForm'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { NO_DEBTORS } from '../../test/debtors'
import { DEBTORS_PATH, withoutDebtorsQuery } from '../../test/debtorsRead'
import type { Account } from '../../api/payments'

const ME: Me = { email: 'a@b.com', business_name: 'Business', today: '2026-10-03', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }

function json(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

function stub(vip: boolean, extra: Record<string, unknown>): void {
  const answers: Record<string, unknown> = {
    'GET /pricing-settings': { is_bulk_pricing: true, is_vip_customers: vip },
    'GET /api/customer-types': TYPES,
    ...extra,
  }
  vi.stubGlobal(
    'fetch',
    vi.fn((path: string) =>
      Promise.resolve(
        `GET ${withoutDebtorsQuery(path)}` in answers ? json(answers[`GET ${withoutDebtorsQuery(path)}`]) : new Response('{}', { status: 404 }),
      ),
    ),
  )
}

function renderAt(path: string): void {
  const router = createMemoryRouter(
    [
      {
        element: (
          <FlashProvider>
            <MoneyFormatProvider format={ME.money}><Outlet context={ME} /></MoneyFormatProvider>
          </FlashProvider>
        ),
        children: [
          { path: SALES, element: <Ventas /> },
          { element: <ClientesLayout />, children: [{ path: CUSTOMERS, element: <Clientes /> }] },
          { path: CUSTOMER_NEW, element: <ClienteForm mode="nuevo" /> },
          { path: CUSTOMER, element: <ClienteFicha /> },
        ],
      },
    ],
    { initialEntries: [path] },
  )
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SheetRouterProvider router={router}>
        <RouterProvider router={router} />
      </SheetRouterProvider>
    </QueryClientProvider>,
  )
}

const FER = {
  id: 3,
  name: 'Fer',
  phone: '+5491158423310',
  phone_display: '+54 9 11 5842-3310',
  vip: true,
  customer_type_id: 2,
  balance: 0,
  owing_since: null,
  standing: 'settled',
}
const TYPES = [
  { id: 1, name: 'Friends', icon: 'heart', is_vip: false },
  { id: 2, name: 'Wholesale', icon: 'star', is_vip: true },
]
const SALE = {
  id: 1,
  date: '2026-10-03',
  customer: { id: 5, name: 'Nico', vip: true },
  shipping_charged: 0,
  note: null,
  payment: 'paid',
  total: 6000,
  lines: [
    { product_id: 1, product_name: 'Blue Dream', unit: 'gram', quantity: 5, pricing_rule: 'vip', price_per_gram: 1200, line_total: 6000 },
  ],
}
const ACCOUNT = { balance: 0, owing_since: null, standing: 'settled', age_days: null, still_owing: [], rows: [] } satisfies Account

afterEach(() => {
  vi.unstubAllGlobals()
})

test('Ventas shows no VIP badge on a card, even while Clientes VIP is on', async () => {
  stub(true, { 'GET /sales?date_from=2026-10-03&date_to=2026-10-03': [SALE] })
  renderAt(SALES)
  expect(await screen.findByText('Nico')).toBeInTheDocument()
  expect(screen.queryByText('VIP')).not.toBeInTheDocument()
})

test('Ventas shows no VIP badge on a card while Clientes VIP is off', async () => {
  stub(false, { 'GET /sales?date_from=2026-10-03&date_to=2026-10-03': [SALE] })
  renderAt(SALES)
  expect(await screen.findByText('Nico')).toBeInTheDocument()
  expect(screen.queryByText('VIP')).not.toBeInTheDocument()
})

test('the customer card shows the type\'s name, with no icon, only while Customer types is on', async () => {
  stub(true, { 'GET /customers/3': FER, 'GET /customers/3/account': ACCOUNT })
  renderAt(pathTo(CUSTOMER, { id: 3 }))
  expect(await screen.findByText('Wholesale')).toBeInTheDocument()
  expect(screen.queryByText('★')).not.toBeInTheDocument()
  expect(screen.queryByText('VIP')).not.toBeInTheDocument()
})

test('the customer card hides the type while Customer types is off', async () => {
  stub(false, { 'GET /customers/3': FER, 'GET /customers/3/account': ACCOUNT })
  renderAt(pathTo(CUSTOMER, { id: 3 }))
  expect(await screen.findByText('Fer')).toBeInTheDocument()
  expect(screen.queryByText('Wholesale')).not.toBeInTheDocument()
  expect(screen.queryByText('★')).not.toBeInTheDocument()
})

test('the customer form shows the Customer type field only while Customer types is on', async () => {
  stub(true, {})
  renderAt(CUSTOMER_NEW)
  expect(await screen.findByRole('button', { name: /^Customer type/ })).toBeInTheDocument()
  expect(screen.queryByRole('switch', { name: 'VIP' })).not.toBeInTheDocument()
})

test('the customer form has no Customer type field while Customer types is off', async () => {
  stub(false, {})
  renderAt(CUSTOMER_NEW)
  expect(await screen.findByText('Name')).toBeInTheDocument()
  expect(screen.queryByLabelText('Customer type')).not.toBeInTheDocument()
  expect(screen.queryByText('Add a customer type')).not.toBeInTheDocument()
})

const LIST_FER = { ...FER, id: 3, name: 'Fer', owing_since: null }
const LIST_ANSWERS = { 'GET /customers': [LIST_FER], [`GET ${DEBTORS_PATH}`]: NO_DEBTORS }

test('the Clientes list shows a VIP customer\'s mark only while Clientes VIP is on', async () => {
  stub(true, LIST_ANSWERS)
  renderAt(CUSTOMERS)
  await userEvent.click(await screen.findByRole('radio', { name: 'All' }))
  expect(await screen.findByText('Fer')).toBeInTheDocument()
  expect(screen.getByText('VIP')).toBeInTheDocument()
})

test('the Clientes list hides a VIP customer\'s mark while Clientes VIP is off', async () => {
  stub(false, LIST_ANSWERS)
  renderAt(CUSTOMERS)
  await userEvent.click(await screen.findByRole('radio', { name: 'All' }))
  expect(await screen.findByText('Fer')).toBeInTheDocument()
  expect(screen.queryByText('VIP')).not.toBeInTheDocument()
})
