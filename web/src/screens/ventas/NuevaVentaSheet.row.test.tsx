/**
 * `NuevaVentaSheet`'s Customer row at the component seam (Testing Library, `fetch` faked, the shared
 * harness in `renderNuevaVentaSheet.tsx`): the name, the price line beneath it, the Loading marks, the
 * failed reads and Change.
 */

import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import type { CustomerView } from '../../sales/newSaleView'
import { renderNuevaVentaSheet, type SheetCase } from './renderNuevaVentaSheet'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const dialog = () => screen.getByRole('dialog', { name: 'New sale' })
/** Resolves once the Products read is in, so the price line has its settings. */
const listed = () => screen.findByRole('heading', { name: 'Most sold' })
/** The row's text column: the compact Loading mark is its one `aria-hidden` element (no role, no text). */
const columnOf = (name: string): HTMLElement => {
  const column = within(dialog()).getByText(name).parentElement
  if (column === null) throw new Error('the name has no column')
  return column
}
const KNOWN_NO_TYPE: CustomerView = { kind: 'known', name: 'Ana', typeId: null, typeName: null }
const KNOWN_TYPED: CustomerView = { kind: 'known', name: 'Ana', typeId: 7, typeName: 'Mayorista' }

test('with no customer the row says so and shows List prices', async () => {
  renderNuevaVentaSheet({ customer: { kind: 'none' } })
  expect(within(dialog()).getByText('No customer')).toBeInTheDocument()
  expect(await within(dialog()).findByText('List prices')).toBeInTheDocument()
})

test('a Customer with no type shows the name and List prices', async () => {
  renderNuevaVentaSheet({ customer: KNOWN_NO_TYPE })
  expect(within(dialog()).getByText('Ana')).toBeInTheDocument()
  expect(await within(dialog()).findByText('List prices')).toBeInTheDocument()
  expect(within(dialog()).queryByText('No customer')).toBeNull()
})

test('a Customer with a type shows Prices for that type', async () => {
  renderNuevaVentaSheet({ customer: KNOWN_TYPED })
  expect(await within(dialog()).findByText('Prices for Mayorista')).toBeInTheDocument()
  expect(within(dialog()).queryByText('List prices')).toBeNull()
})

test('with the Customer types switch off a typed Customer shows List prices', async () => {
  renderNuevaVentaSheet({ customer: KNOWN_TYPED, vip: false })
  expect(await within(dialog()).findByText('List prices')).toBeInTheDocument()
  expect(within(dialog()).queryByText(/Prices for/)).toBeNull()
})

test('while the settings are pending the price line is only the Loading mark', async () => {
  renderNuevaVentaSheet({ customer: KNOWN_TYPED, held: ['settings'] })
  expect(within(dialog()).getByText('Ana')).toBeInTheDocument()
  const text = dialog().textContent ?? ''
  expect(text).not.toMatch(/List prices|Prices for/)
  expect(columnOf('Ana').querySelectorAll('[aria-hidden="true"]')).toHaveLength(1)
})

test('while the name is pending the Loading mark takes its place and no price line shows', async () => {
  renderNuevaVentaSheet({ customer: { kind: 'namePending' } })
  await listed()
  expect(within(dialog()).queryByText('No customer')).toBeNull()
  expect(within(dialog()).queryByText(/List prices|Prices for/)).toBeNull()
  expect(within(dialog()).getByRole('button', { name: 'Change' })).toBeInTheDocument()
  const row = within(dialog()).getByRole('button', { name: 'Change' }).parentElement
  // One mark in the name's place and one for the price line.
  expect(row?.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2)
})

test('while the type is pending the name shows and the price line is the Loading mark', async () => {
  renderNuevaVentaSheet({ customer: { kind: 'typePending', name: 'Ana' } })
  await listed()
  expect(within(dialog()).getByText('Ana')).toBeInTheDocument()
  expect(within(dialog()).queryByText(/List prices|Prices for/)).toBeNull()
  expect(columnOf('Ana').querySelectorAll('[aria-hidden="true"]')).toHaveLength(1)
})

test.each<[string, SheetCase]>([
  ['a failed Customer read that has a name', { customer: { kind: 'failed', name: 'Ana', cause: 'server' } }],
  ['a network failed Customer read', { customer: { kind: 'failed', name: 'Ana', cause: 'network' } }],
  ['a failed Products read', { customer: KNOWN_TYPED, broken: ['products'] }],
  ['a failed Pricing settings read', { customer: KNOWN_TYPED, broken: ['settings'] }],
])('%s shows no price line and no figure', async (_name, spec) => {
  renderNuevaVentaSheet(spec)
  await waitFor(() => expect(within(dialog()).getByRole('button', { name: 'Change' })).toBeInTheDocument())
  // Let every read settle before looking for what must not be there.
  await waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalledTimes(4))
  await new Promise((resolve) => setTimeout(resolve, 50))
  const text = dialog().textContent ?? ''
  expect(text).not.toMatch(/List prices|Prices for/)
  expect(text).not.toContain('$')
})

