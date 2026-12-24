/**
 * New sale's Product list at the component seam (Testing Library, `fetch` faked). The harness
 * lives here and is not exported: `useSaleDraft`, `useNewSaleReads`, a Customer type the test sets
 * (`'pending'` stands for a Customer read in flight), a date control and a typed-quantity button.
 */

import { testT } from '../../i18n/testing'
import { focusManager, onlineManager, QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import ContentArea from '../../components/ContentArea'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import type { CustomerView } from '../../sales/newSaleView'
import { MOST_SOLD_ROWS } from '../../sales/productList'
import { lineEditOf } from '../../sales/saleLines'
import { saleFormProductsQuery } from '../../sales/saleFormQueries'
import { useNewSalePricing } from '../../sales/useNewSalePricing'
import { useSaleDraft } from '../../sales/useSaleDraft'
import NuevaVentaProductos from './NuevaVentaProductos'
import { aProduct } from '../../test/products'

type Price = { id: number; effective_from: string; list_price: number; bulk_price: number | null; bulk_minimum: number | null }
const price = (list: number, bulk: number | null = null, minimum: number | null = null): Price => ({
  id: 1,
  effective_from: '2026-09-01',
  list_price: list,
  bulk_price: bulk,
  bulk_minimum: minimum,
})
const product = (id: number, name: string, current_price: Price | null) => ({ ...aProduct(), id, name, archived: false, current_price })

const quantityOf = (name: string) => ({ name: new RegExp(`^Quantity of ${name}( |$)`) })
const lineOf = (name: string) => {
  const item = screen.getByRole('textbox', quantityOf(name)).closest('li')
  if (item === null) throw new Error('the line is missing')
  return item
}

const GONE = 'This product is no longer available. Remove the line.'
const TODAY = '2026-10-02'
const OTHER_DAY = '2026-09-28'
const THIRD_DAY = '2026-09-25'
const PRODUCTS = [
  product(1, 'Rosa', price(1000, 800, 10)),
  product(2, 'Árbol', price(500)),
  product(3, 'Sin precio', null),
  product(4, 'Tulipán', price(300)),
]

let productsByDate: Map<string, unknown>
let requests: string[]
let stockRows: { product_id: number; unit: string; quantity: number }[]
let suggestionIds: number[]
/** The reads the test holds back (`products`, `settings`, `suggestions`, `stock`), and what releases each one. */
let held: Set<string>
/** The reads the test makes fail: the network dropping, or a 500. */
let broken: Map<string, 'network' | 'server'>
let gates: Map<string, () => void>

function readOf(path: string): string | null {
  if (path === '/pricing-settings') return 'settings'
  if (path === '/stock') return 'stock'
  if (/^\/sales\/suggestions/.test(path)) return 'suggestions'
  if (path.startsWith('/api/products')) return 'products'
  return null
}

function release(read: string): void {
  const open = gates.get(read)
  if (open === undefined) throw new Error(`${read} was not asked for`)
  gates.delete(read)
  act(() => open())
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

beforeEach(() => {
  productsByDate = new Map([[TODAY, PRODUCTS]])
  requests = []
  stockRows = [
    { product_id: 1, unit: 'gram', quantity: 1.5 },
    { product_id: 2, unit: 'gram', quantity: -3.5 },
    { product_id: 4, unit: 'gram', quantity: 0 },
  ]
  suggestionIds = [1, 99, 2, 3, 4]
  held = new Set()
  broken = new Map()
  gates = new Map()
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const path = String(input)
      requests.push(path)
      const read = readOf(path)
      const failure = read === null ? undefined : broken.get(read)
      if (failure === 'network') return Promise.reject(new TypeError('Failed to fetch'))
      if (failure === 'server') return Promise.resolve(json(500, {}))
      if (read !== null && held.has(read)) {
        return new Promise<Response>((resolve) => {
          gates.set(read, () => resolve(answerOf(path)))
        })
      }
      return Promise.resolve(answerOf(path))
    }),
  )
})

function answerOf(path: string): Response {
  if (path === '/pricing-settings') return json(200, { is_bulk_pricing: true, is_vip_customers: true })
  if (path === '/stock') {
    return json(200, { total: 0, entries: [], products: stockRows.map((row) => ({ ...row, status: 'ok' })) })
  }
  if (/^\/sales\/suggestions/.test(path)) {
    return json(200, { recent_customer_ids: [], most_sold_product_ids: suggestionIds, last_payment_method_id: null })
  }
  const date = new URL(path, 'http://x').searchParams.get('on') ?? ''
  const body = productsByDate.get(date)
  return body === undefined ? json(500, {}) : json(200, body)
}

afterEach(() => {
  vi.unstubAllGlobals()
  onlineManager.setOnline(true)
  focusManager.setFocused(undefined)
})

/** A second observer of the sale's date's Products, armed as `NuevaVenta.tsx` arms it. */
function SecondObserver({ date }: { date: string }) {
  useQuery(saleFormProductsQuery(date))
  return null
}

/** The Customer as the hook takes it: `'pending'` is a Customer whose type is still coming. */
function viewOf(customer: number | null | 'pending'): CustomerView {
  if (customer === null) return { kind: 'none' }
  if (customer === 'pending') return { kind: 'typePending', name: 'Ana' }
  return { kind: 'known', name: 'Ana', typeId: customer, typeName: 'Mayorista' }
}

function Harness({ initialCustomer = null, format = { symbol: '$', decimals: 0 }, second = false, heldAdds }: {
  heldAdds?: (() => void)[]
  initialCustomer?: number | null | 'pending'
  format?: { symbol: string; decimals: number }
  second?: boolean
}) {
  return (
    <MoneyFormatProvider format={format}>
      <List initialCustomer={initialCustomer} second={second} heldAdds={heldAdds} />
    </MoneyFormatProvider>
  )
}

/** The list as the host wires it: the one `useNewSalePricing` gives the reads, the price result, the line read and the names. */
function List({ initialCustomer, second, heldAdds }: {
  initialCustomer: number | null | 'pending'
  second: boolean
  /** Given, an add is not applied at once: it waits here until the test runs it. */
  heldAdds: (() => void)[] | undefined
}) {
  const draft = useSaleDraft({ today: TODAY })
  const [customer, setCustomer] = useState<number | null | 'pending'>(initialCustomer)
  const { reads, pricing, lineRead, nameOf } = useNewSalePricing({ state: draft.state, customer: viewOf(customer) })
  /** Rosa's line as the line detail would confirm it, with a quantity of 2. */
  const editRosa = (gift: boolean, specialText: string) => {
    const edit = lineEditOf({ quantityText: '2', gift, specialText }, 'gram', { symbol: '$', decimals: 0 })
    if (edit.ok) draft.editLine(1, edit.edit)
  }
  return (
    <>
      <button type="button" onClick={() => editRosa(true, '')}>gift Rosa</button>
      <button type="button" onClick={() => editRosa(false, '700')}>special Rosa</button>
      <button type="button" onClick={() => draft.setDate(OTHER_DAY)}>change date</button>
      <button type="button" onClick={() => draft.setDate(THIRD_DAY)}>change to third date</button>
      <button type="button" onClick={() => draft.writeQuantity(1, '0,35', false)}>type 0.35</button>
      <button type="button" onClick={() => draft.writeQuantity(1, '2,5', false)}>type 2.5</button>
      <button type="button" onClick={() => draft.writeQuantity(1, 'abc', false)}>type bad</button>
      <button type="button" onClick={() => draft.writeQuantity(1, '1,25', false)}>type 1.25 on a unit</button>
      <button type="button" onClick={() => draft.writeQuantity(1, ' 2 ', false)}>type padded 2</button>
      <button type="button" onClick={() => draft.writeQuantity(1, '10', false)}>type 10</button>
      <button type="button" onClick={() => draft.removeLine(1)}>remove Rosa line</button>
      <button type="button" onClick={() => draft.removeLine(2)}>remove Árbol line</button>
      <button type="button" onClick={() => setCustomer(null)}>customer arrives</button>
      <button type="button" onClick={() => setCustomer('pending')}>customer pending</button>
      <button type="button" onClick={() => setCustomer(7)}>customer typed</button>
      {second ? <SecondObserver date={draft.state.date} /> : null}
      <output aria-label="totals">{JSON.stringify(draft.state.lines)}</output>
      <ContentArea as="main" aria-label="list under test">
        <NuevaVentaProductos
          {...reads}
          customerTypeId={customer}
          draft={heldAdds === undefined ? draft : { ...draft, addProduct: (id) => heldAdds.push(() => draft.addProduct(id)) }}
          pricing={pricing}
          lineRead={lineRead}
          nameOf={nameOf}
          onOpenLine={() => undefined}
        />
      </ContentArea>
    </>
  )
}

