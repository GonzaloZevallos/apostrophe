/**
 * `NewSaleSheetHost` at its seam: Testing Library over `createMemoryRouter` with `fetch` faked.
 * Routes are `/sales` (a stub) and `/sales/new` (the host, under a layout that gives it `Me`). One group
 * per acceptance criterion: no lines, a line, stacked Sheets, a save, a direct address, one source of truth.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Outlet, createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, test, vi } from 'vitest'
import type { Me } from '../../api/me'
import { inAppState } from '../../components/inAppState'
import { SheetRouterProvider, sheetDepth } from '../../components/useSheetStack'
import FlashProvider from '../../flash/FlashProvider'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { takeJustRecorded } from '../../justRecorded'
import { SALE_NEW, SALES } from '../../routes'
import { stubViewport } from '../../test-viewport'
import { METHODS_ANSWER } from '../../test-payment-methods'
import NewSaleSheetHost, { type NewSaleSheetHostProps } from './NewSaleSheetHost'
import { lineEditOf } from '../../sales/saleLines'
import type { SaleDraftApi } from '../../sales/useSaleDraft'
import { FORMAT, OTHER_DAY, PRODUCTS, TODAY } from './renderNuevaVentaSheet'

// The draft the host drives, captured so a test can set the fields the Sheet has no control for yet
// (the date, Shipping charged and Note) and read them back: the real hook, wrapped, no production hook.
const captured = vi.hoisted(() => ({ draft: null as SaleDraftApi | null }))
vi.mock('../../sales/useSaleDraft', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../sales/useSaleDraft')>()
  return {
    ...original,
    useSaleDraft: (args: Parameters<typeof original.useSaleDraft>[0]) => {
      const draft = original.useSaleDraft(args)
      captured.draft = draft
      return draft
    },
  }
})
const currentDraft = (): SaleDraftApi => {
  if (captured.draft === null) throw new Error('the host is not mounted')
  return captured.draft
}

const ME: Me = { email: 'a@b.c', business_name: 'Shop', today: TODAY, shown_language: 'en', money: FORMAT } as Me

const ANA = {
  id: 5,
  name: 'Ana',
  phone: null,
  phone_display: null,
  vip: false,
  customer_type_id: null,
  balance: 0,
  owing_since: null,
  standing: 'ok',
}

const BETO = { ...ANA, id: 6, name: 'Beto', customer_type_id: 3 }
const CELIA = { ...ANA, id: 7, name: 'Celia', customer_type_id: 3 }

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** What `GET /api/products?on=` answers for a date; every date answers `PRODUCTS` unless a test replaces this. */
let productsOn: (date: string) => typeof PRODUCTS = () => PRODUCTS
/** The Customer types switch, how the types read answers, and whether Beto (a Customer with a type) is listed. */
let typesSwitch = false
let typesRead: 'ok' | 'held' | 'failed' = 'ok'
let withBeto = false
/** When set, answers every `/api/customer-types` request in place of `typesRead`; `n` counts from 1. */
let typesAnswer: ((n: number) => Promise<Response>) | null = null
let typesRequests = 0
/** Products and Pricing settings fail with a network error while this is true. */
let listOffline = false
let posts: unknown[]
let answerSave: ((response: Response) => void) | null

function stubFetch(holdSave: boolean): void {
  posts = []
  answerSave = null
  typesRequests = 0
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === SALES && init?.method === 'POST') {
        posts.push(JSON.parse(String(init.body)))
        if (holdSave) {
          return new Promise<Response>((resolve) => {
            answerSave = resolve
          })
        }
        return Promise.resolve(json(201, { id: 55 }))
      }
      if (listOffline && (url === '/pricing-settings' || url.startsWith('/api/products'))) {
        return Promise.reject(new TypeError('offline'))
      }
      if (url === '/pricing-settings') return Promise.resolve(json(200, { is_bulk_pricing: true, is_vip_customers: typesSwitch }))
      if (url === '/stock') return Promise.resolve(json(200, { total: 0, entries: [], products: [] }))
      if (url.startsWith('/sales/suggestions')) {
        return Promise.resolve(json(200, { recent_customer_ids: withBeto ? [5, BETO.id, CELIA.id] : [5], most_sold_product_ids: [1, 2, 3], last_payment_method_id: null }))
      }
      if (url.startsWith('/api/products')) {
        return Promise.resolve(json(200, productsOn(decodeURIComponent(url.slice(url.indexOf('=') + 1)))))
      }
      if (url === '/api/payment-methods') return Promise.resolve(json(200, METHODS_ANSWER))
      if (url === '/api/customer-types') {
        typesRequests += 1
        if (typesAnswer !== null) return typesAnswer(typesRequests)
        if (typesRead === 'held') return new Promise<Response>(() => undefined)
        if (typesRead === 'failed') return Promise.resolve(json(500, {}))
        return Promise.resolve(json(200, [{ id: 3, name: 'Mayorista', icon: 'tag', is_vip: false }]))
      }
      if (url.startsWith('/customers')) return Promise.resolve(json(200, withBeto ? [ANA, BETO, CELIA] : [ANA]))
      return Promise.resolve(json(404, {}))
    }),
  )
}

