/** The Sale page's shared deletion (`sale-detail.md`, "El borrado compartido"), at the screen seam:
 * Testing Library, `fetch` faked, the responses whose order matters held until the test ends them. */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import SALE from '../../api/fixtures/sale-detail.json'
import { readFeedback, saleJustSaved } from '../../components/feedback'
import Notice from '../../components/Notice'
import { SheetRouterProvider } from '../../components/useSheetStack'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { keys } from '../../api/keys'
import { CUSTOMER, pathTo, SALE as SALE_ROUTE, SALES } from '../../routes'
import { FROM_ACCOUNT } from '../../sales/accountEntry'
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

async function openSale(state: unknown = saleJustSaved()) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(
    [
      { path: SALES, element: <VentasProbe /> },
      { path: SALE_ROUTE, element: <VentaDetalle /> },
    ],
    { initialEntries: [{ pathname: SALE_10, state }] },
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
  const app = await openSale({ ...FROM_ACCOUNT, from: pathTo(CUSTOMER, { id: 7 }) })
  const cached = [keys.customer('7'), keys.customerAccount('7')]
  cached.forEach((key) => app.queryClient.setQueryData(key, {}))
  const end = await startDeletion('Void')

  await end(gone)

  await expectSales(GONE_WORDS, app)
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
  ['finds it gone', gone],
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
