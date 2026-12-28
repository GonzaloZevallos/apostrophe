/** The Sale page's shared deletion (`sale-detail.md`, "El borrado compartido"), at the screen seam:
 * Testing Library, `fetch` faked, the responses whose order matters held until the test ends them. */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { createMemoryRouter, Outlet, RouterProvider, useLocation } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import SALE from '../../api/fixtures/sale-detail.json'
import type { Me } from '../../api/me'
import { readFeedback, saleJustSaved } from '../../components/feedback'
import Notice from '../../components/Notice'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { flashLayoutRoute } from '../../test/flashLayoutRoute'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { SHOWN_EN } from '../../test/shownLanguage'
import { keys } from '../../api/keys'
import { CUSTOMER, CUSTOMERS, pathTo, SALE as SALE_ROUTE, SALES } from '../../routes'
import { FROM_ACCOUNT } from '../../sales/accountEntry'
import Shell from '../../shell/Shell'
import VentaDetalle from './VentaDetalle'

const NO_CUSTOMER = { ...SALE, customer: null }
const SALE_10 = pathTo(SALE_ROUTE, { id: 10 })

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
type Ending = () => Response | Promise<Response>
const deleted: Ending = () => json(200, { returned: [] })
const gone: Ending = () => json(404, { code: 'sale.not_found' })
const failed: Ending = () => json(500, {})
const offline: Ending = () => Promise.reject(new TypeError('Failed to fetch'))

/** Holds the next request until the returned function ends it. */
function holdNext(): (ending: Ending) => Promise<void> {
  let release: (ending: Ending) => void = () => undefined
  const held = new Promise<Ending>((resolve) => (release = resolve))
  vi.mocked(fetch).mockImplementationOnce(async () => (await held)())
  return (ending) =>
    act(async () => {
      release(ending)
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
}

function VentasProbe() {
  const feedback = readFeedback(useLocation().state)
  return <span>sales list{feedback !== null && <Notice {...feedback} />}</span>
}

const ME: Me = { email: 'ana@x.com', business_name: 'La Huerta', today: '2026-10-03', shown_language: SHOWN_EN, money: { symbol: '$', decimals: 0 } }

interface Harness {
  /** Draws the back arrow that shows what the screen declared. */
  inShell?: boolean
  /** Holds every navigation to Sales, so the Sale's page stays mounted until it resolves. */
  salesLoader?: () => Promise<null>
  /** A Customer card's path, as the history entry under the Sale. */
  card?: string
}

async function openSale(state: unknown = saleJustSaved(), { inShell = false, salesLoader, card }: Harness = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const pages = [
    { path: SALES, handle: { screen: 'sales' }, element: <VentasProbe />, loader: salesLoader },
    { path: SALE_ROUTE, handle: { screen: 'sale' }, element: <VentaDetalle /> },
    { path: CUSTOMER, handle: { screen: 'customer' }, element: <span>customer card</span> },
  ]
  const router = createMemoryRouter(
    [flashLayoutRoute(inShell ? [{ element: <Outlet context={ME} />, children: [{ element: <Shell />, children: pages }] }] : pages)],
    { initialEntries: [...(card === undefined ? [] : [card]), { pathname: SALE_10, state }] },
  )
  render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>
          <SheetRouterProvider router={router}>
            <RouterProvider router={router} />
          </SheetRouterProvider>
        </MoneyFormatProvider>
      </QueryClientProvider>
    </StrictMode>,
  )
  await screen.findByRole('heading', { name: 'Sale #2' })
  return { router, queryClient }
}

type App = Awaited<ReturnType<typeof openSale>>

/** Leaves for Sales and opens Sale 10 again. */
async function reopen({ router }: App, state?: unknown): Promise<void> {
  await act(() => router.navigate(SALES))
  await act(() => router.navigate(SALE_10, { state }))
}

const button = (name: string) => screen.getByRole('button', { name })
const tap = (name: string) => userEvent.click(button(name))
const deletions = () => vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === 'DELETE')

type Action = 'Void' | 'Undo'