interface Mounted {
  router: ReturnType<typeof createMemoryRouter>
  user: ReturnType<typeof userEvent.setup>
  /** Location changes (a different `location.key`) since mounting. */
  changes: () => number
}

const IN_APP = [SALES, { pathname: SALE_NEW, state: inAppState({ pathname: SALES }) }] as const

function mount({
  entries = IN_APP,
  holdSave = false,
  onSaved,
}: { entries?: readonly unknown[]; holdSave?: boolean; onSaved?: NewSaleSheetHostProps['onSaved'] } = {}): Mounted {
  stubFetch(holdSave)
  const router = createMemoryRouter(
    [
      { path: SALES, element: <h1>Sales list</h1> },
      {
        // The gated layout's FlashProvider: the host announces a saved Sale through it.
        element: (
          <FlashProvider>
            <Outlet context={ME} />
          </FlashProvider>
        ),
        children: [{ path: SALE_NEW, element: <NewSaleSheetHost onSaved={onSaved} /> }],
      },
    ],
    { initialEntries: [...entries] as never, initialIndex: entries.length - 1 },
  )
  let changes = 0
  let key = router.state.location.key
  router.subscribe((state) => {
    if (state.location.key !== key) {
      key = state.location.key
      changes += 1
    }
  })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MoneyFormatProvider format={FORMAT}>
        <SheetRouterProvider router={router}>
          <RouterProvider router={router} />
        </SheetRouterProvider>
      </MoneyFormatProvider>
    </QueryClientProvider>,
  )
  return { router, user: userEvent.setup(), changes: () => changes }
}

afterEach(() => {
  typesSwitch = false
  typesRead = 'ok'
  withBeto = false
  typesAnswer = null
  listOffline = false
  productsOn = () => PRODUCTS
  // A saved Sale leaves the reveal's note, and no `ScrollSync` is mounted here to take it.
  takeJustRecorded()
  cleanup()
  vi.unstubAllGlobals()
})

const sheet = () => screen.getByRole('dialog', { name: 'New sale' })
const question = () => screen.queryByText('Discard the sale?')
const path = (m: Mounted) => m.router.state.location.pathname
const closeButton = () => within(sheet()).getByRole('button', { name: 'Close' })

async function addLine(m: Mounted): Promise<void> {
  await m.user.click(await screen.findByRole('button', { name: 'Add Rosa' }))
}

async function openCollect(m: Mounted): Promise<void> {
  await m.user.click(await screen.findByRole('button', { name: 'Collect' }))
  await screen.findByRole('dialog', { name: /^The sale/ })
}

async function openChooser(m: Mounted): Promise<void> {
  await m.user.click(await within(sheet()).findByRole('button', { name: 'Change' }))
  await screen.findByRole('dialog', { name: 'Choose a customer' })
  await screen.findByRole('button', { name: /Ana/ })
}

const EXITS = [
  ['Close', (m: Mounted) => m.user.click(closeButton())],
  ['Escape', (m: Mounted) => m.user.keyboard('{Escape}')],
  ['system back', (m: Mounted) => act(() => m.router.navigate(-1))],
] as const

describe('with no lines', () => {
  test.each(EXITS)('%s just closes with no question', async (_name, exit) => {
    const m = mount()
    await screen.findByRole('heading', { name: 'Most sold' })
    await exit(m)
    await waitFor(() => expect(path(m)).toBe(SALES))
    expect(question()).toBeNull()
  })

  test('a chosen customer alone gives no question', async () => {
    const m = mount()
    await openChooser(m)
    await m.user.click(screen.getByRole('button', { name: /Ana/ }))
    await waitFor(() => expect(within(sheet()).getByText('Ana')).toBeInTheDocument())
    await m.user.click(closeButton())
    await waitFor(() => expect(path(m)).toBe(SALES))
    expect(question()).toBeNull()
  })
})

