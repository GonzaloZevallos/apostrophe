/**
 * Create customer inside `NewSaleSheetHost` (unrouted), at the plan's seam: Testing Library over a memory
 * data router with `fetch` faked. Prefill, the duplicate phone, and a save that returns to the sale.
 */

import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { SALE_NEW } from '../../routes'
import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  addLine,
  back,
  createFrom,
  customerQuestion,
  depthOf,
  formDialog,
  type Harness,
  json,
  mountHost,
  nameField,
  phoneField,
  sale,
  saleQuestion,
  saveButton,
} from '../../test/newSaleHost'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const PHONE_QUERY = '+598 99 123 456'
const countryField = () => within(formDialog()).findByRole('button', { name: /^Phone country/ })

describe('prefill', () => {
  test('a name query fills the name only, with no type chosen', async () => {
    const h = mountHost()
    await createFrom(h, 'Lucía')
    expect(nameField()).toHaveValue('Lucía')
    expect(phoneField()).toHaveValue('')
    expect(within(formDialog()).queryByRole('button', { name: /^Customer type/ })).toBeNull()
  })

  test('a +598 query fills the phone and locks Uruguay', async () => {
    const h = mountHost()
    await createFrom(h, PHONE_QUERY)
    expect(phoneField()).toHaveValue(PHONE_QUERY)
    expect(nameField()).toHaveValue('')
    await waitFor(async () => expect(await countryField()).toHaveTextContent('Uruguay (+598)'))
    expect(await countryField()).toHaveAttribute('aria-disabled', 'true')
  })
})

describe('a duplicate phone', () => {
  test('shows only the existing rejection, and after Close another Create shows none', async () => {
    const h = mountHost({ create: () => json(409, { detail: 'taken', code: 'customer.phone_taken' }) })
    await createFrom(h, PHONE_QUERY)
    // The Name field is required: a typed one makes the form dirty, so leaving it asks first.
    await h.user.type(nameField(), 'Nico')
    await h.user.click(saveButton())
    const rejection = await within(formDialog()).findByRole('alert')
    expect(rejection).toHaveTextContent('That phone number already belongs to another customer')
    expect(within(formDialog()).getAllByRole('alert')).toHaveLength(1)
    expect(phoneField()).toHaveValue(PHONE_QUERY)

    await h.user.click(within(formDialog()).getByRole('button', { name: 'Close' }))
    await h.user.click(await screen.findByRole('button', { name: 'Yes, discard it' }))
    await waitFor(() => expect(depthOf(h)).toBe(1))
    await h.user.clear(screen.getByRole('searchbox', { name: 'Search customers' }))
    await createFrom(h, 'Marta')
    expect(nameField()).toHaveValue('Marta')
    expect(within(formDialog()).queryByRole('alert')).toBeNull()
  })
})

describe('saving', () => {
  test('a typed save with lines gives no question and returns to the sale with the new name and the lines', async () => {
    const h = mountHost()
    await addLine(h)
    await createFrom(h, 'Lu')
    await h.user.type(nameField(), 'cía')
    await h.user.click(saveButton())
    await waitFor(() => expect(depthOf(h)).toBe(0))
    expect(await within(sale()).findByText('Lucía')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: /^Quantity of Rosa( |$)/ })).toBeInTheDocument()
    expect(customerQuestion()).toBeNull()
    expect(saleQuestion()).toBeNull()
    expect(h.creates).toHaveLength(1)
    expect(h.router.state.location.pathname).toBe(SALE_NEW)
  })

  test.each([
    ['Close', (h: Harness) => h.user.click(within(formDialog()).getByRole('button', { name: 'Close' }))],
    ['system back', (h: Harness) => back(h)],
  ] as const)('a save that lands after %s is ignored: no customer chosen, no second pop, no question', async (_name, leave) => {
    const h = mountHost({ holdCreate: true })
    await addLine(h)
    await createFrom(h, 'Lucía')
    await h.user.click(saveButton())
    await waitFor(() => expect(h.creates).toHaveLength(1))
    await leave(h)
    await waitFor(() => expect(depthOf(h)).toBe(1))
    expect(customerQuestion()).toBeNull()

    await act(async () =>
      h.answerCreate(json(201, { id: 77, name: 'Lucía', phone: null, phone_display: null, vip: false, customer_type_id: null })),
    )
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30))
    })
    expect(depthOf(h)).toBe(1)
    expect(screen.getByRole('dialog', { name: 'Choose a customer' })).toBeInTheDocument()
    expect(customerQuestion()).toBeNull()
    expect(within(sale()).queryByText('Lucía')).toBeNull()
    expect(screen.getByRole('textbox', { name: /^Quantity of Rosa( |$)/ })).toBeInTheDocument()
  })
})