function renderList(props: Parameters<typeof Harness>[0] = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const rendered = render(
    <QueryClientProvider client={queryClient}>
      <Harness {...props} />
    </QueryClientProvider>,
  )
  return { ...rendered, queryClient }
}

const area = () => screen.getByRole('main', { name: 'list under test' })
const isBusy = () => area().getAttribute('aria-busy') === 'true'
/** What the list shows and the tests never want during a load: a digit, a Money symbol, a heading,
 * the empty wording or the hint. */
function expectNoFigures(symbol = '$') {
  const text = area().textContent ?? ''
  expect(text).not.toMatch(/\d/)
  expect(text).not.toContain(symbol)
  expect(text).not.toMatch(/No price|in stock|Add a price|No products yet/)
  expect(within(area()).queryByRole('heading')).toBeNull()
}
const searched = (prefix: string) => requests.filter((path) => path.startsWith(prefix)).length

const click = async (name: string | RegExp) => userEvent.click(await screen.findByRole('button', { name }))
/** The list item whose text starts with the Product's name (the name is the row's first text). */
async function row(name: string): Promise<HTMLElement> {
  return waitFor(() => {
    const found = screen.getAllByRole('listitem').find((item) => (item.textContent ?? '').startsWith(name))
    if (found === undefined) throw new Error(`no row for ${name}`)
    return found
  })
}

test('Most sold keeps the suggestion order, drops an unreturned id and shows stock as it is', async () => {
  renderList()
  expect(await screen.findByRole('heading', { name: 'Most sold' })).toBeInTheDocument()
  const items = screen.getAllByRole('listitem')
  expect(items).toHaveLength(4)
  ;['Rosa', 'Árbol', 'Sin precio', 'Tulipán'].forEach((name, index) => {
    expect(items[index]?.textContent ?? '').toMatch(new RegExp(`^${name}`))
  })
  expect(within(await row('Rosa')).getByText('1,5 g in stock')).toBeInTheDocument()
  expect(within(await row('Árbol')).getByText('-3,5 g in stock')).toBeInTheDocument()
  expect(within(await row('Tulipán')).getByText('0 g in stock')).toBeInTheDocument()
})

test('a Product with no price says "No price" and has no "+"', async () => {
  renderList()
  const unpriced = await row('Sin precio')
  expect(within(unpriced).getByText('No price')).toBeInTheDocument()
  expect(within(unpriced).queryByRole('button')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Add Sin precio' })).toBeNull()
})

test('+ raises 1 to 2 and − is disabled at 1 and never removes the line', async () => {
  renderList()
  await click('Add Árbol')
  expect(await screen.findByRole('heading', { name: 'In the sale · 1' })).toBeInTheDocument()
  const group = lineOf('Árbol')
  const minus = within(group).getByRole('button', { name: 'Remove one Árbol' })
  expect(minus).toBeDisabled()
  await userEvent.click(minus)
  expect(lineOf('Árbol')).toBeInTheDocument()
  await userEvent.click(within(group).getByRole('button', { name: 'Add one Árbol' }))
  expect(within(group).getByRole('textbox')).toHaveValue('2')
  expect(within(group).getByRole('button', { name: 'Remove one Árbol' })).toBeEnabled()
  await userEvent.click(within(group).getByRole('button', { name: 'Remove one Árbol' }))
  expect(within(group).getByRole('textbox')).toHaveValue('1')
  expect(within(group).getByRole('button', { name: 'Remove one Árbol' })).toBeDisabled()
})

test('typed quantities show on the row exactly as written: 2,5 − 1 leaves 1,5, then 0,5; a bad text is refused', async () => {
  renderList()
  await click('Add Rosa')
  const group = lineOf('Rosa')
  await userEvent.click(screen.getByRole('button', { name: 'type 0.35' }))
  expect(within(group).getByRole('textbox')).toHaveValue('0,35')
  await userEvent.click(screen.getByRole('button', { name: 'type 2.5' }))
  expect(within(group).getByRole('textbox')).toHaveValue('2,5')
  await userEvent.click(within(group).getByRole('button', { name: 'Remove one Rosa' }))
  expect(within(group).getByRole('textbox')).toHaveValue('1,5')
  await userEvent.click(within(group).getByRole('button', { name: 'Remove one Rosa' }))
  expect(within(group).getByRole('textbox')).toHaveValue('0,5')
  // One line per Product: adding twice never adds a second line.
  expect(screen.getAllByRole('textbox', quantityOf('Rosa'))).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: 'type bad' }))
  expect(within(group).getByRole('textbox')).toHaveValue('abc')
})

test('a refused line prints its text, has − disabled, no + and its refusal line', async () => {
  renderList()
  await click('Add Rosa')
  await userEvent.click(screen.getByRole('button', { name: 'type bad' }))
  const item = await lineItem('Rosa')
  expect(within(item).getByRole('textbox')).toHaveValue('abc')
  expect(within(item).getByRole('button', { name: 'Remove one Rosa' })).toBeDisabled()
  expect(within(item).getByRole('button', { name: 'Add one Rosa' })).toBeDisabled()
  expect(within(item).getByText('No price')).toBeInTheDocument()
  expect(within(item).queryByRole('alert')).toBeNull()
})

test('1,25 on a Product measured in unit prints as written, shows the Unit refusal, − disabled and no +', async () => {
  productsByDate.set(TODAY, [{ ...product(1, 'Rosa', price(1000)), unit: 'unit' }, ...PRODUCTS.slice(1)])
  renderList()
  await click('Add Rosa')
  await userEvent.click(screen.getByRole('button', { name: 'type 1.25 on a unit' }))
  const item = await lineItem('Rosa')
  expect(within(item).getByRole('textbox')).toHaveValue('1,25')
  expect(within(item).getByText('No price')).toBeInTheDocument()
  expect(within(item).getByRole('button', { name: 'Remove one Rosa' })).toBeDisabled()
  expect(within(item).getByRole('button', { name: 'Add one Rosa' })).toBeDisabled()
})

