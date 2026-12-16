/**
 * The Bulk basis is a sum for each Unit, and a Product with no Unit never takes Bulk, at the screen's
 * seam: `NuevaVentaSheet` through the shared harness (Testing Library, `fetch` faked). Two Products at
 * List 14000, Bulk 13000 and a Bulk minimum of 1 g: one in gram, one whose answer carries no `unit`.
 */

import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { instanceText } from '../../i18n/instanceText'
import { aProduct } from '../../test/products'
import { renderNuevaVentaSheet } from './renderNuevaVentaSheet'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const PRICE = {
  id: 1,
  effective_from: '2026-09-01',
  list_price: 14000,
  bulk_price: 13000,
  bulk_minimum: 1,
  vip_price: null,
}

/** `unit: undefined` is dropped by the JSON the faked fetch answers with: the Product comes back with no `unit`. */
const NO_UNIT = Object.assign({}, aProduct({ id: 2, name: 'Sin unidad', current_price: PRICE }), { unit: undefined })
const PRODUCTS = [aProduct({ id: 1, name: 'En gramos', current_price: PRICE, unit: 'gram' }), NO_UNIT]

const dialog = () => screen.getByRole('dialog', { name: 'New sale' })

function rowOf(name: string): HTMLElement {
  const row = within(dialog()).getByText(name).closest('li')
  if (row === null) throw new Error(`the row of ${name} is missing`)
  return row
}

test('in the Product list the gram row shows Bulk and the row with no Unit shows List', async () => {
  renderNuevaVentaSheet({ productsOn: () => PRODUCTS })
  await screen.findByRole('heading', { name: 'Most sold' })
  expect(await within(dialog()).findByText('En gramos')).toBeInTheDocument()
  expect(within(rowOf('En gramos')).getByText(/13\.000/)).toBeInTheDocument()
  expect(within(rowOf('Sin unidad')).getByText(/14\.000/)).toBeInTheDocument()
  expect(within(rowOf('Sin unidad')).queryByText(/13\.000/)).toBeNull()
})

test('the draft line of the Product with no Unit still shows the existing refusal', async () => {
  renderNuevaVentaSheet({ productsOn: () => PRODUCTS, lines: [{ productId: 2, quantity: '1' }] })
  await screen.findByRole('heading', { name: /^In the sale/ })
  expect(await within(dialog()).findByText(instanceText('sales:newSale.lineProductGone'))).toBeInTheDocument()
})