test('a failed Customer read shows the name it has and Change', async () => {
  renderNuevaVentaSheet({ customer: { kind: 'failed', name: 'Ana', cause: 'server' } })
  expect(within(dialog()).getByText('Ana')).toBeInTheDocument()
  expect(within(dialog()).getByRole('button', { name: 'Change' })).toBeInTheDocument()
})

test('a 60-character name keeps its full accessible name', async () => {
  const name = 'Margarita de los Ángeles Fernández de la Vega y Montenegro X'
  expect(name).toHaveLength(60)
  renderNuevaVentaSheet({ customer: { kind: 'known', name, typeId: null, typeName: null } })
  expect(within(dialog()).getByText(name)).toBeInTheDocument()
  await listed()
})

test('Change reads Change with no customer too, and raises onChangeCustomer', async () => {
  const { onChangeCustomer } = renderNuevaVentaSheet({ customer: { kind: 'none' } })
  await userEvent.click(within(dialog()).getByRole('button', { name: 'Change' }))
  expect(onChangeCustomer).toHaveBeenCalledTimes(1)
})

test('Close raises onClose with no dialog of its own', async () => {
  const { onClose } = renderNuevaVentaSheet({ customer: KNOWN_NO_TYPE, lines: [{ productId: 1, quantity: '2' }] })
  await userEvent.click(within(dialog()).getByRole('button', { name: 'Close' }))
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
})

describe('the failed Customer types notice', () => {
  const rowOfCustomer = (): HTMLElement => {
    const row = within(dialog()).getByRole('button', { name: 'Change' }).parentElement
    if (row === null) throw new Error('Change has no row')
    return row
  }

  test.each<['network' | 'server', 'status' | 'alert', string]>([
    ['network', 'status', "You're offline"],
    ['server', 'alert', 'Something went wrong. Try again.'],
  ])('a %s failure draws its notice right after the Customer row, before the product search', async (cause, role, text) => {
    renderNuevaVentaSheet({ customer: { kind: 'failed', name: 'Ana', cause } })
    await listed()
    const notice = within(dialog()).getByText(text).closest('[role]')
    expect(notice).toHaveAttribute('role', role)
    expect(rowOfCustomer().nextElementSibling).toBe(notice)
    expect(notice?.nextElementSibling?.contains(within(dialog()).getByRole('searchbox', { name: 'Search products' }))).toBe(true)
    expect(within(dialog()).getAllByText(text)).toHaveLength(1)
    expect(within(dialog()).queryByText(cause === 'network' ? 'Something went wrong. Try again.' : "You're offline")).toBeNull()
  })

  test.each<[string, SheetCase]>([
    ['a typed Customer', { customer: KNOWN_TYPED }],
    ['a pending type', { customer: { kind: 'typePending', name: 'Ana' } }],
    ['No customer', { customer: { kind: 'none' } }],
  ])('%s draws no notice', async (_name, spec) => {
    renderNuevaVentaSheet(spec)
    await listed()
    expect(within(dialog()).queryByText("You're offline")).toBeNull()
    expect(within(dialog()).queryByText('Something went wrong. Try again.')).toBeNull()
  })

  test('while the Products list loads there is no Customer notice yet', async () => {
    renderNuevaVentaSheet({ customer: { kind: 'failed', name: 'Ana', cause: 'server' }, held: ['products'] })
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(within(dialog()).queryByText('Something went wrong. Try again.')).toBeNull()
  })

  test('a failed Products list shows its own notice and the Customer row adds none', async () => {
    renderNuevaVentaSheet({ customer: { kind: 'failed', name: 'Ana', cause: 'server' }, broken: ['products'] })
    expect(await within(dialog()).findByText('Something went wrong. Try again.')).toBeInTheDocument()
    // What follows the Customer row is the Products block, whose own notice is the one shown.
    expect(rowOfCustomer().nextElementSibling).toContainElement(within(dialog()).getByRole('searchbox', { name: 'Search products' }))
    expect(within(dialog()).getAllByText('Something went wrong. Try again.')).toHaveLength(1)
  })
})