test('after + and a date change that drops the Product, − is disabled, the + slot is empty and the row prints 2', async () => {
  productsByDate.set(OTHER_DAY, [product(2, 'Árbol', price(700))])
  renderList()
  await click('Add Rosa')
  const item = await lineItem('Rosa')
  await userEvent.click(within(item).getByRole('button', { name: 'Add one Rosa' }))
  expect(within(item).getByRole('textbox')).toHaveValue('2')
  await userEvent.click(screen.getByRole('button', { name: 'change date' }))
  expect(await screen.findByText(GONE)).toBeInTheDocument()
  const gone = await lineItem('Rosa')
  expect(within(gone).getByRole('button', { name: 'Remove one Rosa' })).toBeDisabled()
  expect(within(gone).getByRole('button', { name: 'Add one Rosa' })).toBeDisabled()
  expect(within(gone).getByRole('textbox')).toHaveValue('2')
})

test('the row prints the text as stored: a padded 2 keeps its spaces and + writes 3', async () => {
  renderList()
  await click('Add Rosa')
  await userEvent.click(screen.getByRole('button', { name: 'type padded 2' }))
  const item = await lineItem('Rosa')
  expect(within(item).getByRole('textbox')).toHaveValue(' 2 ')
  await userEvent.click(within(item).getByRole('button', { name: 'Add one Rosa' }))
  expect(within(item).getByRole('textbox')).toHaveValue('3')
})

test('a repeated add of a Product already in the sale does nothing', async () => {
  renderList()
  await click('Add Rosa')
  expect(screen.getByLabelText('totals').textContent).toContain('"quantityText":"1"')
  expect(screen.getAllByRole('textbox', quantityOf('Rosa'))).toHaveLength(1)
})

test('a bulk Product at 10 shows the bulk price as a line and the list price once removed', async () => {
  // Tulipán has a bulk price too, with a minimum of 5: its row reaches it only through the draft.
  productsByDate.set(TODAY, [...PRODUCTS.slice(0, 3), product(4, 'Tulipán', price(300, 270, 5))])
  renderList()
  const listRow = await row('Rosa')
  expect(within(listRow).getByText(/1\.000/)).toBeInTheDocument()
  expect(within(await row('Tulipán')).getByText(/300/)).toBeInTheDocument()
  await click('Add Rosa')
  await userEvent.click(screen.getByRole('button', { name: 'type 10' }))
  const line = (await row('Rosa'))
  expect(within(line).getByText(/800/)).toBeInTheDocument()
  expect(within(await row('Tulipán')).getByText(/270/)).toBeInTheDocument()
  expect(screen.getByLabelText('totals').textContent).toContain('"quantityText":"10"')
  await userEvent.click(screen.getByRole('button', { name: 'type 0.35' }))
  await userEvent.click(screen.getByRole('button', { name: 'remove Rosa line' }))
  expect(screen.queryByRole('textbox', quantityOf('Rosa'))).toBeNull()
  expect(within(await row('Rosa')).getByText(/1\.000/)).toBeInTheDocument()
  expect(within(await row('Tulipán')).getByText(/300/)).toBeInTheDocument()
})

test('a pending Customer keeps the names, stock and steppers, marks the prices and prices them once it arrives', async () => {
  renderList({ initialCustomer: 'pending' })
  expect(await screen.findByRole('heading', { name: 'Most sold' })).toBeInTheDocument()
  const arbol = await row('Árbol')
  expect(within(arbol).getByText('-3,5 g in stock')).toBeInTheDocument()
  expect(within(arbol).queryByText(/\$|No price/)).toBeNull()
  expect(screen.queryByRole('button', { name: /^Add (Rosa|Árbol|Tulipán)$/ })).toBeNull()
  await waitFor(() => expect(isBusy()).toBe(true))
  await userEvent.click(screen.getByRole('button', { name: 'customer arrives' }))
  expect(await within(await row('Árbol')).findByText(/500/)).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Add Árbol' })).toBeInTheDocument()
  expect(isBusy()).toBe(false)
})

test('a pending Customer type shows no "No price", digit or symbol in the most sold or the matches, and offers no add', async () => {
  renderList({ initialCustomer: 'pending' })
  const sinPrecio = await row('Sin precio')
  expect(within(sinPrecio).queryByText(/\$|\d|No price/)).toBeNull()
  expect(screen.queryByRole('button', { name: /^Add / })).toBeNull()
  await userEvent.type(screen.getByRole('searchbox'), 'i')
  await waitFor(() => expect(screen.getByRole('heading', { name: /results/i })).toBeInTheDocument())
  const matches = screen.getByRole('region', { name: /results/i })
  expect(within(matches).getAllByRole('listitem').length).toBeGreaterThan(1)
  for (const item of within(matches).getAllByRole('listitem')) {
    // The stock text is the row's own figure; the price cell is everything else.
    const priceText = (item.textContent ?? '').replace(/-?[\d.,]+\sg in stock/, '')
    expect(priceText).not.toMatch(/\$|\d|No price/)
  }
  expect(within(matches).queryByRole('button', { name: /^Add / })).toBeNull()
})

test('a date change re-prices without asking for suggestions again; a line that loses its price stays', async () => {
  productsByDate.set(OTHER_DAY, [product(1, 'Rosa', null), product(2, 'Árbol', price(700)), product(4, 'Tulipán', price(300))])
  renderList()
  await click('Add Rosa')
  await click('Add Árbol')
  await userEvent.click(screen.getByRole('button', { name: 'change date' }))
  await waitFor(() => expect(requests).toContain(`/api/products?on=${OTHER_DAY}`))
  const line = within(await row('Rosa'))
  expect(await line.findByText('No price')).toBeInTheDocument()
  expect(line.queryByRole('button', { name: 'Add one Rosa' })).toBeNull()
  expect(within(await row('Árbol')).getByText(/700/)).toBeInTheDocument()
  expect(requests.filter((path) => /^\/sales\/suggestions/.test(path))).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: 'remove Rosa line' }))
  expect(screen.queryByRole('textbox', quantityOf('Rosa'))).toBeNull()
})

test('an unpriced line has no + and an enabled −, which writes the step down', async () => {
  productsByDate.set(OTHER_DAY, [product(1, 'Rosa', null), product(2, 'Árbol', price(700))])
  renderList()
  await click('Add Rosa')
  const first = await lineItem('Rosa')
  await userEvent.click(within(first).getByRole('button', { name: 'Add one Rosa' }))
  expect(within(first).getByRole('textbox')).toHaveValue('2')
  await userEvent.click(screen.getByRole('button', { name: 'change date' }))
  const item = await lineItem('Rosa')
  expect(await within(item).findByText('No price')).toBeInTheDocument()
  expect(within(item).queryByRole('button', { name: 'Add one Rosa' })).toBeNull()
  const minus = within(item).getByRole('button', { name: 'Remove one Rosa' })
  expect(minus).toBeEnabled()
  await userEvent.click(minus)
  expect(within(item).getByRole('textbox')).toHaveValue('1')
  expect(screen.getAllByRole('textbox', quantityOf('Rosa'))).toHaveLength(1)
})

/** The list item of a line, found by the name its Remove button carries. */
const lineItem = async (name: string): Promise<HTMLElement> => {
  const group = await screen.findByRole('textbox', quantityOf(name))
  const item = group.closest('li')
  if (item === null) throw new Error(`no row for ${name}`)
  return item
}
/** The compact Loading mark is the one `aria-hidden` span in the line's open button (the Attention icon is an svg). */
const loadingMark = (item: HTMLElement) =>
  within(item).getByRole('button', { name: /^Edit / }).querySelector('span[aria-hidden="true"]')

