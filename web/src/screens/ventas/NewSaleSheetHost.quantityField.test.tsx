/**
 * The line detail of a line the row's `QuantityField` refused, and of a very long name, at the host's
 * seam (Testing Library over `test/newSaleHost.tsx`, `fetch` faked). The detail is mounted only by the
 * host, so `renderNuevaVentaSheet` cannot open it.
 */

import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { unitRefusal } from '../../copy/readers/unitRefusal'
import { mountHost } from '../../test/newSaleHost'
import type { Variety } from '../Variedades'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const PRICE = { id: 1, effective_from: '2026-09-01', list_price: 1000, bulk_price: null, bulk_minimum: null, vip_price: null }
const LONG_NAME = 'Rosa trepadora de flor grande color salmón con perfume intenso'.slice(0, 60)
const product = (name: string, unit: Variety['unit']): Variety => ({ id: 1, name, archived: false, unit, current_price: PRICE, photo_version: null })

test('after a blur on 2,5 the line detail shows the same sentence once, and the row keeps its own', async () => {
  const h = mountHost({ productsOn: () => [product('Rosa', 'unit')] })
  await h.user.click(await screen.findByRole('button', { name: 'Add Rosa' }))
  const input = await screen.findByRole('textbox', { name: /^Quantity of Rosa / })
  await h.user.clear(input)
  await h.user.type(input, '2,5')
  await h.user.tab()
  expect(screen.getAllByText(unitRefusal('unit'))).toHaveLength(1)
  await h.user.click(screen.getByRole('button', { name: 'Edit Rosa' }))
  const detail = await screen.findByRole('dialog', { name: 'Rosa' })
  expect(within(detail).getAllByText(unitRefusal('unit'))).toHaveLength(1)
})

test('the detail of a 60-character name shows the whole name in its title', async () => {
  expect(LONG_NAME).toHaveLength(60)
  const h = mountHost({ productsOn: () => [product(LONG_NAME, 'kilogram')] })
  await h.user.click(await screen.findByRole('button', { name: `Add ${LONG_NAME}` }))
  await h.user.click(await screen.findByRole('button', { name: `Edit ${LONG_NAME}` }))
  const detail = await screen.findByRole('dialog', { name: LONG_NAME })
  expect(within(detail).getByText(LONG_NAME)).toBeInTheDocument()
})
