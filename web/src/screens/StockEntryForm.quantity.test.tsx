/**
 * The Stock entry form's quantity row (GH-1649 part 2) at the harness seam (`renderStockForm`, the open
 * and sheet hosts): the field is a `QuantityField` in the Product's own Unit, its one refusal lives in
 * the row's slot or in the field, Save checks the quantity first and sends nothing it refused, Enter
 * never submits from the field, and the cost and help lines are worded in the row's Unit.
 */

import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { keys } from '../api/keys'
import type { StockEntry, StockView, VarietyStock } from '../api/stock'
import { STOCK_TEXT } from '../copy/stock'
import { type Host, readyQuantity, renderStockForm, TODAY } from '../test/stockEntryFormHarness'
import { onlineManager } from '@tanstack/react-query'
import { aProduct } from '../test/products'

const EGGS = aProduct({ id: 5, name: 'Eggs', unit: 'unit' })
const FLOUR = aProduct({ id: 6, name: 'Flour', unit: 'kilogram' })
const SIR_JACK = aProduct({ id: 3, name: 'Sir Jack', unit: 'gram' })
const PRODUCTS = [SIR_JACK, EGGS, FLOUR]
const STOCK: StockView = { total: 0, products: [], entries: [] }

const WHOLE_UNITS = 'Units take whole numbers only.'
const ABOVE_ZERO = 'Enter a quantity above 0.'
const OTHER_THAN_ZERO = 'Enter a quantity other than 0.'
const GENERIC = 'Check the details and try again.'
const SAVE = 'Save the entry'

function entry(overrides: Partial<StockEntry> = {}): StockEntry {
  return {
    id: 41,
    date: TODAY,
    product_id: 6,
    origin: 'purchase',
    unit: 'kilogram',
    quantity: 1.25,
    total_cost: null,
    cost_per_gram: null,
    note: null,
    ...overrides,
  }
}

function row(overrides: Partial<VarietyStock> & { product_id: number }): VarietyStock {
  return { unit: 'kilogram', quantity: 1.25, status: 'ok', sold_out_since: null, threshold: null, days_left: null, ...overrides }
}

async function pick(name: string): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name: /^Product/ }))
  await userEvent.click(await screen.findByRole('button', { name }))
}

async function typeIn(product: string, text: string): Promise<HTMLElement> {
  const field = await readyQuantity(product)
  await userEvent.type(field, text)
  return field
}

async function save(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: SAVE }))
}

const costField = () => screen.getByLabelText(/^Total cost/)
const alerts = () => screen.queryAllByRole('alert')

/** Every POST answers `code`, whatever its body; the other requests go to the harness. */
function refusePosts(code: string): void {
  const real = fetch
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
      init?.method === 'POST'
        ? Promise.resolve(
            new Response(JSON.stringify({ code, detail: 'API DETAIL' }), { status: 422, headers: { 'Content-Type': 'application/json' } }),
          )
        : real(input, init),
    ),
  )
}

test.each<Host>(['open', 'sheet'])('%s: 2,5 is refused for a Unit that takes whole numbers', async (host) => {
  const harness = renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host })
  await pick('Eggs')
  await typeIn('Eggs', '2,5')
  await save()

  expect(await screen.findByText(WHOLE_UNITS)).toBeInTheDocument()
  harness.expectNothingSent()
})

test.each<Host>(['open', 'sheet'])('%s: 1,25 for a kilogram Product is sent as "1.25"', async (host) => {
  const harness = renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host })
  await pick('Flour')
  await typeIn('Flour', '1,25')
  await save()

  await waitFor(() => expect(harness.lastBody()).toMatchObject({ product_id: 6, quantity: '1.25' }))
})

test('one Save after 2,5 shows exactly one refusal, sends nothing and keeps the form', async () => {
  const harness = renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Eggs')
  const field = await typeIn('Eggs', '2,5')
  await save()

  expect(await screen.findByText(WHOLE_UNITS)).toBeInTheDocument()
  expect(alerts()).toHaveLength(1)
  expect(field).toHaveValue('2,5')
  harness.expectNothingSent()
})

