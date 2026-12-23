/**
 * The New sale register at the component seam (Testing Library, `fetch` faked). The wrapper is local to this
 * file: the real `useSaleDraft` and `useNewSalePricing` drive the register, the callbacks are mocks, and the
 * draft's lines are written out so a test can read what an Add did (the register draws no quantity).
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, useState } from 'react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import type { CompleteSale } from '../../sales/newSalePricing'
import type { CustomerView } from '../../sales/newSaleView'
import { raisedQuantityText } from '../../sales/saleLines'
import { useNewSalePricing } from '../../sales/useNewSalePricing'
import { useSaleDraft } from '../../sales/useSaleDraft'
import { stubViewport } from '../../test-viewport'
import { aProduct } from '../../test/products'
import NewSaleRegister, { type FocusRequest } from './NewSaleRegister'

const TODAY = '2026-10-02'
const OTHER_DAY = '2026-09-28'

const priced = (id: number, name: string, unit: string, list: number | null, from = '2026-09-01') => ({
  ...aProduct(),
  id,
  name,
  unit,
  current_price:
    list === null ? null : { id: 1, effective_from: from, list_price: list, bulk_price: null, bulk_minimum: null, vip_price: null },
})
const ROSA = 1
const SUGAR = 2
const NO_PRICE = 3
const PRODUCTS = [priced(ROSA, 'Rosa', 'gram', 1000), priced(SUGAR, 'Azúcar', 'kilogram', 800), priced(NO_PRICE, 'Sin precio', 'gram', null)]

interface Seed {
  productId: number
  quantity: string
}

let held: Set<string>
let gates: Map<string, () => void>
let productsOn: (date: string) => unknown

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

function answerOf(url: string): Response {
  if (url === '/pricing-settings') return json(200, { is_bulk_pricing: true, is_vip_customers: false })
  if (url === '/stock') return json(200, { total: 0, entries: [], products: [] })
  if (url.startsWith('/sales/suggestions')) {
    return json(200, { recent_customer_ids: [], most_sold_product_ids: [1, 2, 3], last_payment_method_id: null })
  }
  if (url.startsWith('/api/products')) return json(200, productsOn(new URL(url, 'http://x').searchParams.get('on') ?? ''))
  if (url.startsWith('/customers')) return json(200, [])
  return json(404, {})
}

beforeEach(() => {
  held = new Set()
  gates = new Map()
  productsOn = (date) => (date === OTHER_DAY ? PRODUCTS.map((product) => ({ ...product, current_price: product.current_price === null ? null : { ...product.current_price, list_price: 700 } })) : PRODUCTS)
  Element.prototype.scrollIntoView = vi.fn()
  stubViewport('computer')
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const url = String(input)
      const day = new URL(url, 'http://x').searchParams.get('on')
      if (url.startsWith('/api/products') && day !== null && held.has(day)) {
        return new Promise<Response>((resolve) => gates.set(day, () => resolve(answerOf(url))))
      }
      return Promise.resolve(answerOf(url))
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const onChosen = vi.fn()
const onCreate = vi.fn()
const onOpenLine = vi.fn<(productId: number) => void>()
const onCollect = vi.fn<(sale: CompleteSale) => void>()
const onClose = vi.fn()
const onCustomerFieldLeft = vi.fn()

interface Case {
  lines?: readonly Seed[]
  shipping?: string
  /** A Product the `reads` prop does not list, though the table and the pricing read it. */
  missingFromReads?: number
  inert?: boolean
  /** A focus request already present at mount. */
  focusAtMount?: FocusRequest
  /** Draws buttons that ask for focus and cover or uncover the register. */
  controls?: boolean
  /** The Customer the host hands the register; none unless a test says so. */
  view?: CustomerView
}

const NO_LINES: readonly Seed[] = []

