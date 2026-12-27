/**
 * Create customer at level 1 over the register, and a resize with an entry open, at the plan's seam:
 * `NewSaleSheetHost` rendered at a width (`renderWithViewport`, `flipViewport`) with `fetch` faked.
 */

import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { flipViewport, renderWithViewport } from '../../test-viewport'
import {
  addLine,
  back,
  customerQuestion,
  depthOf,
  formDialog,
  type Harness,
  json,
  mountHost,
  ANA,
  NEW_CUSTOMER,
  nameField,
  saleQuestion,
  saveButton,
} from '../../test/newSaleHost'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const mountComputer = (options: Parameters<typeof mountHost>[0] = {}): Harness =>
  renderWithViewport('computer', () => mountHost(options))

const typeahead = () => screen.getByRole('combobox', { name: 'Customer' })
const productsSearch = () => screen.getByRole('combobox', { name: 'Search products' })
// The whole line: its price and total sit beside the Edit button, whose name would hide them.
const rosaRow = () => {
  const found = screen.getAllByRole('listitem').find((item) => within(item).queryByRole('button', { name: 'Edit Rosa' }) !== null)
  if (found === undefined) throw new Error('no line for Rosa')
  return found
}

/** Types `query` in the register's Customer field and picks its Create option: the form opens at level 1. */
async function createFromTypeahead(h: Harness, query: string): Promise<void> {
  await h.user.click(typeahead())
  await h.user.type(typeahead(), query)
  await h.user.click(await screen.findByRole('option', { name: new RegExp(`^Create «${query}»`) }))
  await screen.findByRole('dialog', { name: 'New customer' })
  expect(depthOf(h)).toBe(1)
}

const closeForm = (h: Harness) => h.user.click(within(formDialog()).getByRole('button', { name: 'Close' }))

describe('an untouched form', () => {
  test.each([
    ['Close', (h: Harness) => closeForm(h)],
    ['Escape', (h: Harness) => h.user.keyboard('{Escape}')],
    ['back', (h: Harness) => back(h)],
  ])('closes at once on %s, with no question, keeping the lines and the register', async (_name, exit) => {
    const h = mountComputer()
    await addLine(h)
    await createFromTypeahead(h, 'Lu')
    await exit(h)
    await waitFor(() => expect(depthOf(h)).toBe(0))
    expect(customerQuestion()).toBeNull()
    expect(saleQuestion()).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(rosaRow()).toBeInTheDocument()
  })

  test('after Close the typeahead keeps its text and has focus', async () => {
    const h = mountComputer()
    await createFromTypeahead(h, 'Lu')
    await closeForm(h)
    await waitFor(() => expect(typeahead()).toHaveFocus())
    expect(typeahead()).toHaveValue('Lu')
  })
})

describe('covering and later reads', () => {
  test('the frame is inert while Create is open, and the form is outside it', async () => {
    const h = mountComputer()
    await createFromTypeahead(h, 'Lu')
    const frame = typeahead().closest('main') as HTMLElement
    expect(frame).toHaveAttribute('inert')
    expect(frame.contains(formDialog())).toBe(false)
    await closeForm(h)
    await waitFor(() => expect(frame).not.toHaveAttribute('inert'))
  })

  test('a typeahead pick keeps focus in its field and empties it', async () => {
    const h = mountComputer()
    await h.user.click(typeahead())
    await h.user.click(await screen.findByRole('option', { name: /^Ana/ }))
    expect(typeahead()).toHaveValue('')
    expect(typeahead()).toHaveFocus()
  })

  test('after a save, a later focus and "Mar" send exactly one customers read, which lists the new Customer', async () => {
    const MARTA = { ...NEW_CUSTOMER, name: 'Marta' }
    const reads: string[] = []
    const h = mountComputer({
      serve: (url, init) => {
        if (url.startsWith('/customers') && init?.method !== 'POST') {
          reads.push(url)
          return json(200, [ANA, MARTA])
        }
        return undefined
      },
    })
    await createFromTypeahead(h, 'Lu')
    await h.user.type(nameField(), 'cía')
    await h.user.click(saveButton())
    await waitFor(() => expect(depthOf(h)).toBe(0))
    await waitFor(() => expect(productsSearch()).toHaveFocus())
    const before = reads.length
    await h.user.click(typeahead())
    await h.user.type(typeahead(), 'Mar')
    await waitFor(() => expect(reads.length).toBeGreaterThan(before))
    await act(async () => new Promise((resolve) => setTimeout(resolve, 60)))
    expect(reads.length - before).toBe(1)
    expect(await screen.findByRole('option', { name: /^Marta/ })).toBeInTheDocument()
  })

  test('a flip with the date row open draws it closed, with the date and shipping unchanged', async () => {
    const h = mountComputer()
    await addLine(h)
    const region = () => within(screen.getByRole('region', { name: 'Sale in progress' }))
    const row = () => region().getByRole('button', { name: /^Date/ })
    await h.user.click(row())
    expect(row()).toHaveAttribute('aria-expanded', 'true')
    fireEvent.change(region().getByLabelText('Date'), { target: { value: '2026-10-01' } })
    await h.user.clear(region().getByLabelText('Shipping charged'))
    await h.user.type(region().getByLabelText('Shipping charged'), '150')
    flipViewport('phone')
    flipViewport('computer')
    expect(row()).toHaveAttribute('aria-expanded', 'false')
    expect(rosaRow()).toBeInTheDocument()
    await h.user.click(row())
    expect(region().getByLabelText('Date')).toHaveValue('2026-10-01')
    expect(region().getByLabelText('Shipping charged')).toHaveDisplayValue('150')
  })

  test('a Create save re-prices row, line total and bar total with the Customer types switch on, and shows the note', async () => {
    const entry = (list: number, typePrice: number) => ({
      id: 1,
      effective_from: '2026-09-01',
      list_price: list,
      bulk_price: null,
      bulk_minimum: null,
      vip_price: null,
      type_prices: [{ customer_type_id: 7, price: typePrice }],
    })
    const products = [{ id: 1, name: 'Rosa', archived: false, unit: 'gram', current_price: entry(1000, 800) }]
    const h = mountComputer({
      create: () => json(201, { ...NEW_CUSTOMER, customer_type_id: 7 }),
      serve: (url, init) => {
        if (url === '/pricing-settings') return json(200, { is_bulk_pricing: true, is_vip_customers: true })
        if (url.startsWith('/api/products')) return json(200, products)
        if (url === '/api/customer-types') return json(200, [{ id: 7, name: 'Regulars', icon: 'star', is_vip: false }])
        if (url.startsWith('/customers') && init?.method !== 'POST') return json(200, [ANA])
        return undefined
      },
    })
    await addLine(h)
    expect(rosaRow()).toHaveTextContent(/1\.?000/)
    await createFromTypeahead(h, 'Lu')
    await h.user.type(nameField(), 'cía')
    await h.user.click(saveButton())
    await waitFor(() => expect(depthOf(h)).toBe(0))
    const panel = within(screen.getByRole('region', { name: 'Sale in progress' }))
    expect(await panel.findByText('Prices for Regulars applied')).toBeInTheDocument()
    expect(rosaRow()).toHaveTextContent(/800/)
    expect(rosaRow()).not.toHaveTextContent(/1\.?000/)
    expect(screen.getByRole('region', { name: 'Sale in progress' })).toHaveTextContent(/1 item · .*800/)
    expect(screen.getByRole('region', { name: 'Sale in progress' })).not.toHaveTextContent(/1\.?000/)
  })
})

