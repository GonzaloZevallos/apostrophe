/**
 * Create customer at level 1 over the register, and a resize with an entry open, at the plan's seam:
 * `NewSaleSheetHost` rendered at a width (`renderWithViewport`, `flipViewport`) with `fetch` faked.
 */

import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { flipViewport, renderWithViewport } from '../../test-viewport'
import {
  addLine,
  back,
  customerQuestion,
  depthOf,
  formDialog,
  type Harness,
  mountHost,
  nameField,
  openSearch,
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
const rosaRow = () => screen.getByRole('button', { name: 'Edit Rosa' })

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
    expect(screen.queryByRole('dialog')).toBeNull()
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
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(typeahead()).toHaveValue('Lu')
    expect(rosaRow()).toBeInTheDocument()
  })
})

describe('a resize with an entry open', () => {
  test('the customer search keeps the lines and stays open, Escape closes it, and no request is sent', async () => {
    const h = renderWithViewport('phone', () => mountHost())
    await addLine(h)
    await openSearch(h)
    flipViewport('computer')
    expect(screen.getByRole('dialog', { name: 'Choose a customer' })).toBeInTheDocument()
    expect(rosaRow()).toBeInTheDocument()
    expect(h.creates).toHaveLength(0)
    expect(h.saves).toHaveLength(0)
    await h.user.keyboard('{Escape}')
    await waitFor(() => expect(depthOf(h)).toBe(0))
    expect(saleQuestion()).toBeNull()
    expect(rosaRow()).toBeInTheDocument()
  })

  test('a typed Create on the computer survives a flip to the phone and asks the customer question', async () => {
    const h = mountComputer()
    await addLine(h)
    await createFromTypeahead(h, 'Lu')
    await h.user.type(nameField(), 'cía')
    flipViewport('phone')
    expect(nameField()).toHaveValue('Lucía')
    expect(depthOf(h)).toBe(1)
    expect(h.creates).toHaveLength(0)
    await h.user.keyboard('{Escape}')
    expect(await screen.findByText('Discard the customer?')).toBeInTheDocument()
    expect(saleQuestion()).toBeNull()
  })

  test('a Create opened on the phone and typed keeps its level-2 rules on the computer', async () => {
    const h = renderWithViewport('phone', () => mountHost())
    await addLine(h)
    const search = await openSearch(h)
    await h.user.type(within(search).getByRole('searchbox', { name: 'Search customers' }), 'Lu')
    await h.user.click(within(search).getByRole('button', { name: 'Create customer Lu' }))
    await screen.findByRole('dialog', { name: 'New customer' })
    await h.user.type(nameField(), 'cía')
    flipViewport('computer')
    expect(nameField()).toHaveValue('Lucía')
    expect(depthOf(h)).toBe(2)
    await h.user.keyboard('{Escape}')
    expect(await screen.findByText('Discard the customer?')).toBeInTheDocument()
    expect(saleQuestion()).toBeNull()
    await h.user.click(screen.getByRole('button', { name: 'No, keep entering' }))
    await h.user.click(saveButton())
    // Opened on the phone, it closes both entries on save, also after the flip.
    await waitFor(() => expect(depthOf(h)).toBe(0))
  })

  test('"Mar", Create, a flip to the phone and back, then Close: the typeahead shows "Mar"', async () => {
    const h = mountComputer()
    await createFromTypeahead(h, 'Mar')
    flipViewport('phone')
    flipViewport('computer')
    await screen.findByRole('dialog', { name: 'New customer' })
    await closeForm(h)
    await waitFor(() => expect(typeahead()).toHaveValue('Mar'))
  })
})