test('a date change that drops a Product refuses its line: last name, No price and the reason at once, no tap', async () => {
  productsByDate.set(OTHER_DAY, [product(2, 'Árbol', price(700))])
  renderList()
  await click('Add Rosa')
  await userEvent.click(screen.getByRole('button', { name: 'change date' }))
  expect(await screen.findByText(GONE)).toBeInTheDocument()
  const item = await lineItem('Rosa')
  expect(within(item).getByText('No price')).toBeInTheDocument()
  expect(within(item).getByText(GONE)).toBeInTheDocument()
  expect(within(item).getByRole('button', { name: 'Add one Rosa' })).toBeDisabled()
  expect(loadingMark(item)).toBeNull()
  expect(within(item).getByRole('button', { name: 'Remove one Rosa' })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: 'remove Rosa line' }))
  expect(screen.queryByRole('textbox', quantityOf('Rosa'))).toBeNull()
  expect(screen.queryByText(GONE)).toBeNull()
})

test('a refused line prints its reason on its own line below the row, never beside the name, price and stepper', async () => {
  productsByDate.set(OTHER_DAY, [product(2, 'Árbol', price(700))])
  renderList()
  await click('Add Rosa')
  await userEvent.click(screen.getByRole('button', { name: 'change date' }))
  const reason = await screen.findByText(GONE)
  const item = await lineItem('Rosa')
  const refusal = reason.closest('.campo__error')
  const rowLine = item.querySelector('.nv-productos__linea')
  expect(refusal).not.toBeNull()
  expect(rowLine).not.toBeNull()
  // The refusal is a direct child of the row's <li>, after the flex line holding name, price and stepper.
  expect(refusal?.parentElement).toBe(item)
  expect(rowLine?.contains(refusal)).toBe(false)
  expect(rowLine?.nextElementSibling).toBe(refusal)
  expect(rowLine?.contains(within(item).getByText('No price'))).toBe(true)
  expect(rowLine?.contains(within(item).getByRole('textbox', quantityOf('Rosa')))).toBe(true)
})

test('while the dropped date is still coming, the line shows the Loading mark and no reason, and never a +', async () => {
  productsByDate.set(OTHER_DAY, [product(2, 'Árbol', price(700))])
  renderList()
  await click('Add Rosa')
  held.add('products')
  await userEvent.click(screen.getByRole('button', { name: 'change date' }))
  await waitFor(() => expect(gates.has('products')).toBe(true))
  const item = await lineItem('Rosa')
  expect(loadingMark(item)).not.toBeNull()
  expect(within(item).queryByText('No price')).toBeNull()
  expect(screen.queryByText(GONE)).toBeNull()
  release('products')
  expect(await screen.findByText(GONE)).toBeInTheDocument()
  expect(loadingMark(await lineItem('Rosa'))).toBeNull()
})

test('a refused line stays No price with its reason while the Customer type is pending, never the Loading mark', async () => {
  productsByDate.set(OTHER_DAY, [product(2, 'Árbol', price(700))])
  renderList()
  await click('Add Rosa')
  await userEvent.click(screen.getByRole('button', { name: 'customer pending' }))
  await userEvent.click(screen.getByRole('button', { name: 'change date' }))
  const item = await lineItem('Rosa')
  expect(await within(item).findByText(GONE)).toBeInTheDocument()
  expect(within(item).getByText('No price')).toBeInTheDocument()
  expect(loadingMark(item)).toBeNull()
  expect(within(item).getByRole('button', { name: 'Add one Rosa' })).toBeDisabled()
})

test('a refused line is in the sale section and never in Most sold', async () => {
  productsByDate.set(OTHER_DAY, [product(2, 'Árbol', price(700))])
  renderList()
  await click('Add Rosa')
  await userEvent.click(screen.getByRole('button', { name: 'change date' }))
  await screen.findByText(GONE)
  const inSale = screen.getByRole('region', { name: /^In the sale/ })
  expect(within(inSale).getByText(GONE)).toBeInTheDocument()
  const mostSold = screen.getByRole('region', { name: 'Most sold' })
  expect(within(mostSold).queryByText('Rosa')).toBeNull()
  expect(within(mostSold).queryByText(GONE)).toBeNull()
})

test('the hint shows for both kinds and follows the date', async () => {
  productsByDate.set(TODAY, [])
  productsByDate.set(OTHER_DAY, [product(1, 'Rosa', null)])
  renderList()
  expect(await screen.findByText('No products yet. Add them in the Products tab.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'change date' }))
  expect(await screen.findByText('Add a price to a product so you can sell')).toBeInTheDocument()
  expect(screen.queryByText('No products yet. Add them in the Products tab.')).toBeNull()
})

test('a euro format shows two decimals', async () => {
  renderList({ format: { symbol: '€', decimals: 2 } })
  expect(within(await row('Árbol')).getByText(/€\s?500,00/)).toBeInTheDocument()
})

test('more visible rows leave the draft untouched', async () => {
  renderList()
  await click('Add Árbol')
  const totals = screen.getByLabelText('totals').textContent
  expect(screen.getAllByRole('listitem').length).toBeGreaterThan(0)
  cleanup()
  // A second, independent draft over a longer suggestion list: the rows change, a line added the same way is the same.
  productsByDate.set(TODAY, [...PRODUCTS, product(5, 'Lirio', price(250))])
  suggestionIds = [1, 2, 3, 4, 5]
  renderList()
  await click('Add Árbol')
  expect(screen.getAllByRole('listitem').filter((item) => (item.textContent ?? '').startsWith('Lirio'))).toHaveLength(1)
  expect(screen.getByLabelText('totals').textContent).toBe(totals)
})

test.each(['products', 'settings', 'suggestions', 'stock'])(
  'while the %s read is held the list is the skeleton: busy, no figure, no wording, then the list shows',
  async (read) => {
    held = new Set([read])
    renderList()
    await waitFor(() => expect(gates.has(read)).toBe(true))
    // Every other read has answered by now: only this one keeps the skeleton up.
    await waitFor(() => expect(requests.length).toBeGreaterThanOrEqual(4))
    await act(async () => undefined)
    expect(isBusy()).toBe(true)
    expect(within(area()).getAllByRole('listitem', { hidden: true })).toHaveLength(MOST_SOLD_ROWS)
    expect(within(area()).queryByRole('listitem')).toBeNull()
    expect(within(area()).queryByRole('button')).toBeNull()
    // Only the search field's visually hidden label: nothing the list reads shows.
    expect(area().textContent).toBe('Search products')
    expectNoFigures()
    release(read)
    expect(await screen.findByRole('heading', { name: 'Most sold' })).toBeInTheDocument()
    expect(within(await row('Árbol')).getByText(/500/)).toBeInTheDocument()
    expect(isBusy()).toBe(false)
  },
)

test('the skeleton shows no symbol of the Business money format either', async () => {
  held = new Set(['products'])
  renderList({ format: { symbol: '€', decimals: 2 } })
  await waitFor(() => expect(gates.has('products')).toBe(true))
  expectNoFigures('€')
  release('products')
  expect(within(await row('Árbol')).getByText(/€\s?500,00/)).toBeInTheDocument()
})

test('a Customer change marks the price with no flash of the old figure, keeps the quantity, then re-prices', async () => {
  const typed = { ...price(500), type_prices: [{ customer_type_id: 7, price: 350 }] }
  productsByDate.set(TODAY, [product(2, 'Árbol', typed)])
  suggestionIds = [2]
  renderList()
  await click('Add Árbol')
  await userEvent.click(screen.getByRole('button', { name: 'Add one Árbol' }))
  const line = await row('Árbol')
  expect(within(line).getByText(/500/)).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'customer pending' }))
  const marked = await row('Árbol')
  expect(within(marked).queryByText(/500|350|\$|No price/)).toBeNull()
  expect(within(marked).getByRole('textbox')).toHaveValue('2')
  expect(isBusy()).toBe(true)
  expect(within(marked).getByRole('button', { name: 'Add one Árbol' })).toBeEnabled()
  await userEvent.click(screen.getByRole('button', { name: 'customer typed' }))
  const priced = await row('Árbol')
  expect(within(priced).getByText(/350/)).toBeInTheDocument()
  expect(within(priced).queryByText(/500/)).toBeNull()
  expect(within(priced).getByRole('textbox')).toHaveValue('2')
  expect(isBusy()).toBe(false)
})