test('editing: a refused quantity opens no confirmation and sends nothing', async () => {
  const harness = renderStockForm({
    products: PRODUCTS,
    archived: [],
    stock: STOCK,
    host: 'open',
    initial: entry({ product_id: 5, unit: 'unit', quantity: 2 }),
  })
  const field = await readyQuantity('Eggs')
  await userEvent.clear(field)
  await userEvent.type(field, '2,5')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText(WHOLE_UNITS)).toBeInTheDocument()
  expect(screen.queryByText(STOCK_TEXT.guardasLosCambios)).toBeNull()
  harness.expectNothingSent()
})

test('no Product: Save shows the generic refusal once in the slot and sends nothing', async () => {
  const harness = renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  const field = await screen.findByRole('textbox', { name: 'Quantity' })
  await userEvent.type(field, '3')
  await save()

  expect(await screen.findByText(GENERIC)).toBeInTheDocument()
  expect(alerts()).toHaveLength(1)
  harness.expectNothingSent()
})

test('a Product missing from both lists is the generic refusal, never a guess of gram', async () => {
  const harness = renderStockForm({
    products: PRODUCTS,
    archived: [],
    stock: STOCK,
    host: 'open',
    initial: entry({ product_id: 77, quantity: 2 }),
  })
  await waitFor(() => expect(harness.requests.some(({ path }) => path === '/api/products?archived=true')).toBe(true))
  await userEvent.click(await screen.findByRole('button', { name: 'Save' }))

  expect(await screen.findByText(GENERIC)).toBeInTheDocument()
  expect(alerts()).toHaveLength(1)
  harness.expectNothingSent()
})

test('while the Unit loads the slot stays empty and nothing is sent', async () => {
  const harness = renderStockForm({
    products: PRODUCTS,
    archived: [],
    stock: STOCK,
    host: 'open',
    initial: entry({ quantity: 2 }),
    held: ['products'],
  })
  const saveButton = await screen.findByRole('button', { name: 'Save' })
  expect(saveButton).toHaveAttribute('aria-disabled', 'true')
  expect(saveButton).toHaveAttribute('aria-busy', 'true')
  expect(saveButton).toBeEnabled()
  await userEvent.click(saveButton)

  expect(alerts()).toHaveLength(0)
  expect(screen.queryByText(STOCK_TEXT.guardasLosCambios)).toBeNull()
  harness.expectNothingSent()

  harness.release('products')
  await readyQuantity('Flour')
  expect(saveButton).not.toHaveAttribute('aria-disabled')
  expect(saveButton).not.toHaveAttribute('aria-busy')
  expect(alerts()).toHaveLength(0)
  expect(screen.queryByText(STOCK_TEXT.guardasLosCambios)).toBeNull()
  harness.expectNothingSent()
})

test('offline with the Products held: nothing is sent, no refusal shows and the form is busy', async () => {
  onlineManager.setOnline(false)
  const harness = renderStockForm({
    products: PRODUCTS,
    archived: [],
    stock: STOCK,
    host: 'open',
    initial: entry({ quantity: 2 }),
  })
  const form = await waitFor(() => {
    const found = document.querySelector('form')
    if (found === null) throw new Error('no form yet')
    return found
  })
  const saveButton = screen.getByRole('button', { name: 'Save' })
  expect(saveButton).toHaveAttribute('aria-disabled', 'true')
  expect(saveButton).toHaveAttribute('aria-busy', 'true')
  expect(saveButton).toBeEnabled()
  await userEvent.click(saveButton)

  expect(form).toHaveAttribute('aria-busy', 'true')
  expect(alerts()).toHaveLength(0)
  expect(screen.queryByText(GENERIC)).toBeNull()
  harness.expectNothingSent()
})

test('a Product change re-checks the kept text in the new Unit', async () => {
  renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Flour')
  await typeIn('Flour', '1,25')
  await userEvent.tab()
  expect(screen.queryByText(WHOLE_UNITS)).toBeNull()

  await pick('Eggs')
  expect(await screen.findByText(WHOLE_UNITS)).toBeInTheDocument()
  expect(await readyQuantity('Eggs')).toHaveValue('1,25')
})