describe('a typed form', () => {
  test('asks "Discard the customer?" once and never "Discard the sale?"; either answer keeps the lines', async () => {
    const h = mountComputer()
    await addLine(h)
    await createFromTypeahead(h, 'Lu')
    await h.user.type(nameField(), 'cía')
    await closeForm(h)
    expect(await screen.findByText('Discard the customer?')).toBeInTheDocument()
    expect(saleQuestion()).toBeNull()
    await h.user.click(screen.getByRole('button', { name: 'No, keep entering' }))
    await waitFor(() => expect(customerQuestion()).toBeNull())
    expect(nameField()).toHaveValue('Lucía')
    expect(rosaRow()).toBeInTheDocument()
    await closeForm(h)
    await h.user.click(await screen.findByRole('button', { name: 'Yes, discard it' }))
    await waitFor(() => expect(depthOf(h)).toBe(0))
    expect(saleQuestion()).toBeNull()
    expect(rosaRow()).toBeInTheDocument()
  })

  test('a save chooses the Customer, closes one entry, keeps the register, empties the typeahead and focuses the Products search', async () => {
    const h = mountComputer()
    await addLine(h)
    await createFromTypeahead(h, 'Lu')
    await h.user.type(nameField(), 'cía')
    await h.user.click(saveButton())
    await waitFor(() => expect(depthOf(h)).toBe(0))
    expect(h.creates).toHaveLength(1)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(typeahead()).toHaveValue('')
    await waitFor(() => expect(productsSearch()).toHaveFocus())
    // The new Customer (id 77) is the sale's: Collect sends it.
    await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
    await screen.findByRole('dialog', { name: /^The sale/ })
    await h.user.click(await screen.findByRole('button', { name: /^How they pay/ }))
    await h.user.click(screen.queryByRole('option', { name: 'Cash' }) ?? (await screen.findByRole('button', { name: 'Cash' })))
    await h.user.click(within(screen.getByRole('dialog', { name: /^The sale/ })).getByRole('button', { name: /^Collect/ }))
    await waitFor(() => expect(h.saves).toHaveLength(1))
    expect(h.saves[0]).toMatchObject({ customer_id: 77 })
  })

  test('a save that lands after the form was left is ignored', async () => {
    const h = mountComputer({ holdCreate: true })
    await addLine(h)
    await createFromTypeahead(h, 'Lu')
    await h.user.type(nameField(), 'cía')
    await h.user.click(saveButton())
    await waitFor(() => expect(h.creates).toHaveLength(1))
    await back(h)
    const discard = await screen.findByRole('button', { name: 'Yes, discard it' })
    await h.user.click(discard)
    await waitFor(() => expect(depthOf(h)).toBe(0))
    await act(async () => h.answerCreate(new Response(JSON.stringify({ id: 77, name: 'Lucía' }), { status: 201 })))
    expect(depthOf(h)).toBe(0)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(typeahead()).toHaveValue('Lu')
    expect(rosaRow()).toBeInTheDocument()
  })
})
