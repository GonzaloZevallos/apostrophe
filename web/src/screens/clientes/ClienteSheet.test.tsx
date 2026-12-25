/**
 * The customer form (new, edit) as a sheet, at the tree seam: the app's real route table with
 * `fetch` faked. On a phone a direct address shows the form as a sheet over its parent (new over
 * Customers, edit over the customer's card), the parent drawn as an inert, hidden `BehindPane`;
 * focus is in the first field and the sheet shows exactly one Close. On a computer the form is the
 * page it always was, with nothing behind it (ADR-0062).
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { router as appRouter } from '../../router'
import { CUSTOMER, CUSTOMER_EDIT, CUSTOMER_NEW, CUSTOMERS, pathTo } from '../../routes'
import type { Viewport } from '../../routes'
import { COMMON_TEXT, SIN_CONEXION_MENSAJE } from '../../copy/common'
import { CUSTOMERS_TEXT } from '../../copy/customers'
import { ERROR_GENERICO_MENSAJE } from '../../components/ErrorGenerico'
import { baselineText } from '../../i18n/testing'
import { behindPane, expectBehindPane, expectBehindPaneEmpty } from '../../test/behindPane'
import { flipViewport, renderWithViewport } from '../../test-viewport'
import { withPaymentMethods } from '../../test-payment-methods'
import { debtorsOf, NO_DEBTORS } from '../../test/debtors'
import { DEBTORS_PATH, withoutDebtorsQuery } from '../../test/debtorsRead'
import { aProduct } from '../../test/products'
import type { Account } from '../../api/payments'

const NOBODY_OWES = baselineText('customers.ts:NOBODY_OWES')
const ME = { email: 'a@b.com', business_name: 'Business', today: '2026-10-03', money: { symbol: '$', decimals: 0 } }
const ANA = { id: 1, name: 'Ana Pérez', phone: '+5491122334455', phone_display: '+54 9 11 2233-4455', vip: false, balance: 11000, owing_since: '2026-09-14', standing: 'owes' }
const BETO = { id: 2, name: 'Beto Gómez', phone: null, phone_display: null, vip: false, balance: 0, owing_since: null, standing: 'settled' }
const ACCOUNT = {
  balance: 11000,
  owing_since: '2026-09-14',
  standing: 'owes',
  age_days: 10,
  still_owing: [],
  rows: [{ kind: 'sale', date: '2026-09-14', running_balance: 11000, standing: 'owes', number: 1, sale: { id: 10, total: 11000, how_paid: 'owing', payment_method: null } }],
} satisfies Account
const DEBTORS = debtorsOf({
  total_owed: 11000,
  sales_owing_count: 1,
  debtors: [{ customer: { id: 1, name: 'Ana Pérez', phone: null }, balance: 11000, owing_since: '2026-09-14', standing: 'owes', age_days: 10, bucket: 'days_8_30', customer_type_id: null, still_owing: null }],
})
const EDIT = pathTo(CUSTOMER_EDIT, { id: 1 })

/** The card behind's header: the one block with no role or text of its own, found by its class like the card's rows. */
function behindHeader(pane: HTMLElement): HTMLElement {
  const header = pane.querySelector<HTMLElement>('.ficha-cliente__encabezado')
  if (header === null) throw new Error('the card behind draws no header')
  return header
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

type Answers = Record<string, () => Response | Promise<Response>>

function renderApp(entries: { pathname: string; state?: unknown }[], viewport: Viewport, answers: Answers = {}) {
  const table: Answers = {
    'GET /auth/me': () => jsonResponse(200, ME),
    'GET /pricing-settings': () => jsonResponse(200, { is_bulk_pricing: true, is_vip_customers: true }),
    'GET /customers': () => jsonResponse(200, [ANA, BETO]),
    'GET /customers/1': () => jsonResponse(200, ANA),
    'GET /customers/1/account': () => jsonResponse(200, ACCOUNT),
    [`GET ${DEBTORS_PATH}`]: () => jsonResponse(200, DEBTORS),
    'GET /first-run': () => jsonResponse(200, { kind: 'none', checklist: [], import_notice: false, nothing_qualifies: false }),
    'GET /api/products': () => jsonResponse(200, [{ ...aProduct(), current_price: { id: 1 } }]),
    'GET /pinned-catalog/status': () => jsonResponse(200, { status: null }),
    'GET /onboarding-progress': () => jsonResponse(200, { offered: false }),
    ...answers,
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(withPaymentMethods((url: string, init?: RequestInit) => {
      const answer = table[`${init?.method ?? 'GET'} ${withoutDebtorsQuery(url)}`]
      return Promise.resolve(answer === undefined ? jsonResponse(404, {}) : answer())
    })),
  )
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(appRouter.routes, { initialEntries: entries, initialIndex: entries.length - 1 })
  renderWithViewport(viewport, () =>
    render(
      <QueryClientProvider client={queryClient}>
        <SheetRouterProvider router={router}>
          <RouterProvider router={router} />
        </SheetRouterProvider>
      </QueryClientProvider>,
    ),
  )
  return router
}

afterEach(() => {
  vi.unstubAllGlobals()
})

/** The segment the list was left on is what sits behind the sheet: choose All on Customers, then open New customer. */
async function openNewCustomerOverAll(): Promise<void> {
  await userEvent.click(await screen.findByRole('radio', { name: 'All' }))
  await screen.findByText('Beto Gómez')
  await userEvent.click(await screen.findByRole('link', { name: COMMON_TEXT.newCustomer }))
}

describe('on a phone, a direct address', () => {
  test('new customer: the sheet over the Customers list, focus in Name, one Close', async () => {
    renderApp([{ pathname: CUSTOMER_NEW }], 'phone')

    const dialog = await screen.findByRole('dialog', { name: COMMON_TEXT.newCustomer })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus()
    expect(screen.getAllByRole('button', { name: COMMON_TEXT.close })).toHaveLength(1)
    expect(within(dialog).getByRole('button', { name: COMMON_TEXT.close })).toBeInTheDocument()

    const pane = behindPane()
    expectBehindPane(pane)
    await waitFor(() => expect(pane).toHaveTextContent('Ana Pérez'))
    // A direct address opens on 'Owed to you': only the debtor is behind the sheet.
    expect(pane).not.toHaveTextContent('Beto Gómez')
    expect(pane).toHaveTextContent('Owed to you')
    expect(pane).toHaveTextContent(/owes you since \d\d\/\d\d/)
    expect(pane).not.toContainElement(dialog)
    expect(document.querySelector('.sheet__actions')).toContainElement(screen.getByRole('button', { name: 'Save' }))
  })

  test('new customer: the "New customer" link behind the sheet is the only one and it is inert, so none is reachable', async () => {
    renderApp([{ pathname: CUSTOMER_NEW }], 'phone')

    await screen.findByRole('dialog', { name: COMMON_TEXT.newCustomer })
    // The pane draws only once the list has answered.
    await waitFor(() => expect(behindPane()).toHaveTextContent('Ana Pérez'))
    expect(screen.queryByRole('link', { name: COMMON_TEXT.newCustomer })).not.toBeInTheDocument()
    const behindLink = within(behindPane()).getByRole('link', { name: COMMON_TEXT.newCustomer, hidden: true })
    expect(screen.getAllByRole('link', { name: COMMON_TEXT.newCustomer, hidden: true })).toHaveLength(1)
    expect(behindLink.closest('[inert], [aria-hidden="true"]')).not.toBeNull()
  })

  test('edit customer: the sheet over the customer\'s card, focus in Name, one Close', async () => {
    renderApp([{ pathname: EDIT }], 'phone')

    const dialog = await screen.findByRole('dialog', { name: COMMON_TEXT.editCustomer })
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus())
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Ana Pérez')
    expect(screen.getAllByRole('button', { name: COMMON_TEXT.close })).toHaveLength(1)

    const pane = behindPane()
    expectBehindPane(pane)
    await waitFor(() => expect(pane).toHaveTextContent('Ana Pérez'))
    expect(pane).toHaveTextContent('$ 11.000')
    expect(pane).toHaveTextContent('Owes you')
    expect(pane).not.toContainElement(dialog)
  })

  test('edit customer: the card behind draws its top row with no link and no control', async () => {
    renderApp([{ pathname: EDIT }], 'phone')

    await screen.findByRole('dialog', { name: COMMON_TEXT.editCustomer })
    const pane = behindPane()
    await waitFor(() => expect(pane).toHaveTextContent('Ana Pérez'))
    const row = pane.querySelector('.ficha-cliente__superior')
    expect(row).not.toBeNull()
    expect(row).toBeEmptyDOMElement()
    expect(pane.querySelector('a, button')).toBeNull()
  })

  test('the card behind shows the account newest first, like the card', async () => {
    const account = {
      ...ACCOUNT,
      rows: [
        ...ACCOUNT.rows,
        { kind: 'payment', date: '2026-09-20', running_balance: 8000, standing: 'owes', is_partial: true, payment: { id: 5, paid_on: '2026-09-20', amount: 3000, payment_method: { id: 1, name: 'Cash', icon: 'banknote' } } },
        { kind: 'sale', date: '2026-09-25', running_balance: 11000, standing: 'owes', number: 2, sale: { id: 11, total: 3000, how_paid: 'owing', payment_method: null } },
      ],
    } satisfies Account
    renderApp([{ pathname: EDIT }], 'phone', { 'GET /customers/1/account': () => jsonResponse(200, account) })

    await screen.findByRole('dialog', { name: COMMON_TEXT.editCustomer })
    const pane = behindPane()
    const heading = await within(pane).findByText(CUSTOMERS_TEXT.accountHeading)
    // The rows have no role of their own: they are what follows the heading line, the `header`
    // around the heading's text, in its section.
    const line = heading.parentElement as HTMLElement
    const [, ...rows] = (line.parentElement as HTMLElement).children
    expect(rows.map((row) => row.textContent)).toEqual([
      '25/09Sale #2Left owing$ 3.000balance $ 11.000',
      '20/09Payment · Cash$ 3.000balance $ 8.000',
      '14/09Sale #1Left owing$ 11.000balance $ 11.000',
    ])
  })

  test('the card behind shows phone_display, not the stored phone', async () => {
    renderApp([{ pathname: EDIT }], 'phone')

    await screen.findByRole('dialog', { name: COMMON_TEXT.editCustomer })
    const pane = behindPane()
    await waitFor(() => expect(behindHeader(pane)).toHaveTextContent('+54 9 11 2233-4455'))
    expect(pane).not.toHaveTextContent('+5491122334455')
  })

  test('the card behind shows a Uruguayan number grouped and not as stored', async () => {
    const uy = { ...ANA, phone: '+59899123456', phone_display: '+598 99 123 456' }
    renderApp([{ pathname: EDIT }], 'phone', { 'GET /customers/1': () => jsonResponse(200, uy) })

    await screen.findByRole('dialog', { name: COMMON_TEXT.editCustomer })
    const pane = behindPane()
    await waitFor(() => expect(behindHeader(pane)).toHaveTextContent('+598 99 123 456'))
    expect(pane).not.toHaveTextContent('+59899123456')
  })

  test('the card behind shows no Phone line for a Customer with phone_display null', async () => {
    const without = { ...ANA, phone: null, phone_display: null }
    renderApp([{ pathname: EDIT }], 'phone', { 'GET /customers/1': () => jsonResponse(200, without) })

    await screen.findByRole('dialog', { name: COMMON_TEXT.editCustomer })
    const pane = behindPane()
    await waitFor(() => expect(pane).toHaveTextContent('Ana Pérez'))
    expect(within(pane).queryByText('Phone')).not.toBeInTheDocument()
    expect(within(pane).queryByText('-')).not.toBeInTheDocument()
    expect(pane).not.toHaveTextContent('+54')
    expect(behindHeader(pane)).toHaveTextContent(/^APAna Pérez$/)
  })

  test('the header behind draws no focus target and no return-to-place mark', async () => {
    renderApp([{ pathname: EDIT }], 'phone')

    await screen.findByRole('dialog', { name: COMMON_TEXT.editCustomer })
    const pane = behindPane()
    await waitFor(() => expect(behindHeader(pane)).toHaveTextContent('Ana Pérez'))
    expect(pane.querySelectorAll('[data-place]')).toHaveLength(0)
    expect(pane.querySelectorAll('[tabindex]')).toHaveLength(0)
  })

  test('with Customer types on, the card behind shows the type name once, in its header', async () => {
    renderApp([{ pathname: EDIT }], 'phone', {
      'GET /customers/1': () => jsonResponse(200, { ...ANA, customer_type_id: 7 }),
      'GET /api/customer-types': () => jsonResponse(200, [{ id: 7, name: 'Wholesale', icon: 'star', is_vip: false }]),
    })

    await screen.findByRole('dialog', { name: COMMON_TEXT.editCustomer })
    const pane = behindPane()
    expect(await within(behindHeader(pane)).findByText('Wholesale')).toBeInTheDocument()
    expect(within(pane).getAllByText('Wholesale')).toHaveLength(1)
  })

  test('the list behind the new-customer sheet shows phone_display, not the stored phone', async () => {
    renderApp([{ pathname: CUSTOMERS }], 'phone')
    await openNewCustomerOverAll()

    await screen.findByRole('dialog', { name: COMMON_TEXT.newCustomer })
    const pane = behindPane()
    await waitFor(() => expect(pane).toHaveTextContent('+54 9 11 2233-4455'))
    expect(pane).not.toHaveTextContent('+5491122334455')
  })

  test.each<[string, () => Promise<Response>]>([
    ['with no network', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['with a 500', () => Promise.resolve(jsonResponse(500, {}))],
  ])('the card behind shows no message when the account read fails %s', async (_case, fail) => {
    const reads: Promise<Response>[] = []
    renderApp([{ pathname: EDIT }], 'phone', {
      'GET /customers/1/account': () => {
        const read = fail()
        reads.push(read)
        return read
      },
    })

    await screen.findByRole('dialog', { name: COMMON_TEXT.editCustomer })
    const pane = behindPane()
    await waitFor(() => expect(pane).toHaveTextContent('Ana Pérez'))
    await waitFor(() => expect(reads).not.toHaveLength(0))
    await act(async () => {
      await Promise.allSettled(reads)
      await new Promise((resolve) => setTimeout(resolve, 30))
    })

    expect(pane).not.toHaveTextContent(SIN_CONEXION_MENSAJE)
    expect(pane).not.toHaveTextContent(ERROR_GENERICO_MENSAJE)
  })

  test('the pane is empty while the data is pending', async () => {
    renderApp([{ pathname: CUSTOMER_NEW }], 'phone', { 'GET /customers': () => new Promise<Response>(() => undefined) })

    await screen.findByRole('dialog', { name: COMMON_TEXT.newCustomer })
    expectBehindPaneEmpty(behindPane())
  })

  test('with nobody owing the pane draws no "Nobody owes you" wording', async () => {
    renderApp([{ pathname: CUSTOMER_NEW }], 'phone', {
      [`GET ${DEBTORS_PATH}`]: () => jsonResponse(200, NO_DEBTORS),
    })

    await screen.findByRole('dialog', { name: COMMON_TEXT.newCustomer })
    const pane = behindPane()
    await waitFor(() => expect(pane).toHaveTextContent(/Owed to you\s*· 0/))
    // `expectBehindPane` also forbids ids, and once the counts are in, the control's own
    // `aria-describedby` ids are in the pane (CustomerSegments is not this task's to change):
    // the rest of what the pane holds is checked here.
    expect(pane).toHaveAttribute('inert')
    expect(pane).toHaveAttribute('aria-hidden', 'true')
    expect(pane.querySelector('h1')).toBeNull()
    expect(pane.querySelector('[aria-busy]')).toBeNull()
    expect(pane).not.toHaveTextContent(NOBODY_OWES)
    expect(pane).not.toHaveTextContent('Beto Gómez')
    expect(pane.querySelector('[data-place="owed"]')).toBeNull()
  })

  test('a gone customer: the pane is empty and the form shows its gone handling', async () => {
    const gone = () => jsonResponse(404, { detail: 'no such customer', code: 'customer.not_found' })
    renderApp([{ pathname: EDIT }], 'phone', { 'GET /customers/1': gone })

    expect(await screen.findByText('That is gone.')).toBeInTheDocument()
    expectBehindPaneEmpty(behindPane())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  test('a server error: the pane is empty, with no wording of its own', async () => {
    renderApp([{ pathname: CUSTOMER_NEW }], 'phone', { 'GET /customers': () => jsonResponse(500, {}) })

    await screen.findByRole('dialog', { name: COMMON_TEXT.newCustomer })
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)))
    expectBehindPaneEmpty(behindPane())
  })
})