test('under Adjustment, one less from an empty field gives -1', async () => {
  renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Eggs')
  await userEvent.click(screen.getByRole('button', { name: 'Adjustment' }))
  await userEvent.click(screen.getByRole('button', { name: STOCK_TEXT.oneLess }))

  expect(await readyQuantity('Eggs')).toHaveValue('-1')
})

test('a negative is refused outside Adjustment and zero always', async () => {
  const harness = renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Eggs')
  const field = await typeIn('Eggs', '-3')
  await save()
  expect(await screen.findByText(ABOVE_ZERO)).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Adjustment' }))
  await waitFor(() => expect(screen.queryByText(ABOVE_ZERO)).toBeNull())
  await userEvent.clear(field)
  await userEvent.type(field, '0')
  await save()
  expect(await screen.findByText(OTHER_THAN_ZERO)).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Purchase' }))
  expect(await screen.findByText(ABOVE_ZERO)).toBeInTheDocument()
  harness.expectNothingSent()
})

test('an origin switch with -3 typed follows the new floor and clears the form message', async () => {
  const harness = renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Eggs')
  await userEvent.click(screen.getByRole('button', { name: 'Adjustment' }))
  await typeIn('Eggs', '-3')
  await userEvent.type(costField(), '1,5')
  await save()
  const formMessage = await screen.findByRole('alert')
  expect(formMessage).toBeInTheDocument()
  harness.expectNothingSent()

  await userEvent.click(screen.getByRole('button', { name: 'Purchase' }))
  expect(await screen.findByText(ABOVE_ZERO)).toBeInTheDocument()
  expect(formMessage).not.toBeInTheDocument()
  expect(alerts()).toHaveLength(1)
})

test('no Product, a bad cost and 2,5: one refusal in the slot, no form message, nothing sent', async () => {
  const harness = renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await userEvent.type(await screen.findByRole('textbox', { name: 'Quantity' }), '2,5')
  await userEvent.type(costField(), '1,5')
  await save()

  expect(await screen.findByText(GENERIC)).toBeInTheDocument()
  expect(alerts()).toHaveLength(1)
  harness.expectNothingSent()
})

test('a bad cost with a good quantity shows the cost in the form message only', async () => {
  const harness = renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Eggs')
  await typeIn('Eggs', '2')
  await userEvent.type(costField(), '1,5')
  await save()

  await screen.findByRole('alert')
  expect(alerts()).toHaveLength(1)
  harness.expectNothingSent()
})

const HELP = /^It has 1,25.kg today$/

test('the help line is written in the row\'s Unit', async () => {
  renderStockForm({ products: PRODUCTS, archived: [], stock: { ...STOCK, products: [row({ product_id: 6 })] }, host: 'open' })
  await pick('Flour')

  expect(await screen.findByText(HELP)).toBeInTheDocument()
})

test('the help line is absent when the row\'s Unit differs from the Product\'s', async () => {
  const harness = renderStockForm({
    products: PRODUCTS,
    archived: [],
    stock: { ...STOCK, products: [row({ product_id: 6, unit: 'gram', quantity: 3 })] },
    host: 'open',
  })
  await pick('Flour')
  await readyQuantity('Flour')
  await waitFor(() => expect(harness.requests.filter(({ path }) => path === '/stock')).not.toHaveLength(0))

  expect(screen.queryByText(/^It has/)).toBeNull()
})

test('the help line is absent for a row whose Unit is unknown', async () => {
  // A row as the API could write it, with a Unit this front does not know: the intersection keeps the row's type and the test free of casts and `any`.
  const unknown: VarietyStock = Object.assign(row({ product_id: 6 }), { unit: 'stone' })
  const harness = renderStockForm({ products: PRODUCTS, archived: [], stock: { ...STOCK, products: [unknown] }, host: 'open' })
  await pick('Flour')
  await readyQuantity('Flour')
  await waitFor(() => expect(harness.requests.filter(({ path }) => path === '/stock')).not.toHaveLength(0))

  expect(screen.queryByText(/^It has/)).toBeNull()
})