function Wrapper({ lines = NO_LINES, shipping = '0', missingFromReads, inert = false, focusAtMount, controls = false, view = { kind: 'none' } }: Case) {
  const [request, setRequest] = useState<FocusRequest | null>(focusAtMount ?? null)
  const [covered, setCovered] = useState(inert)
  const ask = (target: FocusRequest['target']) => setRequest((current) => ({ target, n: (current?.n ?? 0) + 1 }))
  const draft = useSaleDraft({ today: TODAY })
  const { reads, customer, pricing, lineRead, nameOf } = useNewSalePricing({ state: draft.state, customer: view })
  const { addProduct, writeQuantity, setShipping } = draft
  // A line comes only from a listed Product (`nameOf` throws for any other), so the seed waits for the answer.
  const loaded = reads.products !== null
  useEffect(() => {
    if (!loaded) return
    for (const line of lines) {
      addProduct(line.productId)
      writeQuantity(line.productId, line.quantity, false)
    }
    setShipping(shipping)
  }, [addProduct, writeQuantity, setShipping, lines, shipping, loaded])
  const shown =
    missingFromReads === undefined || reads.products === null
      ? reads
      : { ...reads, products: reads.products.filter((product) => product.id !== missingFromReads) }
  return (
    <>
      <button type="button" onClick={() => draft.setDate(OTHER_DAY)}>
        change date
      </button>
      {controls && (
        <>
          <button type="button" onClick={() => ask('customer')}>
            ask customer focus
          </button>
          <button type="button" onClick={() => ask('search')}>
            ask search focus
          </button>
          <button type="button" onClick={() => setCovered(true)}>
            cover
          </button>
          <button type="button" onClick={() => setCovered(false)}>
            uncover
          </button>
        </>
      )}
      <output aria-label="lines">{JSON.stringify(draft.state.lines)}</output>
      <NewSaleRegister
        draft={draft}
        customer={customer}
        reads={shown}
        pricing={pricing}
        lineRead={lineRead}
        nameOf={nameOf}
        recentCustomerIds={[]}
        onChosen={onChosen}
        onCreate={onCreate}
        onOpenLine={onOpenLine}
        onCollect={onCollect}
        onClose={onClose}
        inert={covered}
        focusRequest={request}
        onCustomerFieldLeft={onCustomerFieldLeft}
      />
    </>
  )
}

function renderRegister(spec: Case = {}) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>
        <Wrapper {...spec} />
      </MoneyFormatProvider>
    </QueryClientProvider>,
  )
}

const search = () => screen.getByRole('combobox', { name: 'Search products' })
const collectButtons = () => screen.queryAllByRole('button', { name: 'Collect' })
const lineTexts = (): { productId: number; quantityText: string }[] =>
  JSON.parse(screen.getByLabelText('lines').textContent ?? '[]')
const region = () => screen.getByRole('region', { name: 'Sale in progress' })

/** Mounts with the seeded lines and waits until the table has its rows. */
async function ready(spec: Case = {}) {
  renderRegister(spec)
  await waitFor(() => expect(screen.getAllByRole('row').length).toBeGreaterThan(2))
  await waitFor(() => expect(lineTexts()).toHaveLength(spec.lines?.length ?? 0))
}

async function add(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.clear(search())
  await user.type(search(), `${name}{Enter}`)
}

test('the empty panel says where products go, and has no Collect', async () => {
  await ready()
  expect(within(region()).getByText('Products you add show up here.')).toBeTruthy()
  expect(within(region()).getByText('Add a product to collect')).toBeTruthy()
  expect(collectButtons()).toHaveLength(0)
})

test.each([
  ['gram', ROSA, 'Rosa', '5'],
  ['a 2-decimal Unit', SUGAR, 'Azúcar', '1,5'],
])('Add on a Product already in the sale raises it one step, in %s', async (_unit, productId, name, quantity) => {
  const user = userEvent.setup()
  await ready({ lines: [{ productId, quantity }] })
  await add(user, name)
  const expected = raisedQuantityText(quantity, productId === SUGAR ? 'kilogram' : 'gram')
  expect(expected).not.toBeNull()
  expect(expected).not.toBe(quantity)
  await waitFor(() => expect(lineTexts()).toEqual([expect.objectContaining({ productId, quantityText: expected })]))
})