describe('with a line', () => {
  test.each(EXITS)('%s asks "Discard the sale?", never the Expense question', async (_name, exit) => {
    const m = mount()
    await addLine(m)
    await exit(m)
    expect(await screen.findByText('Discard the sale?')).toBeInTheDocument()
    expect(screen.queryByText(/expense/i)).toBeNull()
    expect(path(m)).toBe(SALE_NEW)
  })

  test('"No, keep entering" keeps the line, and Close asks again', async () => {
    const m = mount()
    await addLine(m)
    await m.user.click(closeButton())
    await m.user.click(await screen.findByRole('button', { name: 'No, keep entering' }))
    await waitFor(() => expect(question()).toBeNull())
    expect(screen.getByRole('textbox', { name: /^Quantity of Rosa( |$)/ })).toBeInTheDocument()
    await m.user.click(closeButton())
    expect(await screen.findByText('Discard the sale?')).toBeInTheDocument()
  })

  test('"Yes, discard it" lands on the list with one location change', async () => {
    const m = mount()
    await addLine(m)
    await m.user.click(closeButton())
    await m.user.click(await screen.findByRole('button', { name: 'Yes, discard it' }))
    await waitFor(() => expect(path(m)).toBe(SALES))
    expect(m.changes()).toBe(1)
  })

  test('two closes in one act with a clean draft make one location change', async () => {
    const m = mount()
    await screen.findByRole('heading', { name: 'Most sold' })
    await act(async () => {
      closeButton().click()
      closeButton().click()
    })
    await waitFor(() => expect(path(m)).toBe(SALES))
    expect(m.changes()).toBe(1)
  })
})

describe('stacked Sheets', () => {
  test.each([
    ['Close', (m: Mounted) => m.user.click(within(screen.getByRole('dialog', { name: /^The sale/ })).getByRole('button', { name: 'Close' }))],
    ['Escape', (m: Mounted) => m.user.keyboard('{Escape}')],
    ['system back', (m: Mounted) => act(() => m.router.navigate(-1))],
  ] as const)('closing Collect by %s never asks and keeps the line', async (_name, exit) => {
    const m = mount()
    await addLine(m)
    await openCollect(m)
    await exit(m)
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^The sale/ })).toBeNull())
    expect(question()).toBeNull()
    expect(path(m)).toBe(SALE_NEW)
    expect(sheetDepth(m.router.state.location.state)).toBe(0)
    expect(screen.getByRole('textbox', { name: /^Quantity of Rosa( |$)/ })).toBeInTheDocument()
  })

  test('closing the customer search never asks and keeps the line', async () => {
    const m = mount()
    await addLine(m)
    await openChooser(m)
    await m.user.click(screen.getAllByRole('button', { name: 'Close' }).at(-1) as HTMLElement)
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Choose a customer' })).toBeNull())
    expect(question()).toBeNull()
    expect(screen.getByRole('textbox', { name: /^Quantity of Rosa( |$)/ })).toBeInTheDocument()
  })

  test('closing Create customer goes back to the search, never asks and keeps the line', async () => {
    const m = mount()
    await addLine(m)
    await openChooser(m)
    await m.user.type(screen.getByRole('searchbox', { name: 'Search customers' }), 'Lucía')
    await m.user.click(screen.getByRole('button', { name: 'Create customer Lucía' }))
    await waitFor(() => expect(sheetDepth(m.router.state.location.state)).toBe(2))
    await act(() => m.router.navigate(-1))
    await waitFor(() => expect(sheetDepth(m.router.state.location.state)).toBe(1))
    expect(question()).toBeNull()
    expect(screen.getByRole('textbox', { name: /^Quantity of Rosa( |$)/ })).toBeInTheDocument()
  })

  test('Collect, back, then the chooser: Collect is not drawn', async () => {
    const m = mount()
    await addLine(m)
    await openCollect(m)
    await act(() => m.router.navigate(-1))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^The sale/ })).toBeNull())
    await openChooser(m)
    expect(screen.queryByRole('dialog', { name: /^The sale/ })).toBeNull()
  })

  test('over holds while the push is pending, and then Collect shows', async () => {
    const m = mount()
    await addLine(m)
    const open = await screen.findByRole('button', { name: 'Collect' })
    await act(async () => {
      open.click()
      expect(screen.queryByRole('dialog', { name: /^The sale/ })).toBeNull()
    })
    expect(await screen.findByRole('dialog', { name: /^The sale/ })).toBeInTheDocument()
  })

  test('over holds while the push is pending, and then the chooser shows', async () => {
    const m = mount()
    const change = await within(sheet()).findByRole('button', { name: 'Change' })
    await act(async () => {
      change.click()
      expect(screen.queryByRole('dialog', { name: 'Choose a customer' })).toBeNull()
    })
    expect(await screen.findByRole('dialog', { name: 'Choose a customer' })).toBeInTheDocument()
    expect(path(m)).toBe(SALE_NEW)
  })

  test('Escape during a held save leaves Collect open', async () => {
    const m = mount({ holdSave: true })
    await addLine(m)
    await openCollect(m)
    await m.user.click(await screen.findByRole('button', { name: /^How they pay/ }))
    await m.user.click(await screen.findByRole('button', { name: 'Cash' }))
    await m.user.click(within(screen.getByRole('dialog', { name: /^The sale/ })).getByRole('button', { name: /^Collect/ }))
    await waitFor(() => expect(posts).toHaveLength(1))
    await m.user.keyboard('{Escape}')
    expect(screen.getByRole('dialog', { name: /^The sale/ })).toBeInTheDocument()
    expect(sheetDepth(m.router.state.location.state)).toBe(1)
    await act(async () => answerSave?.(json(201, { id: 55 })))
    await waitFor(() => expect(path(m)).toBe(SALES))
  })

  test('Escape inside an open Selector list closes only the list', async () => {
    const m = mount()
    await addLine(m)
    await openCollect(m)
    await m.user.click(await screen.findByRole('button', { name: /^How they pay/ }))
    await screen.findByRole('button', { name: 'Cash' })
    await m.user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Cash' })).toBeNull())
    expect(screen.getByRole('dialog', { name: /^The sale/ })).toBeInTheDocument()
    expect(question()).toBeNull()
  })
})