test('after a Unit change the help line waits for the stock read, then shows in the new Unit', async () => {
  const harness = renderStockForm({ products: PRODUCTS, archived: [], stock: { ...STOCK, products: [row({ product_id: 6 })] }, host: 'open' })
  await pick('Flour')
  expect(await screen.findByText(HELP)).toBeInTheDocument()

  harness.hold('stock')
  harness.release('products', [SIR_JACK, EGGS, { ...FLOUR, unit: 'gram' }])
  await act(async () => {
    await harness.client.invalidateQueries({ queryKey: keys.varieties() })
    void harness.client.invalidateQueries({ queryKey: keys.stock() })
  })
  await screen.findByRole('textbox', { name: /^Quantity of Flour in grams$/ })
  expect(screen.queryByText(/^It has/)).toBeNull()

  // The held read answers with the old row; the answer given now is for the read after it.
  harness.release('stock', { ...STOCK, products: [row({ product_id: 6, unit: 'gram', quantity: 500 })] })
  await act(async () => {
    await harness.client.invalidateQueries({ queryKey: keys.stock() })
  })
  expect(await screen.findByText(/^It has 500.g today$/)).toBeInTheDocument()
})

test('the field names its hints for the soft keyboard', async () => {
  renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Flour')
  const field = await readyQuantity('Flour')

  expect(field).toHaveAttribute('enterkeyhint', 'next')
  expect(field).toHaveAttribute('inputmode', 'decimal')
})

test('Enter after 50 in a Purchase sends nothing and focuses Origin', async () => {
  const harness = renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Eggs')
  await typeIn('Eggs', '50{Enter}')

  expect(screen.getByRole('button', { name: 'Purchase' })).toHaveFocus()
  harness.expectNothingSent()
})

test('Enter during a composition is left alone', async () => {
  renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Eggs')
  const field = await typeIn('Eggs', '50')

  expect(fireEvent.keyDown(field, { key: 'Enter', isComposing: true })).toBe(true)
  expect(field).toHaveFocus()
})

test('Enter on a focused one-less step presses it', async () => {
  renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Eggs')
  const field = await typeIn('Eggs', '50')
  screen.getByRole('button', { name: STOCK_TEXT.oneLess }).focus()
  await userEvent.keyboard('{Enter}')

  expect(field).toHaveValue('49')
})

test('Enter in Total cost still sends a good entry', async () => {
  const harness = renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Eggs')
  await typeIn('Eggs', '5')
  await userEvent.type(costField(), '1000{Enter}')

  await waitFor(() => expect(harness.lastBody()).toMatchObject({ product_id: 5, quantity: '5', total_cost: 1000 }))
})

test('a click on the caption leaves the figure', async () => {
  renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Flour')
  const field = await typeIn('Flour', '3')
  await userEvent.click(screen.getByText('Kilos'))

  expect(field).toHaveValue('3')
})

test('a 1,25 kg edit blurred unchanged is not dirty', async () => {
  const onDirtyChange = vi.fn()
  renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open', initial: entry(), onDirtyChange })
  const field = await readyQuantity('Flour')
  expect(field).toHaveValue('1,25')
  await userEvent.click(field)
  await userEvent.tab()

  expect(onDirtyChange).not.toHaveBeenCalledWith(true)
  expect(onDirtyChange).toHaveBeenLastCalledWith(false)
})

test('a server quantity.too_many_decimals, then a refetch with a new Unit, shows one refusal and never the API detail', async () => {
  const harness = renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Flour')
  await typeIn('Flour', '1,25')
  refusePosts('quantity.too_many_decimals')
  harness.release('products', [SIR_JACK, EGGS, { ...FLOUR, unit: 'unit' }])
  await save()

  expect(await screen.findByText(WHOLE_UNITS)).toBeInTheDocument()
  await waitFor(() => expect(screen.getByRole('textbox', { name: /^Quantity of Flour in units$/ })).toBeInTheDocument())
  expect(alerts()).toHaveLength(1)
  expect(screen.queryByText('API DETAIL')).toBeNull()
})