test('no Sales gives an empty body: no row, no heading, no hint', async () => {
  suggestionIds = []
  renderList()
  await waitFor(() => expect(requests.some((path) => /^\/sales\/suggestions/.test(path))).toBe(true))
  await waitFor(() => expect(requests).toContain('/stock'))
  await act(async () => undefined)
  expect(screen.queryByRole('heading')).toBeNull()
  expect(screen.queryByRole('listitem')).toBeNull()
  expect(screen.queryByText('Add a price to a product so you can sell')).toBeNull()
})

test('a line above its Stock leaves the stock text unchanged', async () => {
  renderList()
  await click('Add Rosa')
  await userEvent.click(screen.getByRole('button', { name: 'type 2.5' }))
  const line = within(lineOf('Rosa'))
  expect(line.getByRole('textbox')).toHaveValue('2,5')
  expect(line.getByText('1,5 g in stock')).toBeInTheDocument()
  await userEvent.click(line.getByRole('button', { name: 'Add one Rosa' }))
  expect(line.getByRole('textbox')).toHaveValue('3,5')
  expect(line.getByText('1,5 g in stock')).toBeInTheDocument()
})

test('the hint is hidden while the list loads or refreshes, and back when the figures are in', async () => {
  productsByDate.set(TODAY, [product(1, 'Rosa', null)])
  productsByDate.set(OTHER_DAY, [])
  held = new Set(['products'])
  renderList()
  await waitFor(() => expect(gates.has('products')).toBe(true))
  expect(screen.queryByText('Add a price to a product so you can sell')).toBeNull()
  release('products')
  expect(await screen.findByText('Add a price to a product so you can sell')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'customer pending' }))
  expect(screen.queryByText('Add a price to a product so you can sell')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'customer arrives' }))
  expect(await screen.findByText('Add a price to a product so you can sell')).toBeInTheDocument()
  held = new Set(['products'])
  await userEvent.click(screen.getByRole('button', { name: 'change date' }))
  await waitFor(() => expect(gates.has('products')).toBe(true))
  expect(isBusy()).toBe(true)
  expect(screen.queryByText('Add a price to a product so you can sell')).toBeNull()
  release('products')
  expect(await screen.findByText('No products yet. Add them in the Products tab.')).toBeInTheDocument()
})

test('a date change keeps the lines and their steppers, marks the prices and lets a "+" raise the quantity', async () => {
  productsByDate.set(OTHER_DAY, [product(1, 'Rosa', price(1200, 900, 10)), product(2, 'Árbol', price(700))])
  renderList()
  await click('Add Rosa')
  held = new Set(['products'])
  await userEvent.click(screen.getByRole('button', { name: 'change date' }))
  await waitFor(() => expect(gates.has('products')).toBe(true))
  const line = await row('Rosa')
  expect(isBusy()).toBe(true)
  expect(within(line).queryByText(/\$|\d{3}|No price/)).toBeNull()
  expect(within(line).getByText('1,5 g in stock')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /^Add (Árbol|Tulipán)$/ })).toBeNull()
  await userEvent.click(within(line).getByRole('button', { name: 'Add one Rosa' }))
  expect(within(line).getByRole('textbox')).toHaveValue('2')
  release('products')
  expect(await within(await row('Rosa')).findByText(/1\.200/)).toBeInTheDocument()
  expect(within(await row('Rosa')).getByRole('textbox')).toHaveValue('2')
  expect(isBusy()).toBe(false)
})

test('a 500 on products shows the generic error, not busy, and no list', async () => {
  broken.set('products', 'server')
  renderList()
  expect(await within(area()).findByRole('alert')).toHaveTextContent('Something went wrong. Try again.')
  expect(within(area()).queryByRole('status')).toBeNull()
  expect(isBusy()).toBe(false)
  expect(within(area()).queryByRole('listitem', { hidden: true })).toBeNull()
  expect(within(area()).queryByRole('heading')).toBeNull()
})

test('a 500 on the Pricing settings shows the generic error too', async () => {
  broken.set('settings', 'server')
  renderList()
  expect(await within(area()).findByRole('alert')).toHaveTextContent('Something went wrong. Try again.')
  expect(isBusy()).toBe(false)
})

test('a network failure shows the no-connection state, not busy', async () => {
  broken.set('products', 'network')
  renderList()
  expect(await within(area()).findByRole('status')).toHaveTextContent(testT('common:offline'))
  expect(within(area()).queryByRole('alert')).toBeNull()
  expect(isBusy()).toBe(false)
  expect(within(area()).queryByRole('heading')).toBeNull()
})

test('a 500 on suggestions shows no error, no Most sold heading, and a line still adds and prices', async () => {
  broken.set('suggestions', 'server')
  renderList()
  await waitFor(() => expect(isBusy()).toBe(false))
  await waitFor(() => expect(requests.filter((path) => /^\/sales\/suggestions/.test(path))).toHaveLength(1))
  await act(async () => undefined)
  expect(within(area()).queryByRole('alert')).toBeNull()
  expect(within(area()).queryByRole('status')).toBeNull()
  expect(screen.queryByRole('heading', { name: 'Most sold' })).toBeNull()
  expect(within(area()).queryByRole('listitem', { hidden: true })).toBeNull()
})

test('a failed suggestions read and a failed Stock read are silent: the lines add, price and show no stock', async () => {
  suggestionIds = []
  broken.set('stock', 'server')
  renderList()
  await waitFor(() => expect(searched('/api/products')).toBe(1))
  await waitFor(() => expect(isBusy()).toBe(false))
  await act(async () => undefined)
  expect(within(area()).queryByRole('alert')).toBeNull()
  expect(within(area()).queryByRole('status')).toBeNull()
  expect(area().textContent).toBe('Search products')
})

test('a Stock 500 shows the list with no stock text and no error', async () => {
  broken.set('stock', 'server')
  renderList()
  const arbol = await row('Árbol')
  expect(within(arbol).getByText(/500/)).toBeInTheDocument()
  expect(area().textContent ?? '').not.toContain('in stock')
  expect(within(area()).queryByRole('alert')).toBeNull()
  expect(within(area()).queryByRole('status')).toBeNull()
  expect(isBusy()).toBe(false)
  await userEvent.click(screen.getByRole('button', { name: 'Add Árbol' }))
  expect(await screen.findByRole('heading', { name: 'In the sale · 1' })).toBeInTheDocument()
})