describe('a save', () => {
  /** Returns the location changes counted before the save is tapped. */
  async function saveWithLine(m: Mounted): Promise<number> {
    await addLine(m)
    await openCollect(m)
    await m.user.click(await screen.findByRole('button', { name: /^How they pay/ }))
    await m.user.click(await screen.findByRole('button', { name: 'Cash' }))
    await waitFor(() => expect(sheetDepth(m.router.state.location.state)).toBe(1))
    const before = m.changes()
    await m.user.click(within(screen.getByRole('dialog', { name: /^The sale/ })).getByRole('button', { name: /^Collect/ }))
    return before
  }

  test('with a line never asks and makes exactly one location change, landing on the list', async () => {
    const m = mount()
    const before = await saveWithLine(m)
    await waitFor(() => expect(path(m)).toBe(SALES))
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect(posts).toHaveLength(1)
    expect(question()).toBeNull()
    // The Collect entry and the Sheet's own are walked back in one traversal.
    expect(m.changes() - before).toBe(1)
  })

  test('a custom onSaved receives the id and the customer name, and the host does not leave', async () => {
    const onSaved = vi.fn<NonNullable<NewSaleSheetHostProps['onSaved']>>()
    const m = mount({ onSaved })
    await openChooser(m)
    await m.user.click(screen.getByRole('button', { name: /Ana/ }))
    await waitFor(() => expect(within(sheet()).getByText('Ana')).toBeInTheDocument())
    await saveWithLine(m)
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(55, 'Ana'))
    expect(path(m)).toBe(SALE_NEW)
    // The caller owns its exit: no note for the Customer's card either.
    expect(takeJustRecorded()).toBeNull()
  })
})

describe('a direct address', () => {
  const DIRECT = [SALE_NEW] as const

  test('with no lines Close replaces with the parent and asks nothing', async () => {
    const m = mount({ entries: DIRECT })
    await screen.findByRole('heading', { name: 'Most sold' })
    await m.user.click(closeButton())
    await waitFor(() => expect(path(m)).toBe(SALES))
    expect(question()).toBeNull()
    expect(m.router.state.historyAction).toBe('REPLACE')
  })

  test('with a line Close asks, and "Yes" lands on the list with one change', async () => {
    const m = mount({ entries: DIRECT })
    await addLine(m)
    await m.user.click(closeButton())
    expect(await screen.findByText('Discard the sale?')).toBeInTheDocument()
    await m.user.click(screen.getByRole('button', { name: 'Yes, discard it' }))
    await waitFor(() => expect(path(m)).toBe(SALES))
    expect(m.changes()).toBe(1)
  })

  test('the Customer row says "No customer", never the Loading mark', async () => {
    mount({ entries: DIRECT })
    expect(within(sheet()).getByText('No customer')).toBeInTheDocument()
  })
})

describe('one source of truth', () => {
  // The host draws the register (a page, no backdrop) at computer width, so the Sheet's computer backdrop is no longer
  // reachable through it; the Sheet's own tests keep that rule.
  test.skip('on a computer the backdrop does nothing once a line is added, and works again after Remove line', async () => {
    stubViewport('computer')
    const m = mount()
    await addLine(m)
    const backdrop = sheet().parentElement as HTMLElement
    await m.user.click(backdrop)
    expect(path(m)).toBe(SALE_NEW)
    expect(question()).toBeNull()
    await m.user.click(screen.getByRole('button', { name: 'Edit Rosa' }))
    await m.user.click(await screen.findByRole('button', { name: 'Remove line' }))
    await waitFor(() => expect(screen.queryByRole('textbox', { name: /^Quantity of Rosa( |$)/ })).toBeNull())
    await m.user.click(backdrop)
    await waitFor(() => expect(path(m)).toBe(SALES))
  })

  test('the guard and the Sheet follow one line added, and both clear after Remove line', async () => {
    const m = mount()
    await screen.findByRole('heading', { name: 'Most sold' })
    // The computer backdrop: an untouched Sheet closes on a click on it, a touched one does not.
    await addLine(m)
    await m.user.click(closeButton())
    expect(await screen.findByText('Discard the sale?')).toBeInTheDocument()
    await m.user.click(screen.getByRole('button', { name: 'No, keep entering' }))
    await waitFor(() => expect(question()).toBeNull())
    await m.user.click(screen.getByRole('button', { name: 'Edit Rosa' }))
    await m.user.click(await screen.findByRole('button', { name: 'Remove line' }))
    await waitFor(() => expect(screen.queryByRole('textbox', { name: /^Quantity of Rosa( |$)/ })).toBeNull())
    await m.user.click(closeButton())
    await waitFor(() => expect(path(m)).toBe(SALES))
    expect(question()).toBeNull()
  })
})