/** Sends the deletion by either action and holds its answer. */
async function startDeletion(action: Action) {
  if (action === 'Void') {
    await tap('Void')
    await screen.findByRole('alertdialog')
  }
  const end = holdNext()
  await tap(action === 'Void' ? 'Yes, void' : 'Undo')
  return end
}

function expectFaded(): void {
  expect(button('Void')).toHaveAttribute('aria-busy', 'true')
  expect(button('Void')).toHaveAttribute('aria-disabled', 'true')
  expect(button('Void')).toBeEnabled()
  expect(button('Assign customer')).toBeDisabled()
}

function expectWorking(): void {
  expect(button('Void')).not.toHaveAttribute('aria-busy')
  expect(button('Void')).not.toHaveAttribute('aria-disabled')
  expect(button('Assign customer')).toBeEnabled()
}

const GONE_WORDS = 'That is gone. The list is up to date.'
const TOASTS: [Action, string][] = [
  ['Void', 'Sale deleted'],
  ['Undo', 'Sale deleted · its stock goes back'],
]

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => json(200, NO_CUSTOMER)))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

/** Whether the gone screen is drawn at any moment from now on, however briefly. */
function watchForGoneScreen(): () => boolean {
  const records: MutationRecord[] = []
  const observer = new MutationObserver((batch) => records.push(...batch))
  observer.observe(document.body, { childList: true, subtree: true })
  return () =>
    [...records, ...observer.takeRecords()].some((record) =>
      [...record.addedNodes].some((node) => node.textContent?.includes('Back to Sales')),
    )
}

async function expectSales(words: string, { router }: App): Promise<void> {
  expect(await screen.findByText('sales list')).toBeInTheDocument()
  expect(screen.getByText(words)).toBeInTheDocument()
  expect(router.state.historyAction).toBe('REPLACE')
}

test.each(TOASTS)('"%s" leaves for Sales, replacing the entry, with "%s"', async (action, words) => {
  const app = await openSale()
  const end = await startDeletion(action)

  await end(deleted)

  await expectSales(words, app)
})