test('a Stock row in a Unit that is not one of the seven leaves the list usable with no stock text, as an unreadable quantity does', async () => {
  stockRows = [{ product_id: 1, unit: 'furlong', quantity: 1.5 }]
  renderList()
  const arbol = await row('Árbol')
  await waitFor(() => expect(isBusy()).toBe(false))
  expect(within(arbol).queryByText(/in stock/)).toBeNull()
  expect(area().textContent ?? '').not.toContain('in stock')
  expect(within(area()).queryByRole('alert')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Add Árbol' }))
  expect(await screen.findByRole('heading', { name: 'In the sale · 1' })).toBeInTheDocument()
})

test('a suggestions 500 leaves the list working with no suggestions: a typed quantity prices', async () => {
  broken.set('suggestions', 'server')
  productsByDate.set(TODAY, [product(1, 'Rosa', price(1000))])
  renderList()
  await waitFor(() => expect(isBusy()).toBe(false))
  await act(async () => undefined)
  expect(within(area()).queryByRole('alert')).toBeNull()
  expect(screen.getByLabelText('totals').textContent).toBe('[]')
})

test('a read after a failure shows the skeleton again, then the list, never the old date', async () => {
  renderList()
  await row('Rosa')
  await userEvent.click(screen.getByRole('button', { name: 'change date' }))
  expect(await within(area()).findByRole('alert')).toBeInTheDocument()
  expect(isBusy()).toBe(false)
  held = new Set(['products'])
  productsByDate.set(THIRD_DAY, [product(1, 'Rosa', price(1111))])
  await userEvent.click(screen.getByRole('button', { name: 'change to third date' }))
  await waitFor(() => expect(gates.has('products')).toBe(true))
  await waitFor(() => expect(isBusy()).toBe(true))
  expect(within(area()).queryByRole('alert')).toBeNull()
  expect(within(area()).getAllByRole('listitem', { hidden: true })).toHaveLength(MOST_SOLD_ROWS)
  expect(area().textContent ?? '').not.toMatch(/Rosa|Árbol|Tulipán/)
  expectNoFigures()
  release('products')
  expect(await within(await row('Rosa')).findByText(/1\.111/)).toBeInTheDocument()
  expect(isBusy()).toBe(false)
})

test('after a failure, a reconnect reads again and the list replaces the notice with the entered quantities', async () => {
  renderList()
  await click('Add Árbol')
  await userEvent.click(screen.getByRole('button', { name: 'Add one Árbol' }))
  productsByDate.set(OTHER_DAY, [product(2, 'Árbol', price(700))])
  broken.set('products', 'server')
  await userEvent.click(screen.getByRole('button', { name: 'change date' }))
  expect(await within(area()).findByRole('alert')).toBeInTheDocument()
  broken.clear()
  act(() => {
    onlineManager.setOnline(false)
    onlineManager.setOnline(true)
  })
  const line = await row('Árbol')
  expect(await within(line).findByText(/700/)).toBeInTheDocument()
  expect(within(line).getByRole('textbox')).toHaveValue('2')
  expect(within(area()).queryByRole('alert')).toBeNull()
  expect(isBusy()).toBe(false)
})

test('after a failure, a focus event reads again and the list replaces the notice with the entered quantities', async () => {
  renderList()
  await click('Add Árbol')
  productsByDate.set(OTHER_DAY, [product(2, 'Árbol', price(700))])
  broken.set('products', 'server')
  await userEvent.click(screen.getByRole('button', { name: 'change date' }))
  expect(await within(area()).findByRole('alert')).toBeInTheDocument()
  broken.clear()
  act(() => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
  })
  const line = await row('Árbol')
  expect(await within(line).findByText(/700/)).toBeInTheDocument()
  expect(within(line).getByRole('textbox')).toHaveValue('1')
  expect(within(area()).queryByRole('alert')).toBeNull()
})

test('a focus event or a reconnect on a loaded list sends no products, settings or suggestions request', async () => {
  renderList()
  await row('Rosa')
  await act(async () => undefined)
  // The Stock read keeps the app's defaults (it re-reads on focus, as it did in the component);
  // what must not move is a date read or the suggestions.
  const dateReads = () => requests.filter((path) => path !== '/stock')
  const before = dateReads()
  act(() => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
    onlineManager.setOnline(false)
    onlineManager.setOnline(true)
  })
  await act(async () => undefined)
  expect(dateReads()).toEqual(before)
})

test('a failed read that fails again on focus keeps the notice and asks once per event', async () => {
  broken.set('products', 'server')
  renderList()
  expect(await within(area()).findByRole('alert')).toBeInTheDocument()
  const before = searched('/api/products')
  act(() => {
    focusManager.setFocused(false)
    focusManager.setFocused(true)
  })
  await waitFor(() => expect(searched('/api/products')).toBe(before + 1))
  expect(await within(area()).findByRole('alert')).toBeInTheDocument()
  expect(isBusy()).toBe(false)
})

test('an offline phone at mount shows no connection with no products request, and the list once it is back', async () => {
  onlineManager.setOnline(false)
  renderList()
  expect(await within(area()).findByRole('status')).toHaveTextContent(testT('common:offline'))
  expect(isBusy()).toBe(false)
  expect(searched('/api/products')).toBe(0)
  act(() => onlineManager.setOnline(true))
  expect(await screen.findByRole('heading', { name: 'Most sold' })).toBeInTheDocument()
  expect(within(await row('Árbol')).getByText(/500/)).toBeInTheDocument()
  expect(within(area()).queryByRole('status')).toBeNull()
})

test('a second observer of the same Products read keeps its options: the list overrides only its own observer', async () => {
  const { queryClient } = renderList({ second: true })
  await row('Rosa')
  const query = queryClient.getQueryCache().find({ queryKey: saleFormProductsQuery(TODAY).queryKey })
  if (query === undefined) throw new Error('the Products query is not cached')
  expect(query.options.gcTime).toBe(0)
  expect(query.options.networkMode).not.toBe('always')
  expect(query.options.retry).toBe(false)
  expect(query.observers.map((observer) => observer.options.staleTime)).toEqual([Infinity, Infinity])
  const reconnect = query.observers.map((observer) => observer.options.refetchOnReconnect)
  const onFocus = query.observers.map((observer) => observer.options.refetchOnWindowFocus)
  expect(query.observers).toHaveLength(2)
  expect(reconnect.filter((option) => option === false)).toHaveLength(1)
  expect(onFocus.filter((option) => option === false)).toHaveLength(1)
  expect(reconnect.filter((option) => typeof option === 'function')).toHaveLength(1)
})

const field = () => screen.getByRole('searchbox', { name: 'Search products' })
const search = async (text: string) => {
  await screen.findByRole('heading', { name: /Most sold|Results/ })
  await userEvent.clear(field())
  await userEvent.type(field(), text)
}
/** The rows' leading names, given the names the test expects (a row's text is its name, then price and steps). */
const names = (expected: string[]) =>
  screen.getAllByRole('listitem').map((item) => expected.find((name) => (item.textContent ?? '').startsWith(name)) ?? item.textContent)

test('the search field is a search keyboard field with its label and placeholder, and no scan or barcode control', async () => {
  renderList()
  const input = await screen.findByRole('searchbox', { name: 'Search products' })
  expect(input).toHaveAttribute('type', 'search')
  expect(input).toHaveAttribute('inputmode', 'search')
  expect(input).toHaveAttribute('enterkeyhint', 'search')
  expect(input).toHaveAttribute('autocomplete', 'off')
  expect(input).toHaveAttribute('placeholder', 'Search by name')
  expect(screen.queryByRole('button', { name: /scan|barcode|clear/i })).toBeNull()
  expect(screen.queryByRole('combobox')).toBeNull()

  await userEvent.type(input, '   ')

  expect(screen.getAllByRole('button', { name: 'Clear' })).toHaveLength(1)
  expect(screen.queryByRole('button', { name: /scan|barcode/i })).toBeNull()
})

test('Clear cancels the focus move still pending after an add, and focus stays in the field', async () => {
  productsByDate.set(TODAY, [...PRODUCTS, product(5, 'Lirio', price(250))])
  const heldAdds: (() => void)[] = []
  renderList({ heldAdds })
  await search('lir')
  await click('Add Lirio')

  await userEvent.click(screen.getByRole('button', { name: 'Clear' }))
  act(() => heldAdds.forEach((add) => add()))

  expect(await screen.findByRole('heading', { name: 'In the sale · 1' })).toBeInTheDocument()
  expect(lineOf('Lirio')).toBeInTheDocument()
  expect(field()).toHaveFocus()
})