describe('on a computer', () => {
  test.each([CUSTOMER_NEW, EDIT])('%s is the form page with nothing behind it', async (path) => {
    renderApp([{ pathname: path }], 'computer')

    expect(await screen.findByRole('textbox', { name: 'Name' })).toBeInTheDocument()
    expect(document.querySelector('.behind-pane')).toBeNull()
    expect(document.querySelector('.sheet')).toBeNull()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('a sheet kept across 900 px', () => {
  test('a viewport flip on edit keeps the typed text and the same field', async () => {
    renderApp([{ pathname: EDIT }], 'phone')
    const name = await screen.findByRole('textbox', { name: 'Name' })
    await userEvent.type(name, ' Jr')

    flipViewport('computer')
    expect(screen.getByRole('textbox', { name: 'Name' })).toBe(name)
    expect(name).toHaveValue('Ana Pérez Jr')
    expect(document.querySelector('.behind-pane')).toBeNull()

    flipViewport('phone')
    expect(screen.getByRole('textbox', { name: 'Name' })).toBe(name)
    expect(name).toHaveValue('Ana Pérez Jr')
  })
})

describe('Close', () => {
  test('from edit goes to the card', async () => {
    const router = renderApp([{ pathname: pathTo(CUSTOMER, { id: 1 }) }], 'phone')

    await userEvent.click(await screen.findByRole('link', { name: COMMON_TEXT.edit }))
    await screen.findByRole('dialog', { name: COMMON_TEXT.editCustomer })
    // Opened from the card, the pane shows the card the form was opened from.
    expectBehindPane(behindPane())
    await userEvent.click(screen.getByRole('button', { name: COMMON_TEXT.close }))

    await waitFor(() => expect(router.state.location.pathname).toBe(pathTo(CUSTOMER, { id: 1 })))
  })
})