test('a server stock.grams_invalid shows one refusal in the slot, and other codes keep the form message', async () => {
  renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Flour')
  await typeIn('Flour', '1,25')
  refusePosts('stock.grams_invalid')
  await save()
  await waitFor(() => expect(alerts()).toHaveLength(1))
  expect(screen.queryByText('API DETAIL')).toBeNull()
  expect(screen.queryByText('Check the grams entered')).toBeNull()

  refusePosts('stock.note_too_long')
  const field = await readyQuantity('Flour')
  await userEvent.clear(field)
  await userEvent.type(field, '2')
  const before = alerts().length
  await save()
  await waitFor(() => expect(screen.queryByText('API DETAIL')).toBeNull())
  expect(before).toBeLessThanOrEqual(1)
  expect(alerts()).toHaveLength(1)
  expect(screen.queryByText(/^Check the grams/)).toBeNull()
})

test('the cost line reads the exact gram text', async () => {
  renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Sir Jack')
  await typeIn('Sir Jack', '2')
  await userEvent.type(costField(), '17000')

  expect(await screen.findByText('It comes to $ 8.500 per gram')).toBeInTheDocument()
})

test('the cost line is worded per kilo for a kilogram Product', async () => {
  renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Flour')
  await typeIn('Flour', '2')
  await userEvent.type(costField(), '24000')

  expect(await screen.findByText('It comes to $ 12.000 per kilo')).toBeInTheDocument()
})

test('the cost line rounds to a 2-decimal Money format', async () => {
  renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open', money: { symbol: '$', decimals: 2 } })
  await pick('Sir Jack')
  await typeIn('Sir Jack', '3')
  await userEvent.type(costField(), '10')

  expect(await screen.findByText(/^It comes to \$.3,33 per gram$/)).toBeInTheDocument()
})

test('no cost line for a tiny cost or for a refused quantity', async () => {
  renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  await pick('Sir Jack')
  const field = await typeIn('Sir Jack', '3000')
  await userEvent.type(costField(), '1')
  expect(screen.queryByText(/^It comes to/)).toBeNull()

  await userEvent.clear(costField())
  await userEvent.type(costField(), '17000')
  await userEvent.clear(field)
  await userEvent.type(field, '-2')
  expect(screen.queryByText(/^It comes to/)).toBeNull()
})

test('the name is Quantity while the Product is pending', async () => {
  renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open', held: ['products'] })

  expect(await screen.findByRole('textbox', { name: 'Quantity' })).toBeInTheDocument()
})

test('the caption is the Unit\'s plural, or Quantity with no Unit', async () => {
  renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host: 'open' })
  const none = await screen.findByRole('textbox', { name: 'Quantity' })
  expect(none.closest('label')).toBeNull()
  const caption = screen.getByText('Quantity')
  expect(caption.tagName).toBe('SPAN')
  expect(caption.closest('label')).toBeNull()

  await pick('Eggs')
  await readyQuantity('Eggs')
  expect(screen.getByText('Units')).toBeInTheDocument()
})

test('aria-busy is on the content area and on the form while the Unit loads, and on neither after', async () => {
  const harness = renderStockForm({
    products: PRODUCTS,
    archived: [],
    stock: STOCK,
    host: 'sheet',
    initial: entry(),
    held: ['products'],
  })
  const form = await waitFor(() => {
    const found = document.querySelector('form')
    if (found === null) throw new Error('no form yet')
    return found
  })
  expect(form).toHaveAttribute('aria-busy', 'true')
  expect(harness.busyOwner()).not.toBeNull()

  harness.release('products')
  await readyQuantity('Flour')
  await waitFor(() => expect(harness.busyOwner()).toBeNull())
  expect(form).not.toHaveAttribute('aria-busy')
})

test.each<Host>(['open', 'sheet'])('%s: the fields come in the order Date, Product, Quantity, Origin, Total cost, Note', async (host) => {
  renderStockForm({ products: PRODUCTS, archived: [], stock: STOCK, host })
  const quantity = await screen.findByRole('textbox', { name: 'Quantity' })
  const date = screen.getByLabelText('Date')
  const product = screen.getByRole('button', { name: /^Product/ })
  const origin = screen.getByRole('group', { name: 'Origin' })
  const cost = costField()
  const note = screen.getByLabelText('Note')
  const ordered = [date, product, quantity, origin, cost, note]

  for (let index = 1; index < ordered.length; index += 1) {
    const before = ordered[index - 1]
    const after = ordered[index]
    if (before === undefined || after === undefined) throw new Error('a field is missing')
    expect(before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  }
})