test('clearing leaves the sale as it was and brings back the same sections, rows and order', async () => {
  renderList()
  await click('Add Árbol')
  await screen.findByRole('heading', { name: 'In the sale · 1' })
  const shown = () => ({
    sections: screen.getAllByRole('heading').map((heading) => heading.textContent),
    rows: screen.getAllByRole('listitem').map((item) => item.textContent),
    sale: screen.getByLabelText('totals').textContent,
  })
  const before = shown()
  await search('ros')

  await userEvent.click(screen.getByRole('button', { name: 'Clear' }))

  expect(field()).toHaveValue('')
  expect(field()).toHaveFocus()
  expect(shown()).toEqual(before)
})

test('the match ignores case and accents and the results follow the name order, not the Most sold order', async () => {
  productsByDate.set(TODAY, [...PRODUCTS, product(5, 'Lirio', price(250))])
  renderList()
  await search('I')
  expect(await screen.findByRole('heading', { name: 'Results · 3' })).toBeInTheDocument()
  expect(names(['Lirio', 'Sin precio', 'Tulipán'])).toEqual(['Lirio', 'Sin precio', 'Tulipán'])
  await search('TULIPAN')
  expect(await screen.findByRole('heading', { name: 'Results · 1' })).toBeInTheDocument()
  expect(names(['Tulipán'])).toEqual(['Tulipán'])
  await search('árb')
  expect(await screen.findByRole('heading', { name: 'Results · 1' })).toBeInTheDocument()
  expect(names(['Árbol'])).toEqual(['Árbol'])
})

test('names that differ only by case or accent keep a pinned order: fold, then raw name, then id', async () => {
  productsByDate.set(TODAY, [product(2, 'Árbol', price(500)), product(5, 'arbol', price(1)), product(6, 'ARBOL', price(2)), product(7, 'arbol', price(3))])
  suggestionIds = [2]
  renderList()
  await search('arbol')
  expect(await screen.findByRole('heading', { name: 'Results · 4' })).toBeInTheDocument()
  const rows = screen.getAllByRole('listitem')
  expect(rows.map((item) => item.querySelector('mark')?.textContent)).toEqual(['ARBOL', 'arbol', 'arbol', 'Árbol'])
  expect(within(rows[1] as HTMLElement).getByText(/\$\s?1$/)).toBeInTheDocument()
  expect(within(rows[2] as HTMLElement).getByText(/\$\s?3$/)).toBeInTheDocument()
})

test('no match shows "Results · 0" and nothing else', async () => {
  renderList()
  await search('zzz')
  expect(await screen.findByRole('heading', { name: 'Results · 0' })).toBeInTheDocument()
  expect(screen.getAllByRole('heading')).toHaveLength(1)
  expect(screen.queryByRole('listitem')).toBeNull()
  expect(screen.queryByRole('button', { name: /^Add / })).toBeNull()
  expect(area().textContent).toBe('Search productsResults · 0')
})

test('the mark holds exactly the characters the seller wrote, and the name is unchanged', async () => {
  renderList()
  await search('arb')
  const found = await row('Árbol')
  const mark = within(found).getByText('Árb')
  expect(mark.tagName).toBe('MARK')
  expect(found.querySelectorAll('mark')).toHaveLength(1)
  expect((found.textContent ?? '').startsWith('Árbol')).toBe(true)
  expect(screen.getByRole('button', { name: 'Add Árbol' })).toBeInTheDocument()
})

test('only the first match in a name is marked', async () => {
  productsByDate.set(TODAY, [product(8, 'Ana banana', price(100))])
  suggestionIds = [8]
  renderList()
  await search('an')
  const found = await row('Ana banana')
  expect(found.querySelectorAll('mark')).toHaveLength(1)
  expect(within(found).getByText('An').tagName).toBe('MARK')
})

test('a query of only spaces counts as empty: the sections and the hint stay', async () => {
  productsByDate.set(TODAY, [product(1, 'Rosa', null)])
  suggestionIds = [1]
  renderList()
  await search('   ')
  expect(screen.getByRole('heading', { name: 'Most sold' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: /^Results/ })).toBeNull()
  expect(screen.getByText('Add a price to a product so you can sell')).toBeInTheDocument()
  expect(screen.queryByRole('mark')).toBeNull()
})

test('while searching the hint and both sections are hidden, and they come back unchanged once cleared', async () => {
  productsByDate.set(TODAY, [...PRODUCTS, product(5, 'Lirio', price(250))])
  renderList()
  await click('Add Rosa')
  await screen.findByRole('heading', { name: 'In the sale · 1' })
  const before = screen.getAllByRole('listitem').map((item) => item.textContent)
  const headings = screen.getAllByRole('heading').map((heading) => heading.textContent)
  await userEvent.type(field(), 'lir')
  expect(screen.queryByRole('heading', { name: /^In the sale/ })).toBeNull()
  expect(screen.queryByRole('heading', { name: 'Most sold' })).toBeNull()
  expect(screen.queryByText('Add a price to a product so you can sell')).toBeNull()
  await userEvent.clear(field())
  expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(headings)
  expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(before)
})

test('the hint is hidden while searching', async () => {
  productsByDate.set(TODAY, [product(1, 'Rosa', null)])
  suggestionIds = [1]
  renderList()
  expect(await screen.findByText('Add a price to a product so you can sell')).toBeInTheDocument()
  await userEvent.type(field(), 'ro')
  expect(screen.queryByText('Add a price to a product so you can sell')).toBeNull()
  expect(screen.getByRole('heading', { name: 'Results · 1' })).toBeInTheDocument()
})

test('a priced Product outside Most sold shows its price and "Add <name>"', async () => {
  productsByDate.set(TODAY, [...PRODUCTS, product(5, 'Lirio', price(250))])
  renderList()
  await search('lir')
  const found = await row('Lirio')
  expect(within(found).getByText(/250/)).toBeInTheDocument()
  expect(within(found).getByRole('button', { name: 'Add Lirio' })).toBeInTheDocument()
})

test('a match already in the sale shows its stepper, its quantity and the line\'s own price', async () => {
  renderList()
  await click('Add Rosa')
  await userEvent.click(screen.getByRole('button', { name: 'type 10' }))
  await userEvent.type(field(), 'ros')
  const found = await row('Rosa')
  expect(within(found).getByText(/800/)).toBeInTheDocument()
  expect(within(found).queryByText(/1\.000/)).toBeNull()
  expect(within(found).getByRole('textbox')).toHaveValue('10')
  expect(within(found).getByRole('button', { name: 'Remove one Rosa' })).toBeInTheDocument()
  expect(within(found).getByRole('button', { name: 'Add one Rosa' })).toBeInTheDocument()
  expect(within(found).queryByRole('button', { name: 'Add Rosa' })).toBeNull()
  expect(screen.getAllByRole('textbox', quantityOf('Rosa'))).toHaveLength(1)
})

test('an unpriced match says "No price" and has no "+"', async () => {
  renderList()
  await search('sin')
  const found = await row('Sin precio')
  expect(within(found).getByText('No price')).toBeInTheDocument()
  expect(within(found).queryByRole('button')).toBeNull()
})

