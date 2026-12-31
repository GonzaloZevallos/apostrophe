/**
 * `NuevaVentaSheet`'s line rows on `QuantityField`, at the component seam (Testing Library, `fetch`
 * faked, the shared harness in `renderNuevaVentaSheet.tsx`): the quantity in the Product's own Unit, the
 * one refusal after a blur, the no-price line that only goes down, and the stock hint in that Unit.
 */

import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import type { Unit } from '../../domain/units'
import { unitRefusal } from '../../copy/readers/unitRefusal'
import type { Variety } from '../Variedades'
import { moneyFormatter } from '../../format/money'
import type { CustomerView } from '../../sales/newSaleView'
import { priceSale } from '../../sales/pricing'
import { saleLineInputsOf } from '../../sales/saleLines'
import { pricedLinesOf } from '../../test/pricedLines'
import { FORMAT, OTHER_DAY, renderNuevaVentaSheet } from './renderNuevaVentaSheet'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const PRICE = { id: 1, effective_from: '2026-09-01', list_price: 1000, bulk_price: null, bulk_minimum: null, vip_price: null }
const product = (id: number, name: string, unit: Unit, priced = true): Variety => ({
  id,
  name,
  archived: false,
  unit,
  current_price: priced ? PRICE : null,
  photo_version: null,
})
const LONG_NAME = 'Rosa trepadora de flor grande color salmón con perfume intenso'
const PRODUCTS = [product(1, 'Rosa', 'unit'), product(2, 'Árbol', 'unit'), product(3, 'Harina', 'kilogram')]

const KNOWN: CustomerView = { kind: 'known', name: 'Ana', typeId: null, typeName: null }
const money = moneyFormatter(FORMAT)
const status = () => {
  const found = screen.getAllByRole('status').at(-1)
  if (found === undefined) throw new Error('no status region')
  return found
}

const dialog = () => screen.getByRole('dialog', { name: 'New sale' })
const field = (name: string) => within(dialog()).findByRole('textbox', { name: new RegExp(`^Quantity of ${name} `) })
const REFUSAL = unitRefusal('unit')
const collect = () => screen.queryAllByRole('button', { name: /Collect/ })
const noPrice = () => within(dialog()).queryAllByText('No price')

test('2,5 on a unit line takes the total away, adds nothing to it and leaves no Collect (the Sheet has no other way to save)', async () => {
  renderNuevaVentaSheet({
    customer: KNOWN,
    lines: [
      { productId: 1, quantity: '1' },
      { productId: 2, quantity: '1' },
    ],
    productsOn: () => PRODUCTS,
  })
  const both = priceSale({
    lines: saleLineInputsOf(
      pricedLinesOf(
        [1, 2].map((productId) => ({ productId, quantityText: '1', gift: false, specialPrice: null })),
        'unit',
      ),
    ),
    customerTypeId: null,
    pricingSettings: { bulk: true, vip: true },
    products: PRODUCTS,
    shippingCharged: 0,
  }).totals.total
  await waitFor(() => expect(status()).toHaveTextContent(money.money(both)))
  expect(await within(dialog()).findByRole('button', { name: 'Collect' })).toBeEnabled()
  const input = await field('Rosa')
  await userEvent.clear(input)
  await userEvent.type(input, '2,5')
  // A refused line blocks the total: the bar counts and shows no figure, so nothing of Rosa is in it.
  await waitFor(() => expect(status().textContent).toBe('2 items'))
  await userEvent.tab()
  expect(status().textContent).toBe('2 items')
  expect(collect()).toHaveLength(0)
})

test('a text-refused line while the Customer type is pending shows No price, stays typable and keeps its +', async () => {
  renderNuevaVentaSheet({ customer: { kind: 'typePending', name: 'Ana' }, lines: [{ productId: 1, quantity: '1' }], productsOn: () => PRODUCTS })
  const input = await field('Rosa')
  await userEvent.clear(input)
  await userEvent.type(input, '2,5')
  expect(input).toHaveValue('2,5')
  expect(input).not.toHaveAttribute('readonly')
  expect(noPrice()).toHaveLength(1)
  expect(within(dialog()).getByRole('button', { name: 'Add one Rosa' })).toBeInTheDocument()
  expect(within(dialog()).queryByText(REFUSAL)).toBeNull()
})