describe('the line detail', () => {
  const detail = () => screen.findByRole('dialog', { name: 'Rosa' })
  const openRosa = (m: Mounted) => m.user.click(screen.getByRole('button', { name: 'Edit Rosa' }))
  const inDetail = () => within(screen.getByRole('dialog', { name: 'Rosa' }))

  test('tapping a priced line opens its detail as one Sheet over the form', async () => {
    const m = mount()
    await addLine(m)
    await openRosa(m)
    expect(await detail()).toBeInTheDocument()
    expect(sheetDepth(m.router.state.location.state)).toBe(1)
    expect(path(m)).toBe(SALE_NEW)
  })

  test('the − and + controls change the quantity and never open the detail', async () => {
    const m = mount()
    await addLine(m)
    await m.user.click(screen.getByRole('button', { name: 'Add one Rosa' }))
    expect(screen.getByRole('textbox', { name: /^Quantity of Rosa( |$)/ })).toHaveValue('2')
    await m.user.click(screen.getByRole('button', { name: 'Remove one Rosa' }))
    expect(screen.getByRole('textbox', { name: /^Quantity of Rosa( |$)/ })).toHaveValue('1')
    expect(screen.queryByRole('dialog', { name: 'Rosa' })).toBeNull()
    expect(sheetDepth(m.router.state.location.state)).toBe(0)
  })

  test('a line in the search results opens its detail', async () => {
    const m = mount()
    await addLine(m)
    await m.user.type(screen.getByRole('searchbox', { name: 'Search products' }), 'ros')
    await openRosa(m)
    expect(await detail()).toBeInTheDocument()
  })

  test.each([
    ['Close', (m: Mounted) => m.user.click(inDetail().getByRole('button', { name: 'Close' }))],
    ['Escape', (m: Mounted) => m.user.keyboard('{Escape}')],
    ['system back', (m: Mounted) => act(() => m.router.navigate(-1))],
  ] as const)('closing the detail by %s keeps every line and never asks', async (_name, exit) => {
    const m = mount()
    await addLine(m)
    await openRosa(m)
    await detail()
    await exit(m)
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Rosa' })).toBeNull())
    expect(question()).toBeNull()
    expect(path(m)).toBe(SALE_NEW)
    expect(sheetDepth(m.router.state.location.state)).toBe(0)
    expect(screen.getByRole('textbox', { name: /^Quantity of Rosa( |$)/ })).toBeInTheDocument()
  })

  test('Done with a changed quantity updates the line and closes the detail', async () => {
    const m = mount()
    await addLine(m)
    await openRosa(m)
    const quantity = within(await detail()).getByRole('textbox', { name: 'Quantity' })
    await m.user.clear(quantity)
    await m.user.type(quantity, '3')
    await m.user.click(inDetail().getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Rosa' })).toBeNull())
    expect(screen.getByRole('textbox', { name: /^Quantity of Rosa( |$)/ })).toHaveValue('3')
    expect(question()).toBeNull()
  })

  test('Done with nothing changed closes and leaves the line as it was', async () => {
    const m = mount()
    await addLine(m)
    await openRosa(m)
    await detail()
    await m.user.click(inDetail().getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Rosa' })).toBeNull())
    expect(screen.getByRole('textbox', { name: /^Quantity of Rosa( |$)/ })).toHaveValue('1')
  })

  test('Remove line on the last line returns to a clean draft and keeps the customer', async () => {
    const m = mount()
    await openChooser(m)
    await m.user.click(screen.getByRole('button', { name: /Ana/ }))
    await waitFor(() => expect(within(sheet()).getByText('Ana')).toBeInTheDocument())
    await addLine(m)
    act(() => {
      currentDraft().setDate(OTHER_DAY)
      currentDraft().setShipping('250')
      currentDraft().setNote('Leave at the door')
    })
    await waitFor(() => expect(currentDraft().state.note).toBe('Leave at the door'))
    const before = currentDraft().state
    expect(before.date).toBe(OTHER_DAY)
    expect(before.shipping).toBe('250')
    await openRosa(m)
    await detail()
    await m.user.click(inDetail().getByRole('button', { name: 'Remove line' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Rosa' })).toBeNull())
    const after = currentDraft().state
    expect(after.lines).toEqual([])
    expect(after.customerId).toBe(before.customerId)
    expect(after.date).toBe(OTHER_DAY)
    expect(after.shipping).toBe('250')
    expect(after.note).toBe('Leave at the door')
    expect(question()).toBeNull()
    expect(screen.queryByRole('textbox', { name: /^Quantity of Rosa( |$)/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Collect' })).toBeNull()
    expect(within(sheet()).getByText('Add a product to collect')).toBeInTheDocument()
    expect(within(sheet()).getByText('Ana')).toBeInTheDocument()
    // A clean draft: Close leaves with no question.
    await m.user.click(closeButton())
    await waitFor(() => expect(path(m)).toBe(SALES))
    expect(question()).toBeNull()
  })
})

describe('a date change in Collect', () => {
  const dialog = () => screen.getByRole('dialog', { name: /^The sale/ })
  const noRosaOnOtherDay = () => {
    productsOn = (date) => (date === OTHER_DAY ? PRODUCTS.map((product) => (product.id === 1 ? { ...product, current_price: null } : product)) : PRODUCTS)
  }
  const setDate = async (m: Mounted, date: string) => {
    await m.user.click(within(dialog()).getByRole('button', { name: /^Date, shipping and note/ }))
    fireEvent.change(within(dialog()).getByLabelText('Date'), { target: { value: date } })
  }

  test('a date that leaves a line unpriced keeps Collect open, says which Product and sends no request', async () => {
    noRosaOnOtherDay()
    const m = mount()
    await addLine(m)
    await openCollect(m)
    await setDate(m, OTHER_DAY)
    expect(await within(dialog()).findByText(/^Rosa has no price on /)).toBeInTheDocument()
    await m.user.click(within(dialog()).getByRole('button', { name: 'Collect' }))
    expect(dialog()).toBeInTheDocument()
    expect(path(m)).toBe(SALE_NEW)
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect(posts).toHaveLength(0)
  })

  test('the new date is the Sale in progress behind it: it stays after Collect closes and a reopened Collect starts from it', async () => {
    const m = mount()
    await addLine(m)
    await openCollect(m)
    await setDate(m, OTHER_DAY)
    await waitFor(() => expect(currentDraft().state.date).toBe(OTHER_DAY))
    await m.user.click(within(dialog()).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^The sale/ })).toBeNull())
    expect(currentDraft().state.date).toBe(OTHER_DAY)
    await openCollect(m)
    await m.user.click(within(dialog()).getByRole('button', { name: /^Date, shipping and note/ }))
    expect(within(dialog()).getByLabelText('Date')).toHaveValue(OTHER_DAY)
  })
})

describe('the Customer type', () => {
  const collect = () => screen.queryByRole('button', { name: 'Collect' })
  const rowOf = (name: string): HTMLElement => {
    const found = screen.getAllByRole('listitem').find((item) => (item.textContent ?? '').startsWith(name))
    if (found === undefined) throw new Error(`no row for ${name}`)
    return found
  }
  async function pick(m: Mounted, name: string): Promise<void> {
    await m.user.click(await within(sheet()).findByRole('button', { name: 'Change' }))
    await m.user.click(await screen.findByRole('button', { name: new RegExp(name) }))
    await waitFor(() => expect(within(sheet()).getByText(name)).toBeInTheDocument())
  }
  async function addLines(m: Mounted, ids: number[]): Promise<void> {
    await screen.findByRole('heading', { name: 'Most sold' })
    act(() => ids.forEach((id) => currentDraft().addProduct(id)))
    await waitFor(() => expect(currentDraft().state.lines).toHaveLength(ids.length))
    void m
  }

  test('with the types read held there is no Collect and the lines show the mark, not a price', async () => {
    typesSwitch = true
    typesRead = 'held'
    withBeto = true
    const m = mount()
    await addLines(m, [1, 2])
    await pick(m, 'Beto')
    await waitFor(() => expect(within(rowOf('Rosa')).queryByText(/\$/)).toBeNull())
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(rowOf('Rosa').textContent ?? '').not.toMatch(/\$|No price/)
    expect(rowOf('Árbol').textContent ?? '').not.toMatch(/\$|No price/)
    expect(collect()).toBeNull()
  })

  test('a failed types read keeps the marks and offers no Collect', async () => {
    typesSwitch = true
    typesRead = 'failed'
    withBeto = true
    const m = mount()
    await addLines(m, [1])
    await pick(m, 'Beto')
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.some(([url]) => url === '/api/customer-types')).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(rowOf('Rosa').textContent ?? '').not.toMatch(/\$|No price/)
    expect(collect()).toBeNull()
  })

  test('a Gift line and a Special price line keep their price while the others show the mark', async () => {
    typesSwitch = true
    typesRead = 'held'
    withBeto = true
    const m = mount()
    await addLines(m, [1, 2, 3])
    const gift = lineEditOf({ quantityText: '1', gift: true, specialText: '' }, 'gram', FORMAT)
    const special = lineEditOf({ quantityText: '1', gift: false, specialText: '700' }, 'gram', FORMAT)
    if (!gift.ok || !special.ok) throw new Error('the edits are valid')
    act(() => {
      currentDraft().editLine(1, gift.edit)
      currentDraft().editLine(2, special.edit)
    })
    await pick(m, 'Beto')
    await waitFor(() => expect(within(rowOf('Rosa')).getByText(/\$/)).toBeInTheDocument())
    expect(within(rowOf('Árbol')).getByText(/700/)).toBeInTheDocument()
    expect(rowOf('Sin precio').textContent ?? '').not.toMatch(/\$|No price/)
    expect(collect()).toBeNull()
  })

  test.each<['held' | 'failed']>([['held'], ['failed']])(
    'with Customer types switched off a typed Customer gets list prices and Collect, the read %s',
    async (read) => {
      typesRead = read
      withBeto = true
      const m = mount()
      await addLines(m, [1])
      await pick(m, 'Beto')
      await waitFor(() => expect(within(rowOf('Rosa')).getByText(/1[.,]000/)).toBeInTheDocument())
      expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
    },
  )

  test('choosing a Customer with no type clears the mark and offers Collect', async () => {
    typesSwitch = true
    typesRead = 'held'
    withBeto = true
    const m = mount()
    await addLines(m, [1])
    await pick(m, 'Beto')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(collect()).toBeNull()
    await pick(m, 'Ana')
    expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
    expect(within(rowOf('Rosa')).getByText(/1[.,]000/)).toBeInTheDocument()
  })

  test('choosing No customer after a typed Customer clears the mark and offers Collect', async () => {
    typesSwitch = true
    typesRead = 'held'
    withBeto = true
    const m = mount()
    await addLines(m, [1])
    await pick(m, 'Beto')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(collect()).toBeNull()
    await m.user.click(await within(sheet()).findByRole('button', { name: 'Change' }))
    await m.user.click(await screen.findByRole('button', { name: 'Continue without a customer' }))
    expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
    expect(within(rowOf('Rosa')).getByText(/1[.,]000/)).toBeInTheDocument()
  })

  describe('a failed types read', () => {
    const OK = () => Promise.resolve(json(200, [{ id: 3, name: 'Mayorista', icon: 'tag', is_vip: false }]))
    const WITHOUT_TYPE = () => Promise.resolve(json(200, [{ id: 9, name: 'Otro', icon: 'tag', is_vip: false }]))
    const SERVER = () => Promise.resolve(json(500, {}))
    const NETWORK = () => Promise.reject(new TypeError('offline'))
    const OFFLINE = "You're offline"
    const GENERIC = 'Something went wrong. Try again.'
    const typesCalls = () => vi.mocked(fetch).mock.calls.filter(([url]) => url === '/api/customer-types').length
    const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 50)))
    const rowAbove = (text: string): void => {
      const row = within(sheet()).getByRole('button', { name: 'Change' }).parentElement
      expect(row?.nextElementSibling).toContainElement(screen.getByText(text))
    }
    async function start(answer: typeof typesAnswer, { ids = [1] as number[] | null, vip = true } = {}): Promise<Mounted> {
      typesSwitch = vip
      withBeto = true
      typesAnswer = answer
      const m = mount()
      if (ids !== null) await addLines(m, ids)
      else await within(sheet()).findByRole('button', { name: 'Change' })
      return m
    }

    test.each([
      ['network', NETWORK, OFFLINE],
      ['server', SERVER, GENERIC],
    ])('a %s failure shows its notice under the Customer row and no Collect', async (_cause, answer, text) => {
      const m = await start(answer)
      await pick(m, 'Beto')
      expect(await screen.findByText(text)).toBeInTheDocument()
      rowAbove(text)
      expect(screen.getAllByText(text)).toHaveLength(1)
      expect(collect()).toBeNull()
    })

    test('a failed read, then Change and the same Customer: a second request, then the type price and Collect', async () => {
      const m = await start((n) => (n === 1 ? SERVER() : OK()))
      await pick(m, 'Beto')
      await screen.findByText(GENERIC)
      await pick(m, 'Beto')
      expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
      expect(await within(sheet()).findByText('Prices for Mayorista')).toBeInTheDocument()
      expect(typesCalls()).toBe(2)
      expect(screen.queryByText(GENERIC)).toBeNull()
      expect(currentDraft().state.lines).toHaveLength(1)
    })

    test('a settled answer without the type shows the notice; the same Customer again sends a second request that brings the type', async () => {
      const m = await start((n) => (n === 1 ? WITHOUT_TYPE() : OK()))
      await pick(m, 'Beto')
      await screen.findByText(GENERIC)
      expect(collect()).toBeNull()
      await pick(m, 'Beto')
      expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
      expect(await within(sheet()).findByText('Prices for Mayorista')).toBeInTheDocument()
      expect(typesCalls()).toBe(2)
    })

    test('a network failure on that retry shows SinConexion', async () => {
      const m = await start((n) => (n === 1 ? WITHOUT_TYPE() : NETWORK()))
      await pick(m, 'Beto')
      await screen.findByText(GENERIC)
      await pick(m, 'Beto')
      expect(await screen.findByText(OFFLINE)).toBeInTheDocument()
      expect(screen.queryByText(GENERIC)).toBeNull()
      rowAbove(OFFLINE)
    })

    test('choosing a typed Customer while the first types request is in flight sends exactly one request', async () => {
      const m = await start(() => new Promise<Response>(() => undefined))
      await pick(m, 'Beto')
      await waitFor(() => expect(typesCalls()).toBe(1))
      await pick(m, 'Beto')
      await settle()
      expect(typesCalls()).toBe(1)
    })

    test('failed for typed A, then No customer, then typed B: exactly one new request', async () => {
      const m = await start((n) => (n === 1 ? SERVER() : OK()))
      await pick(m, 'Beto')
      await screen.findByText(GENERIC)
      await m.user.click(await within(sheet()).findByRole('button', { name: 'Change' }))
      await m.user.click(await screen.findByRole('button', { name: 'Continue without a customer' }))
      await waitFor(() => expect(screen.queryByText(GENERIC)).toBeNull())
      expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
      await pick(m, 'Celia')
      expect(await within(sheet()).findByText('Prices for Mayorista')).toBeInTheDocument()
      await settle()
      expect(typesCalls()).toBe(2)
    })

    test('settled without the type, the same Customer twice while the retry is held: one new request, released with the type', async () => {
      let release: () => void = () => undefined
      const m = await start((n) => {
        if (n === 1) return WITHOUT_TYPE()
        return new Promise<Response>((resolve) => {
          release = () => void OK().then(resolve)
        })
      })
      await pick(m, 'Beto')
      await screen.findByText(GENERIC)
      await pick(m, 'Beto')
      await waitFor(() => expect(typesCalls()).toBe(2))
      await pick(m, 'Beto')
      await settle()
      expect(typesCalls()).toBe(2)
      act(() => release())
      expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
      expect(await within(sheet()).findByText('Prices for Mayorista')).toBeInTheDocument()
    })

    test('with the Customer types switch off a failed read sends no retry, shows no notice and offers Collect', async () => {
      const m = await start(SERVER, { vip: false })
      await pick(m, 'Beto')
      await waitFor(() => expect(typesCalls()).toBe(1))
      await settle()
      expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
      await pick(m, 'Beto')
      await settle()
      expect(typesCalls()).toBe(1)
      expect(screen.queryByText(GENERIC)).toBeNull()
      expect(collect()).not.toBeNull()
    })

    test('with Products and types both failing offline the list notice is the only one; once the list recovers the Customer notice shows', async () => {
      listOffline = true
      const m = await start(NETWORK, { ids: null })
      await screen.findByText(OFFLINE)
      act(() => currentDraft().addProduct(1))
      await pick(m, 'Beto')
      await waitFor(() => expect(typesCalls()).toBe(1))
      await settle()
      expect(screen.getAllByText(OFFLINE)).toHaveLength(1)
      const searchBlock = within(sheet()).getByRole('searchbox', { name: 'Search products' }).closest<HTMLElement>('.nv-productos')
      expect(searchBlock).not.toBeNull()
      expect(searchBlock).toContainElement(screen.getByText(OFFLINE))
      const productCalls = () => vi.mocked(fetch).mock.calls.filter(([url]) => String(url).startsWith('/api/products')).length
      const before = productCalls()
      const typesBefore = typesCalls()
      listOffline = false
      act(() => {
        document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))
      })
      await waitFor(() => expect(productCalls()).toBe(before + 1))
      await waitFor(() => rowAbove(OFFLINE))
      expect(screen.getAllByText(OFFLINE)).toHaveLength(1)
      expect(typesCalls()).toBe(typesBefore)
      expect(collect()).toBeNull()
    })

    test.each([['Ana'], ['No customer']])('choosing %s after a failed read clears the notice', async (choice) => {
      const m = await start(SERVER)
      await pick(m, 'Beto')
      await screen.findByText(GENERIC)
      if (choice === 'Ana') await pick(m, 'Ana')
      else {
        await m.user.click(await within(sheet()).findByRole('button', { name: 'Change' }))
        await m.user.click(await screen.findByRole('button', { name: 'Continue without a customer' }))
      }
      await waitFor(() => expect(screen.queryByText(GENERIC)).toBeNull())
    })
  })
})