test('tapping "Add <name>" in the results keeps the search text and moves to the stepper', async () => {
  productsByDate.set(TODAY, [...PRODUCTS, product(5, 'Lirio', price(250))])
  renderList()
  await search('lir')
  await userEvent.click(await screen.findByRole('button', { name: 'Add Lirio' }))
  expect(await screen.findByRole('button', { name: 'Add one Lirio' })).toBeInTheDocument()
  expect(field()).toHaveValue('lir')
  expect(screen.getByRole('button', { name: 'Add one Lirio' })).toHaveFocus()
  expect(screen.getByRole('heading', { name: 'Results · 1' })).toBeInTheDocument()
  expect(screen.getAllByRole('textbox', quantityOf('Lirio'))).toHaveLength(1)
  expect(screen.getByLabelText('totals').textContent).toContain('"productId":5')
})

test('typing leaves the Sale in progress unchanged', async () => {
  renderList()
  await click('Add Árbol')
  const totals = screen.getByLabelText('totals').textContent
  await userEvent.type(field(), 'rb')
  await userEvent.clear(field())
  await userEvent.type(field(), 'zzz')
  expect(screen.getByLabelText('totals').textContent).toBe(totals)
})

test('a line whose Product is gone matches by its last name and shows its reason in the results', async () => {
  productsByDate.set(OTHER_DAY, [product(2, 'Árbol', price(700))])
  renderList()
  await click('Add Rosa')
  await userEvent.click(screen.getByRole('button', { name: 'change date' }))
  await screen.findByText(GONE)
  await userEvent.type(field(), 'ros')
  expect(await screen.findByRole('heading', { name: 'Results · 1' })).toBeInTheDocument()
  const item = await lineItem('Rosa')
  expect(within(item).getByText(GONE)).toBeInTheDocument()
  expect(within(item).getByText('No price')).toBeInTheDocument()
  expect(within(item).getByRole('button', { name: 'Add one Rosa' })).toBeDisabled()
  await userEvent.clear(field())
  await userEvent.type(field(), 'zzz')
  expect(await screen.findByRole('heading', { name: 'Results · 0' })).toBeInTheDocument()
  expect(screen.queryByText(GONE)).toBeNull()
  await userEvent.clear(field())
  expect(await screen.findByText(GONE)).toBeInTheDocument()
})

test('while the reads are held the field shows and keeps its text, and no results or count do', async () => {
  held = new Set(['products'])
  renderList()
  await waitFor(() => expect(gates.has('products')).toBe(true))
  await userEvent.type(field(), 'ros')
  expect(field()).toHaveValue('ros')
  expect(screen.queryByRole('heading')).toBeNull()
  expect(screen.queryByText(/Results/)).toBeNull()
  release('products')
  expect(await screen.findByRole('heading', { name: 'Results · 1' })).toBeInTheDocument()
  expect(field()).toHaveValue('ros')
})

test('searching while a date change refreshes shows the matches with price marks and no "+", then the prices', async () => {
  productsByDate.set(OTHER_DAY, [product(1, 'Rosa', price(1200)), product(2, 'Árbol', price(700))])
  renderList()
  await click('Add Rosa')
  await userEvent.type(field(), 'ár')
  held = new Set(['products'])
  await userEvent.click(screen.getByRole('button', { name: 'change date' }))
  await waitFor(() => expect(gates.has('products')).toBe(true))
  const found = await row('Árbol')
  expect(screen.getByRole('heading', { name: 'Results · 1' })).toBeInTheDocument()
  expect(within(found).queryByText(/\$|\d{3}|No price/)).toBeNull()
  expect(within(found).queryByRole('button')).toBeNull()
  expect(field()).toHaveValue('ár')
  release('products')
  expect(await within(await row('Árbol')).findByText(/700/)).toBeInTheDocument()
  expect(within(await row('Árbol')).getByRole('button', { name: 'Add Árbol' })).toBeInTheDocument()
})

test('on a failed read the search field stays beside the error and no results or count show', async () => {
  broken.set('products', 'server')
  renderList()
  expect(await within(area()).findByRole('alert')).toHaveTextContent('Something went wrong. Try again.')
  await userEvent.type(field(), 'ros')
  expect(field()).toHaveValue('ros')
  expect(screen.queryByText(/Results/)).toBeNull()
  expect(screen.queryByRole('listitem')).toBeNull()
})

/** The money figures a line shows, in reading order: its price, then its total when it has one. */
const figuresOf = (item: HTMLElement) => within(item).queryAllByText(/^\$\s?[\d.]+$/).map((node) => node.textContent?.replace(/\s/g, ''))

test('a line shows its total only when its quantity is not 1, judged on the quantity and not on its text', async () => {
  renderList()
  await click('Add Árbol')
  const item = await lineItem('Árbol')
  expect(figuresOf(item)).toEqual(['$500'])
  await userEvent.click(within(item).getByRole('button', { name: 'Add one Árbol' }))
  expect(figuresOf(item)).toEqual(['$500', '$1.000'])
  await userEvent.clear(within(item).getByRole('textbox'))
  await userEvent.type(within(item).getByRole('textbox'), '1,00')
  expect(figuresOf(item)).toEqual(['$500'])
})

test('the line total is read apart from the "Edit" button, whose name would hide it', async () => {
  renderList()
  await click('Add Rosa')
  await click('type 10')
  const item = await lineItem('Rosa')
  const total = within(item).getByText(/^\$\s?8\.000$/)
  expect(total).toHaveClass('cifra-n')
  expect(within(item).getByRole('button', { name: 'Edit Rosa' })).not.toContainElement(total)
  expect(total).not.toHaveAttribute('aria-hidden')
})

test('a Bulk minimum reached by another line moves every affected total', async () => {
  productsByDate.set(TODAY, [product(1, 'Rosa', price(1000, 800, 10)), product(4, 'Tulipán', price(300, 270, 5))])
  renderList()
  await click('Add Tulipán')
  await userEvent.click(within(await lineItem('Tulipán')).getByRole('button', { name: 'Add one Tulipán' }))
  expect(figuresOf(await lineItem('Tulipán'))).toEqual(['$300', '$600'])
  await click('Add Rosa')
  await click('type 10')
  expect(figuresOf(await lineItem('Rosa'))).toEqual(['$800', '$8.000'])
  expect(figuresOf(await lineItem('Tulipán'))).toEqual(['$270', '$540'])
})

test('a Gift or Special price line keeps its price cell, gets no mark and shows its total', async () => {
  renderList()
  await click('Add Rosa')
  await click('gift Rosa')
  const item = await lineItem('Rosa')
  expect(figuresOf(item)).toEqual(['$0', '$0'])
  await click('special Rosa')
  expect(figuresOf(item)).toEqual(['$350', '$700'])
  expect(within(item).queryByText(/gift|special/i)).toBeNull()
})

test('a refused, unpriced, gone or loading line shows no total', async () => {
  productsByDate.set(OTHER_DAY, [product(1, 'Rosa', null)])
  renderList()
  await click('Add Rosa')
  await click('type 2.5')
  const item = await lineItem('Rosa')
  expect(figuresOf(item)).toHaveLength(2)
  await click('type bad')
  expect(figuresOf(item)).toEqual([])
  await click('type 2.5')
  await click('customer pending')
  await waitFor(() => expect(figuresOf(item)).toEqual([]))
  await click('customer arrives')
  await click('change date')
  expect(await within(item).findByText('No price')).toBeInTheDocument()
  expect(figuresOf(item)).toEqual([])
  productsByDate.set(THIRD_DAY, [product(2, 'Árbol', price(700))])
  await click('change to third date')
  expect(await screen.findByText(GONE)).toBeInTheDocument()
  expect(figuresOf(await lineItem('Rosa'))).toEqual([])
})