test('two Adds in a row end two steps up, with one line', async () => {
  const user = userEvent.setup()
  await ready({ lines: [{ productId: ROSA, quantity: '5' }] })
  await add(user, 'Rosa')
  await add(user, 'Rosa')
  const twice = raisedQuantityText(raisedQuantityText('5', 'gram') ?? '', 'gram')
  await waitFor(() => expect(lineTexts()).toEqual([expect.objectContaining({ productId: ROSA, quantityText: twice })]))
})

test('a refused quantity is left as it is, on a single line', async () => {
  const user = userEvent.setup()
  await ready({ lines: [{ productId: ROSA, quantity: 'abc' }] })
  await add(user, 'Rosa')
  expect(lineTexts()).toEqual([expect.objectContaining({ productId: ROSA, quantityText: 'abc' })])
})

test('Add on a Product missing from the reads changes nothing and throws nothing', async () => {
  const user = userEvent.setup()
  await ready({ lines: [{ productId: ROSA, quantity: '5' }], missingFromReads: ROSA })
  // The table still lists Rosa, so the Add below is a real one that the missing Unit stops.
  expect(await screen.findByRole('button', { name: 'Add Rosa' })).toBeTruthy()
  await add(user, 'Rosa')
  expect(lineTexts()).toEqual([expect.objectContaining({ productId: ROSA, quantityText: '5' })])
})

test('the focus stays on the search input after Enter', async () => {
  const user = userEvent.setup()
  await ready()
  await add(user, 'Rosa')
  await waitFor(() => expect(lineTexts()).toHaveLength(1))
  expect(document.activeElement).toBe(search())
})

test('a click on a line calls onOpenLine with its Product id', async () => {
  const user = userEvent.setup()
  onOpenLine.mockClear()
  await ready({ lines: [{ productId: SUGAR, quantity: '2' }] })
  await user.click(await screen.findByRole('button', { name: 'Edit Azúcar' }))
  expect(onOpenLine).toHaveBeenCalledExactlyOnceWith(SUGAR)
})

test('in the total state, Collect calls onCollect', async () => {
  const user = userEvent.setup()
  onCollect.mockClear()
  await ready({ lines: [{ productId: ROSA, quantity: '2' }] })
  await user.click(await screen.findByRole('button', { name: 'Collect' }))
  expect(onCollect).toHaveBeenCalledTimes(1)
})

test('an unpriced line offers no Collect', async () => {
  onCollect.mockClear()
  await ready({ lines: [{ productId: NO_PRICE, quantity: '2' }] })
  await screen.findByRole('button', { name: 'Edit Sin precio' })
  expect(collectButtons()).toHaveLength(0)
  expect(onCollect).not.toHaveBeenCalled()
})

test('a refused shipping offers no Collect', async () => {
  onCollect.mockClear()
  await ready({ lines: [{ productId: ROSA, quantity: '2' }], shipping: '1,x' })
  await screen.findByRole('button', { name: 'Edit Rosa' })
  expect(collectButtons()).toHaveLength(0)
  expect(onCollect).not.toHaveBeenCalled()
})

test('the Sale in progress region has three children, is no dialog, and keeps the bar outside the scroll area', async () => {
  await ready({ lines: [{ productId: ROSA, quantity: '2' }] })
  const panel = region()
  expect(panel.children).toHaveLength(3)
  const [head, scroll, bar] = Array.from(panel.children)
  expect(within(head as HTMLElement).getByRole('heading', { name: 'Sale' })).toBeTruthy()
  expect(within(head as HTMLElement).getByRole('button', { name: 'Close' })).toBeTruthy()
  expect(within(scroll as HTMLElement).getByRole('button', { name: 'Date, shipping and note' })).toBeTruthy()
  const collect = await screen.findByRole('button', { name: 'Collect' })
  expect((bar as HTMLElement).contains(collect)).toBe(true)
  expect((scroll as HTMLElement).contains(collect)).toBe(false)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByRole('group', { name: 'Products' })).toBeTruthy()
})

test('the Close button calls onClose', async () => {
  const user = userEvent.setup()
  onClose.mockClear()
  await ready()
  await user.click(within(region()).getByRole('button', { name: 'Close' }))
  expect(onClose).toHaveBeenCalledTimes(1)
})