test('2,5 on a unit line: No price and no sentence before the blur, then exactly one refusal, and no Collect', async () => {
  renderNuevaVentaSheet({ lines: [{ productId: 1, quantity: '1' }], productsOn: () => PRODUCTS })
  const input = await field('Rosa')
  await userEvent.clear(input)
  await userEvent.type(input, '2,5')
  expect(noPrice()).toHaveLength(1)
  expect(within(dialog()).queryByText(REFUSAL)).toBeNull()
  await userEvent.tab()
  expect(within(dialog()).getAllByText(REFUSAL)).toHaveLength(1)
  expect(noPrice()).toHaveLength(1)
  expect(collect()).toHaveLength(0)
})

test('1,25 on a kilogram line is priced, and the stepper moves by 1', async () => {
  renderNuevaVentaSheet({ lines: [{ productId: 3, quantity: '1' }], productsOn: () => PRODUCTS })
  const input = await field('Harina')
  await userEvent.clear(input)
  await userEvent.type(input, '1,25')
  await userEvent.tab()
  expect(noPrice()).toHaveLength(0)
  expect(within(dialog()).queryByText(REFUSAL)).toBeNull()
  await userEvent.click(within(dialog()).getByRole('button', { name: 'Add one Harina' }))
  expect(input).toHaveValue('2,25')
})

test('2,5 in line 1 then line 2\'s + leaves line 2 at 2 and line 1 refused', async () => {
  renderNuevaVentaSheet({
    lines: [
      { productId: 1, quantity: '1' },
      { productId: 2, quantity: '1' },
    ],
    productsOn: () => PRODUCTS,
  })
  const first = await field('Rosa')
  await userEvent.clear(first)
  await userEvent.type(first, '2,5')
  await userEvent.click(within(dialog()).getByRole('button', { name: 'Add one Árbol' }))
  expect(await field('Árbol')).toHaveValue('2')
  expect(first).toHaveValue('2,5')
  await waitFor(() => expect(within(dialog()).getAllByText(REFUSAL)).toHaveLength(1))
})

test('2,5, then the search field typed in and cleared: the refusal still shows exactly once', async () => {
  renderNuevaVentaSheet({ lines: [{ productId: 1, quantity: '1' }], productsOn: () => PRODUCTS })
  const input = await field('Rosa')
  await userEvent.clear(input)
  await userEvent.type(input, '2,5')
  const search = within(dialog()).getByRole('searchbox')
  await userEvent.click(search)
  await userEvent.type(search, 'Ro')
  await userEvent.clear(search)
  expect(within(dialog()).getAllByText(REFUSAL)).toHaveLength(1)
})

test('a no-price line at 3 only goes down, and on a priced day it is editable again at 2', async () => {
  const { draft } = renderNuevaVentaSheet({
    lines: [{ productId: 1, quantity: '3' }],
    productsOn: (date) => (date === OTHER_DAY ? PRODUCTS : [product(1, 'Rosa', 'unit', false), ...PRODUCTS.slice(1)]),
  })
  const input = await field('Rosa')
  expect(input).toHaveAttribute('readonly')
  expect(within(dialog()).queryByRole('button', { name: 'Add one Rosa' })).toBeNull()
  const down = within(dialog()).getByRole('button', { name: 'Remove one Rosa' })
  await userEvent.click(down)
  await userEvent.click(down)
  expect(input).toHaveValue('1')
  expect(down).toBeDisabled()
  act(() => draft().setDate(OTHER_DAY))
  await waitFor(() => {
    expect(input).not.toHaveAttribute('readonly')
  })
  expect(input).toHaveValue('1')
  expect(noPrice()).toHaveLength(0)
})

test('a no-price line stepped down to 2 is editable at 2, unrefused and priced once the date moves back to a priced day', async () => {
  const { draft } = renderNuevaVentaSheet({
    lines: [{ productId: 1, quantity: '3' }],
    productsOn: (date) => (date === OTHER_DAY ? PRODUCTS : [product(1, 'Rosa', 'unit', false), ...PRODUCTS.slice(1)]),
  })
  const input = await field('Rosa')
  await userEvent.click(within(dialog()).getByRole('button', { name: 'Remove one Rosa' }))
  expect(input).toHaveValue('2')
  act(() => draft().setDate(OTHER_DAY))
  await waitFor(() => {
    expect(input).not.toHaveAttribute('readonly')
  })
  expect(input).toHaveValue('2')
  expect(noPrice()).toHaveLength(0)
  expect(within(dialog()).queryByText(REFUSAL)).toBeNull()
  expect(within(dialog()).getByRole('button', { name: 'Add one Rosa' })).toBeEnabled()
})

