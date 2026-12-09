/**
 * `DebtorRow` at the component seam: Testing Library with a real QueryClient and MemoryRouter and
 * `fetch` faked for the pricing settings and the Customer types; no hook is mocked. What the user
 * sees and taps: the Customer type only while the switch is on, the age wording and its tone, the
 * Balance, the card link and Collect, and three sibling targets that never nest. The Reminder's
 * states are `ReminderControl.test.tsx`'s.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Debtor } from '../../api/payments'
import { CUSTOMER, CUSTOMER_PAYMENT, CUSTOMERS, pathTo } from '../../routes'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { debtorOf, longNameDebtor, typedDebtorWithPhone } from '../../test/debtors'
import DebtorRow, { type DebtorRowProps } from './DebtorRow'

type HasCopy = 'copy' extends keyof DebtorRowProps ? true : false

const FORMAT = { symbol: '$', decimals: 0 }
const TYPES = [{ id: 7, name: 'Wholesale', icon: 'star', is_vip: false }]

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

function stub(switchOn: boolean) {
  vi.mocked(fetch).mockImplementation((input) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url
    if (url.includes('/pricing-settings')) return Promise.resolve(jsonResponse({ is_bulk_pricing: false, is_vip_customers: switchOn }))
    if (url.includes('/customer-types')) return Promise.resolve(jsonResponse(TYPES))
    return Promise.resolve(new Response('not faked', { status: 404 }))
  })
}

function requested(): string[] {
  return vi.mocked(fetch).mock.calls.map(([input]) => (typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url))
}

function Where() {
  const location = useLocation()
  return <p data-testid="where">{location.pathname}</p>
}

function renderRow(debtor: Debtor, switchOn = true) {
  stub(switchOn)
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MoneyFormatProvider format={FORMAT}>
        <MemoryRouter initialEntries={[CUSTOMERS]}>
          <Routes>
            <Route
              path="*"
              element={
                <>
                  <DebtorRow debtor={debtor} businessName="Green Shop" moneyFormat={FORMAT} fetching={false} share={() => {}} onUnbuilt={() => {}} />
                  <Where />
                </>
              }
            />
          </Routes>
        </MemoryRouter>
      </MoneyFormatProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
})

afterEach(() => {
  vi.unstubAllGlobals()
})

test('the props have no copy prop', () => {
  const noCopy: HasCopy = false
  expect(noCopy).toBe(false)
})

test('the card link holds the name, the type, the age and the Balance', async () => {
  renderRow(typedDebtorWithPhone)

  const card = screen.getByRole('link', { name: /^Ana Pérez/ })
  expect(await within(card).findByText('Wholesale')).toBeInTheDocument()
  expect(within(card).getByText('Ana Pérez')).toBeInTheDocument()
  expect(within(card).getByText('$ 15.000')).toBeInTheDocument()
  expect(within(card).getByText('18 days ago')).toBeInTheDocument()
})

test('the type is plain text: no icon, no pill', async () => {
  renderRow(typedDebtorWithPhone)

  const type = await screen.findByText('Wholesale')
  expect(type.querySelector('svg')).toBeNull()
  expect(type.children).toHaveLength(0)
  expect(type.textContent).toBe('Wholesale')
})

test('the type shows only while the switch is on and the Customer has one', async () => {
  renderRow(debtorOf({ customer_type_id: null }))

  await waitFor(() => expect(requested().some((url) => url.includes('/pricing-settings'))).toBe(true))
  await waitFor(() => expect(requested().some((url) => url.includes('/customer-types'))).toBe(true))
  expect(screen.queryByText('Wholesale')).not.toBeInTheDocument()
})

test('with the switch off the type is not shown and customer types are never requested', async () => {
  renderRow(typedDebtorWithPhone, false)

  await waitFor(() => expect(requested().some((url) => url.includes('/pricing-settings'))).toBe(true))
  await screen.findByText('Ana Pérez')
  expect(screen.queryByText('Wholesale')).not.toBeInTheDocument()
  expect(requested().filter((url) => url.includes('/customer-types'))).toEqual([])
})

test.each([
  [0, 'this_week', 'Today', 'neutral'],
  [1, 'this_week', '1 day ago', 'neutral'],
  [34, 'over_30', '34 days ago', 'red'],
  [12, 'days_8_30', '12 days ago', 'amber'],
] as const)('%i days in %s reads %s with the %s tone', (age_days, bucket, wording, tone) => {
  renderRow(debtorOf({ age_days, bucket }), false)

  const age = screen.getByText(wording)
  expect(age).toHaveClass('debtor-row__age', `debtor-row__age--${tone}`)
})

test('the card link goes to the Customer card', async () => {
  renderRow(typedDebtorWithPhone, false)

  await userEvent.click(screen.getByRole('link', { name: /^Ana Pérez/ }))
  expect(screen.getByTestId('where')).toHaveTextContent(pathTo(CUSTOMER, { id: 11 }))
})

test('Collect goes to Record payment for that Customer, and no amount is in the URL', async () => {
  renderRow(typedDebtorWithPhone, false)

  const collect = screen.getByRole('link', { name: 'Collect from Ana Pérez' })
  expect(collect).toHaveTextContent('Collect')
  await userEvent.click(collect)
  expect(screen.getByTestId('where')).toHaveTextContent(pathTo(CUSTOMER_PAYMENT, { id: 11 }))
  expect(screen.getByTestId('where').textContent).not.toMatch(/15000|15\.000/)
})

test('the row has exactly three interactive targets and none sits inside another', () => {
  const { container } = renderRow(typedDebtorWithPhone, false)

  const targets = Array.from(container.querySelectorAll('a, button'))
  expect(targets).toHaveLength(3)
  expect(targets.map((target) => target.tagName)).toEqual(['A', 'A', 'A'])
  for (const target of targets) expect(target.parentElement?.closest('a, button')).toBeNull()
})

test('a 60-character name with nine-digit figures keeps the whole name in the card and the Balance whole', () => {
  renderRow(longNameDebtor, false)

  expect(longNameDebtor.customer.name).toHaveLength(60)
  const card = screen.getByRole('link', { name: new RegExp(`^${longNameDebtor.customer.name}`) })
  expect(within(card).getByText(longNameDebtor.customer.name)).toBeInTheDocument()
  expect(within(card).getByText('$ 123.456.789')).toBeInTheDocument()
})