test('inert reaches the main frame', async () => {
  const { container } = renderRegister({ inert: true })
  expect(container.querySelector('main')?.hasAttribute('inert')).toBe(true)
  cleanup()
  const open = renderRegister({ inert: false })
  expect(open.container.querySelector('main')?.hasAttribute('inert')).toBe(false)
})

test('the closed row is titled Date, shipping and note and shows the shipping when set', async () => {
  await ready({ shipping: '300' })
  const row = within(region()).getByRole('button', { name: /Date, shipping and note/ })
  expect(row.getAttribute('aria-expanded')).toBe('false')
  await waitFor(() => expect(row.textContent).toMatch(/Shipping .*300/))
})

test('on a date change the bar shows no old total and no Collect until the new prices arrive', async () => {
  await ready({ lines: [{ productId: ROSA, quantity: '2' }] })
  await screen.findByRole('button', { name: 'Collect' })
  expect(region()).toHaveTextContent(/1 item · .*2[.,]?000/)
  held.add(OTHER_DAY)
  await act(async () => screen.getByRole('button', { name: 'change date' }).click())
  await waitFor(() => expect(region()).not.toHaveTextContent(/1 item ·/))
  expect(collectButtons()).toHaveLength(0)
  await waitFor(() => expect(gates.has(OTHER_DAY)).toBe(true))
  held.delete(OTHER_DAY)
  await act(async () => gates.get(OTHER_DAY)?.())
  await waitFor(() => expect(region()).toHaveTextContent(/1 item · .*1[.,]?400/))
  expect(collectButtons()).toHaveLength(1)
  expect(screen.queryByText(/Prices updated/)).toBeNull()
})

describe('the focus request', () => {
  const customer = () => screen.getByRole('combobox', { name: 'Customer' })
  const press = (name: string) => act(async () => screen.getByRole('button', { name }).click())

  test('a request is acted on once: the field takes focus, and a later render does not take it back', async () => {
    await ready({ controls: true })
    await press('ask customer focus')
    await waitFor(() => expect(customer()).toHaveFocus())
    search().focus()
    await act(async () => screen.getByRole('button', { name: 'change date' }).click())
    expect(search()).toHaveFocus()
  })

  test('the search target focuses the Products search', async () => {
    await ready({ controls: true })
    await press('ask search focus')
    await waitFor(() => expect(search()).toHaveFocus())
  })

  test('covering and uncovering does not refocus a request that was already handled', async () => {
    await ready({ controls: true })
    await press('ask customer focus')
    await waitFor(() => expect(customer()).toHaveFocus())
    search().focus()
    await press('cover')
    await press('uncover')
    expect(search()).toHaveFocus()
  })

  test('a request present at mount does not fire', async () => {
    await ready({ controls: true, focusAtMount: { target: 'customer', n: 1 } })
    expect(customer()).not.toHaveFocus()
  })

  test('a request made while inert fires once, after inert clears', async () => {
    await ready({ controls: true })
    await press('cover')
    await press('ask customer focus')
    expect(customer()).not.toHaveFocus()
    await press('uncover')
    await waitFor(() => expect(customer()).toHaveFocus())
    search().focus()
    await press('cover')
    await press('uncover')
    expect(search()).toHaveFocus()
  })
})