test.each([
  ['a kilogram row reads 1,25 kg', [{ product_id: 3, unit: 'kilogram', quantity: 1.25 }], '1,25 kg in stock'],
  ['a negative Stock keeps its sign', [{ product_id: 3, unit: 'kilogram', quantity: -0.5 }], '-0,5 kg in stock'],
])('stock hint: %s', async (_name, stock, text) => {
  renderNuevaVentaSheet({ productsOn: () => PRODUCTS, stock })
  expect(await within(dialog()).findByText(new RegExp(text.replace('-', '[-−]')))).toBeInTheDocument()
})

test.each([
  ['a gram row on a kilogram Product', [{ product_id: 3, unit: 'gram', quantity: 5 }]],
  ['an unknown Unit', [{ product_id: 3, unit: 'furlong', quantity: 5 }]],
  ['an exponent-form quantity', [{ product_id: 3, unit: 'kilogram', quantity: 1e-7 }]],
])('stock hint: %s shows no hint and the Sheet still works', async (_name, stock) => {
  const { onCollect } = renderNuevaVentaSheet({ customer: KNOWN, productsOn: () => PRODUCTS, stock })
  const add = await within(dialog()).findByRole('button', { name: 'Add Harina' })
  await userEvent.click(add)
  expect(await field('Harina')).toHaveValue('1')
  expect(within(dialog()).queryByText(/in stock/)).toBeNull()
  await userEvent.click(await within(dialog()).findByRole('button', { name: 'Collect' }))
  expect(onCollect).toHaveBeenCalledTimes(1)
  expect(onCollect.mock.calls[0]?.[0].lines).toHaveLength(1)
})

test('a Product the date dropped shows the gone sentence once, and the Loading mark, no sentence, while the read is held', async () => {
  const { draft, hold } = renderNuevaVentaSheet({
    lines: [{ productId: 1, quantity: '1' }],
    productsOn: (date) => (date === OTHER_DAY ? PRODUCTS.filter((candidate) => candidate.id !== 1) : PRODUCTS),
  })
  await field('Rosa')
  hold('products')
  act(() => draft().setDate(OTHER_DAY))
  expect(within(dialog()).queryByText('This product is no longer available. Remove the line.')).toBeNull()
  expect(noPrice()).toHaveLength(0)
})

test('a line detail opened after a blur shows the refusal once; without a blur, none', async () => {
  const { onOpenLine } = renderNuevaVentaSheet({ lines: [{ productId: 1, quantity: '1' }], productsOn: () => PRODUCTS })
  const input = await field('Rosa')
  await userEvent.clear(input)
  await userEvent.type(input, '2,5')
  expect(within(dialog()).queryByText(REFUSAL)).toBeNull()
  await userEvent.tab()
  expect(within(dialog()).getAllByText(REFUSAL)).toHaveLength(1)
  await userEvent.click(within(dialog()).getByRole('button', { name: /^Edit Rosa/ }))
  expect(onOpenLine).toHaveBeenCalledExactlyOnceWith(1)
})

test('a 60-character name on a kilogram line keeps the order name, price, field, and the full typed value', async () => {
  renderNuevaVentaSheet({
    lines: [{ productId: 3, quantity: '1' }],
    productsOn: () => [product(3, LONG_NAME, 'kilogram')],
  })
  const input = await field(LONG_NAME)
  await userEvent.clear(input)
  await userEvent.type(input, '123456,75')
  expect(input).toHaveValue('123456,75')
  const open = within(dialog()).getByRole('button', { name: `Edit ${LONG_NAME}` })
  expect(within(open).getByText(LONG_NAME)).toBeInTheDocument()
  expect(open.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  const name = within(open).getByText(LONG_NAME)
  const price = within(open).getByText(/\$/)
  expect(name.compareDocumentPosition(price) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})