test.each<[string, Ending, string]>([
  ['fails', failed, 'Something went wrong. Try again.'],
  ['is offline', offline, "You're offline"],
])('the page that started a deletion that %s stays, with its notice above Void until the next tap', async (_case, ending, words) => {
  await openSale()
  const end = await startDeletion('Void')

  await end(ending)

  const notice = screen.getByText(words)
  expect(notice.compareDocumentPosition(button('Void')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  holdNext()
  await tap('Void')
  expect(screen.queryByText(words)).not.toBeInTheDocument()
})

test('gone on the page that started it, opened from the Account: the gone notice, and the Customer card is forgotten', async () => {
  const card = pathTo(CUSTOMER, { id: 7 })
  const app = await openSale({ ...FROM_ACCOUNT, from: card }, { card })
  const cached = [keys.customer('7'), keys.customerAccount('7')]
  cached.forEach((key) => app.queryClient.setQueryData(key, {}))
  const end = await startDeletion('Void')

  await end(gone)

  expect(await screen.findByText('customer card')).toBeInTheDocument()
  expect(screen.getByText(GONE_WORDS)).toBeInTheDocument()
  expect(app.router.state.historyAction).toBe('POP')
  expect(cached.map((key) => app.queryClient.getQueryData(key))).toEqual([undefined, undefined])
})

test.each(TOASTS)('a page reopened while "%s" deletes is faded, and leaves with "%s"', async (action, words) => {
  const app = await openSale()
  const end = await startDeletion(action)
  await reopen(app)

  expectFaded()
  await end(deleted)

  await expectSales(words, app)
  expect(deletions()).toHaveLength(1)
})

test.each<[string, Ending]>([
  ['fails', failed],
  ['is offline', offline],
])('a page reopened while a deletion that %s runs gets all three back, with no notice', async (_case, ending) => {
  const app = await openSale()
  const end = await startDeletion('Undo')
  await reopen(app, saleJustSaved())

  expectFaded()
  expect(button('Undo')).toBeDisabled()
  expect(button('Copy')).toBeEnabled()
  await end(ending)

  expectWorking()
  expect(button('Undo')).toBeEnabled()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.queryByText("You're offline")).not.toBeInTheDocument()
  expect(screen.queryByText(GONE_WORDS)).not.toBeInTheDocument()
  await tap('Void')
  expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
})

test('left and come back to, a deletion that fails shows no notice', async () => {
  const { router } = await openSale()
  const end = await startDeletion('Void')

  await act(() => router.navigate(SALES))
  await act(() => router.navigate(-1))
  await end(failed)

  expect(screen.getByRole('heading', { name: 'Sale #2' })).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test('it shows Loading while its own read runs, and leaves even when that read finds the Sale gone', async () => {
  const app = await openSale()
  const end = await startDeletion('Void')
  const endRead = holdNext()
  await reopen(app)

  await end(deleted)
  expect(await screen.findByRole('progressbar', { name: 'Loading' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Void' })).not.toBeInTheDocument()
  const goneScreenDrawn = watchForGoneScreen()
  await endRead(gone)

  await expectSales('Sale deleted', app)
  expect(goneScreenDrawn()).toBe(false)
})

test('the same id with another Sale number opens normally, while the old one deletes and after', async () => {
  const app = await openSale()
  const end = await startDeletion('Undo')
  vi.mocked(fetch).mockImplementation(async () => json(200, { ...NO_CUSTOMER, number: 9 }))
  await reopen(app)
  await screen.findByRole('heading', { name: 'Sale #9' })

  expectWorking()
  await end(deleted)

  expect(screen.getByRole('heading', { name: 'Sale #9' })).toBeInTheDocument()
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
})

/** Voids Sale 10 from a second entry of its page, so going back twice reaches the older one. */
async function voidFromNewerPage(): Promise<App> {
  const app = await openSale()
  await reopen(app)
  const end = await startDeletion('Void')
  await end(deleted)
  await expectSales('Sale deleted', app)
  return app
}

const goBackToOlderPage = ({ router }: App) => act(() => router.navigate(-2))

test('going back to an older page of a voided Sale ends on Sales, with no toast, gone notice or gone screen', async () => {
  const app = await voidFromNewerPage()
  vi.mocked(fetch).mockImplementation(async () => gone())
  const goneScreenDrawn = watchForGoneScreen()

  await goBackToOlderPage(app)

  expect((await screen.findByText('sales list')).textContent).toBe('sales list')
  expect(app.router.state.historyAction).toBe('REPLACE')
  expect(goneScreenDrawn()).toBe(false)
})

test('an older page of a voided Sale whose own read fails offline shows that error', async () => {
  const app = await voidFromNewerPage()
  vi.mocked(fetch).mockImplementation(async () => offline())

  await goBackToOlderPage(app)

  expect(await screen.findByText("You're offline")).toBeInTheDocument()
  expect(app.router.state.location.pathname).toBe(SALE_10)
})

test('after a success, the same id with another Sale number opens normally', async () => {
  const app = await voidFromNewerPage()
  vi.mocked(fetch).mockImplementation(async () => json(200, { ...NO_CUSTOMER, number: 9 }))

  await act(() => app.router.navigate(SALE_10))

  expect(await screen.findByRole('heading', { name: 'Sale #9' })).toBeInTheDocument()
  expectWorking()
  expect(app.router.state.location.pathname).toBe(SALE_10)
})

const GONE_LINK = { name: 'Back to Sales' }
const saleReads = () =>
  vi.mocked(fetch).mock.calls.filter(([input, init]) => input === SALE_10 && (init?.method ?? 'GET') === 'GET').length
const arrows = () => screen.queryAllByRole('button', { name: /^‹ / }).map((back) => back.textContent)

/** Reads the Sale again on the page already open, and holds the answer. */
async function readAgain({ queryClient }: App) {
  const end = holdNext()
  await act(async () => void queryClient.refetchQueries({ queryKey: keys.sale('10') }))
  return end
}

/** An error answer is drawn some ticks after it arrives: an absence means nothing before. */
const readFailed = ({ queryClient }: App) =>
  waitFor(() => expect(queryClient.getQueryState(keys.sale('10'))?.status).toBe('error'))

/** Opened from the Account, voided, left and opened again, with that page's read held. */
async function reopenFromAccount() {
  const account = { ...FROM_ACCOUNT, from: pathTo(CUSTOMER, { id: SALE.customer.id }) }
  vi.mocked(fetch).mockImplementation(async () => json(200, SALE))
  const app = await openSale(account, { inShell: true })
  const cached = [keys.customer(String(SALE.customer.id)), keys.customerAccount(String(SALE.customer.id))]
  cached.forEach((key) => app.queryClient.setQueryData(key, {}))
  const end = await startDeletion('Void')
  const endRead = holdNext()
  await reopen(app, account)
  const saved = () => cached.map((key) => app.queryClient.getQueryData(key) !== undefined)
  return { app, end, endRead, saved }
}

test.each<[string, Ending]>([
  ['succeeds', deleted],
  ['fails', failed],
])('a read finding the Sale gone is held until the deletion, which %s, answers', async (_case, ending) => {
  const { app, end, endRead, saved } = await reopenFromAccount()
  const goneScreenDrawn = watchForGoneScreen()

  await endRead(gone)
  await readFailed(app)

  expect(screen.getByRole('heading', { name: 'Sale #2' })).toBeInTheDocument()
  expect(arrows()).toEqual([`‹ ${SALE.customer.name}`])
  expect(saved()).toEqual([true, true])
  expect(goneScreenDrawn()).toBe(false)
  expect(screen.queryByText(GONE_WORDS)).not.toBeInTheDocument()
  expect(button('Void')).toHaveAttribute('aria-disabled', 'true')

  await end(ending)

  expect(await screen.findByRole('link', GONE_LINK)).toBeInTheDocument()
  expect(app.router.state.location.pathname).toBe(SALE_10)
  expect(arrows()).toEqual(['‹ Sales'])
  expect(saved()).toEqual([false, false])
  if (ending === deleted) expect(screen.getAllByText('Sale deleted')).toHaveLength(1)
})

test.each<[string, Ending, string]>([
  ['offline', offline, "You're offline"],
  ['with another error', failed, 'Something went wrong. Try again.'],
])('a read failing %s while the deletion is pending draws its error', async (_case, ending, words) => {
  const app = await openSale()
  await startDeletion('Void')
  const endRead = holdNext()
  await reopen(app)

  await endRead(ending)

  expect(await screen.findByText(words)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Void' })).not.toBeInTheDocument()
})

test('with none of the Sale cached, a gone read shows the gone screen while the deletion is pending', async () => {
  const app = await openSale()
  await startDeletion('Void')
  await act(() => app.router.navigate(SALES))
  app.queryClient.removeQueries({ queryKey: keys.sale('10') })
  const endRead = holdNext()
  await act(() => app.router.navigate(SALE_10))

  await endRead(gone)

  expect(await screen.findByRole('link', GONE_LINK)).toBeInTheDocument()
})

test('someone else had deleted it first: the reopened page reads it again once and says it is gone', async () => {
  const app = await openSale()
  const end = await startDeletion('Void')
  await reopen(app)
  expectFaded()
  vi.mocked(fetch).mockImplementation(async () => gone())
  const before = saleReads()

  await end(gone)

  expect(await screen.findByRole('link', GONE_LINK)).toBeInTheDocument()
  expect(app.router.state.location.pathname).toBe(SALE_10)
  expect(saleReads()).toBe(before + 1)
})

test('the page that started it, its own read gone while pending, never draws the gone screen', async () => {
  // Sales is held: a page that leaves at once would unmount before its gone screen could show.
  let arrive: () => void = () => undefined
  const arrival = new Promise<null>((resolve) => (arrive = () => resolve(null)))
  const app = await openSale(saleJustSaved(), { salesLoader: () => arrival })
  const end = await startDeletion('Void')
  const endRead = await readAgain(app)
  await endRead(gone)
  await readFailed(app)
  const goneScreenDrawn = watchForGoneScreen()

  await end(gone)
  await waitFor(() => expect(app.router.state.navigation.state).toBe('loading'))
  await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))

  expect(goneScreenDrawn()).toBe(false)
  // The deletion's ending has been rendered, on the page still there.
  expect(button('Void')).not.toHaveAttribute('aria-disabled')
  await act(async () => arrive())
  await expectSales(GONE_WORDS, app)
  expect(goneScreenDrawn()).toBe(false)
})

const NICO = { id: 5, name: 'Nico', phone: null, phone_display: null, vip: false }
/** The Sale, the sheet's search, and an empty list for whatever else the sheet reads. */
const answerByPath = async (input: RequestInfo | URL) => {
  const path = String(input)
  if (path === SALE_10) return json(200, NO_CUSTOMER)
  return json(200, path.startsWith(CUSTOMERS) ? [NICO] : [])
}

/** Chooses a Customer for the Sale and holds the assignment's answer. */
async function startAssignment() {
  await tap('Assign customer')
  const nico = await screen.findByText('Nico')
  const end = holdNext()
  await userEvent.click(nico)
  await waitFor(() => expect(screen.queryByText('Pick a customer')).not.toBeInTheDocument())
  return end
}

const alreadyAssigned: Ending = () => json(409, { code: 'sale.customer_already_assigned' })
const assigned: Ending = () => json(200, { ...SALE, customer: NICO })

test('an assignment answering gone while the deletion is pending does nothing on screen', async () => {
  vi.mocked(fetch).mockImplementation(answerByPath)
  const app = await openSale()
  const list = keys.sales('2026-12-01', '2026-12-31')
  app.queryClient.setQueryData(list, [])
  const endAssignment = await startAssignment()
  const end = await startDeletion('Undo')
  const before = saleReads()

  await endAssignment(gone)

  expect(screen.getByRole('heading', { name: 'Sale #2' })).toBeInTheDocument()
  expect(app.router.state.location.pathname).toBe(SALE_10)
  expect(screen.queryByText(GONE_WORDS)).not.toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(app.queryClient.getQueryState(list)?.isInvalidated).toBe(true)
  expect(saleReads()).toBe(before)

  await end(deleted)
  await expectSales('Sale deleted · its stock goes back', app)
})

test('a gone read held after an assignment keeps the bill busy until the deletion answers', async () => {
  vi.mocked(fetch).mockImplementation(answerByPath)
  const app = await openSale()
  const endAssignment = await startAssignment()
  const end = await startDeletion('Undo')
  const endRead = holdNext()
  await endAssignment(assigned)

  await endRead(gone)
  await readFailed(app)

  expect(screen.getByRole('heading', { name: 'Sale #2' })).toBeInTheDocument()
  expect(button('Copy')).toBeDisabled()
  expect(button('Copy')).toHaveAttribute('aria-busy', 'true')
  expect(button('Assign customer')).toBeDisabled()

  await end(failed)

  expect(await screen.findByRole('link', GONE_LINK)).toBeInTheDocument()
})

test.each<[string, Ending]>([
  ['a success', assigned],
  ['"already assigned"', alreadyAssigned],
  ['a gone answer', gone],
])('after the deletion succeeds, %s of the assignment reads and shows nothing', async (_case, ending) => {
  vi.mocked(fetch).mockImplementation(answerByPath)
  const app = await openSale()
  const endAssignment = await startAssignment()
  const end = await startDeletion('Undo')
  // Still being read at the success, so the page has not left yet.
  const endRead = await readAgain(app)
  await end(deleted)
  const before = saleReads()

  await endAssignment(ending)

  expect(saleReads()).toBe(before)
  expect(screen.queryByText('Customer assigned')).not.toBeInTheDocument()
  expect(screen.queryByText('sales list')).not.toBeInTheDocument()

  await endRead(gone)

  await expectSales('Sale deleted · its stock goes back', app)
  expect(screen.queryByText(GONE_WORDS)).not.toBeInTheDocument()
  expect(saleReads()).toBe(before)
})