describe('the Customer field left without choosing', () => {
  const customer = () => screen.getByRole('combobox', { name: 'Customer' })
  const press = (name: string) => act(async () => screen.getByRole('button', { name }).click())
  const focusOn = (field: () => HTMLElement) => act(async () => field().focus())

  beforeEach(() => {
    onCustomerFieldLeft.mockClear()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('is reported when the focus moves to a control outside the field', async () => {
    await ready()
    await focusOn(customer)
    expect(onCustomerFieldLeft).not.toHaveBeenCalled()
    await focusOn(search)
    expect(onCustomerFieldLeft).toHaveBeenCalledTimes(1)
  })

  test('is reported when the focus leaves for nowhere and the page keeps it', async () => {
    await ready()
    await focusOn(customer)
    vi.spyOn(document, 'hasFocus').mockReturnValue(true)
    await act(async () => customer().blur())
    expect(onCustomerFieldLeft).toHaveBeenCalledTimes(1)
  })

  test('is not reported when the browser window itself loses the focus', async () => {
    await ready()
    await focusOn(customer)
    vi.spyOn(document, 'hasFocus').mockReturnValue(false)
    await act(async () => customer().blur())
    expect(onCustomerFieldLeft).not.toHaveBeenCalled()
  })

  test('is not reported while the register is inert', async () => {
    await ready({ controls: true })
    await focusOn(customer)
    // A click without a focus move: the field keeps the focus while something covers the register.
    await press('cover')
    await focusOn(search)
    expect(onCustomerFieldLeft).not.toHaveBeenCalled()
  })

  // A browser blurs the field to nowhere on a mousedown on its label. userEvent does not, so the
  // prevented default is what this asks for.
  test('keeps the focus in the field on a mousedown on its label, and leaves the input its own', async () => {
    await ready()
    await focusOn(customer)
    expect(fireEvent.mouseDown(screen.getByText('Customer'))).toBe(false)
    expect(fireEvent.mouseDown(customer())).toBe(true)
  })

  test('is not reported right after a choice, and is again once the seller comes back to the field', async () => {
    const user = userEvent.setup()
    await ready()
    await user.click(customer())
    await user.click(await screen.findByRole('option', { name: 'No customer' }))
    await focusOn(search)
    expect(onCustomerFieldLeft).not.toHaveBeenCalled()
    await focusOn(customer)
    await focusOn(search)
    expect(onCustomerFieldLeft).toHaveBeenCalledTimes(1)
  })

  test('is not reported while the focus stays inside the field, on Try again', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input)
        return Promise.resolve(url.startsWith('/customers') ? json(500, {}) : answerOf(url))
      }),
    )
    await ready()
    await focusOn(customer)
    const retry = await screen.findByRole('button', { name: 'Try again' })
    await act(async () => retry.focus())
    expect(onCustomerFieldLeft).not.toHaveBeenCalled()
  })
})

describe('the Customer line', () => {
  const KNOWN: CustomerView = { kind: 'known', name: 'Ana', typeId: null, typeName: null }
  const customerBox = () => screen.getByRole('combobox', { name: 'Customer' })
  // The search box's own exit option reads "No customer" too: only a text outside its list is the line.
  const noCustomerLine = () => screen.queryAllByText('No customer').find((el) => el.closest('[role="listbox"]') === null) ?? null

  test('with nobody chosen there is no line and no No customer text, only the empty search box', async () => {
    await ready()
    expect(noCustomerLine()).toBeNull()
    expect(screen.queryByText('List prices')).toBeNull()
    expect(customerBox()).toHaveValue('')
  })

  test('a chosen Customer shows its name and prices line above the search box', async () => {
    await ready({ view: KNOWN })
    const name = await within(region()).findByText('Ana')
    expect(within(region()).getByText('List prices')).toBeTruthy()
    expect(name.compareDocumentPosition(customerBox()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(region()).queryByRole('button', { name: 'Change' })).toBeNull()
  })

  test('a pending name shows no name and no No customer text', async () => {
    await ready({ view: { kind: 'namePending' } })
    expect(noCustomerLine()).toBeNull()
    expect(screen.queryByText('Ana')).toBeNull()
  })

  test.each([
    ['network', "You're offline"],
    ['server', 'Something went wrong. Try again.'],
  ] as const)('a %s failure shows its notice under the line, with no button', async (cause, words) => {
    await ready({ view: { kind: 'nameFailed', cause } })
    const notice = await within(region()).findByText(words)
    expect(notice).toBeTruthy()
    expect(within(region()).queryByRole('button', { name: /retry|try again/i })).toBeNull()
  })

  test('a focus request aimed at the Customer still lands on the typeahead input after the line appears', async () => {
    await ready({ controls: true, view: KNOWN })
    await act(async () => screen.getByRole('button', { name: 'ask customer focus' }).click())
    await waitFor(() => expect(customerBox()).toHaveFocus())
  })
})
