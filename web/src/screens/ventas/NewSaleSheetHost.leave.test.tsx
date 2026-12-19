/**
 * Leaving Create customer inside `NewSaleSheetHost` (unrouted), at the plan's seam: the one guard's
 * question, Escape by layer, and crossing 900 px. Testing Library over a memory data router, `fetch` faked.
 */

import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { SALE_NEW } from '../../routes'
import { flipViewport, stubViewport } from '../../test-viewport'
import {
  addLine,
  back,
  createFrom,
  customerQuestion,
  depthOf,
  formDialog,
  mountHost,
  nameField,
  saleQuestion,
} from '../../test/newSaleHost'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const rosa = () => screen.getByRole('textbox', { name: /^Quantity of Rosa( |$)/ })

describe('an untyped or only-prefilled form', () => {
  test('Create, then back, closes at once with no question', async () => {
    const h = mountHost()
    await createFrom(h, 'Lucía')
    await back(h)
    await waitFor(() => expect(depthOf(h)).toBe(1))
    expect(customerQuestion()).toBeNull()
    expect(saleQuestion()).toBeNull()
  })

  test('closes at once with Close even with lines in the sale', async () => {
    const h = mountHost()
    await addLine(h)
    await createFrom(h, 'Lucía')
    await h.user.click(within(formDialog()).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(depthOf(h)).toBe(1))
    expect(customerQuestion()).toBeNull()
    expect(saleQuestion()).toBeNull()
    expect(rosa()).toBeInTheDocument()
  })
})

describe('a typed form', () => {
  test('asks "Discard the customer?" once; both answers keep the lines', async () => {
    const h = mountHost()
    await addLine(h)
    await createFrom(h, 'Lu')
    await h.user.type(nameField(), 'cía')
    await h.user.click(within(formDialog()).getByRole('button', { name: 'Close' }))
    expect(await screen.findByText('Discard the customer?')).toBeInTheDocument()
    expect(screen.getAllByText('Discard the customer?')).toHaveLength(1)
    expect(saleQuestion()).toBeNull()
    expect(depthOf(h)).toBe(2)

    await h.user.click(screen.getByRole('button', { name: 'No, keep entering' }))
    await waitFor(() => expect(customerQuestion()).toBeNull())
    expect(depthOf(h)).toBe(2)
    expect(nameField()).toHaveValue('Lucía')
    expect(rosa()).toBeInTheDocument()

    await back(h)
    expect(await screen.findByText('Discard the customer?')).toBeInTheDocument()
    await h.user.click(screen.getByRole('button', { name: 'Yes, discard it' }))
    await waitFor(() => expect(depthOf(h)).toBe(1))
    await waitFor(() => expect(customerQuestion()).toBeNull())
    expect(screen.getByRole('dialog', { name: 'Choose a customer' })).toBeInTheDocument()
    expect(rosa()).toBeInTheDocument()
  })
})

describe('Escape', () => {
  test('in a typed form it asks, and Escape answers "No"', async () => {
    const h = mountHost()
    await createFrom(h, 'Lu')
    await h.user.type(nameField(), 'cía')
    await h.user.keyboard('{Escape}')
    expect(await screen.findByText('Discard the customer?')).toBeInTheDocument()
    await h.user.keyboard('{Escape}')
    await waitFor(() => expect(customerQuestion()).toBeNull())
    expect(depthOf(h)).toBe(2)
    expect(nameField()).toHaveValue('Lucía')
  })

  test('in an untyped form it goes back to the search, and in the search back to the sale', async () => {
    const h = mountHost()
    await addLine(h)
    await createFrom(h, 'Lucía')
    await h.user.keyboard('{Escape}')
    await waitFor(() => expect(depthOf(h)).toBe(1))
    await waitFor(() => expect(customerQuestion()).toBeNull())
    expect(screen.getByRole('dialog', { name: 'Choose a customer' })).toBeInTheDocument()
    await h.user.keyboard('{Escape}')
    await waitFor(() => expect(depthOf(h)).toBe(0))
    expect(screen.queryByRole('dialog', { name: 'Choose a customer' })).toBeNull()
    expect(saleQuestion()).toBeNull()
    expect(h.router.state.location.pathname).toBe(SALE_NEW)
    expect(rosa()).toBeInTheDocument()
  })

  test('with the Phone country list open it pops exactly one level', async () => {
    const h = mountHost()
    await createFrom(h, 'Lucía')
    await h.user.click(await within(formDialog()).findByRole('button', { name: /^Phone country/ }))
    await screen.findByRole('button', { name: /^Uruguay/ })
    expect(depthOf(h)).toBe(3)
    await h.user.keyboard('{Escape}')
    await waitFor(() => expect(depthOf(h)).toBe(2))
    expect(formDialog()).toBeInTheDocument()
  })
})

describe('crossing 900 px', () => {
  test('keeps the typed name and the lines', async () => {
    stubViewport('phone')
    const h = mountHost()
    await addLine(h)
    await createFrom(h, 'Lu')
    await h.user.type(nameField(), 'cía')
    flipViewport('computer')
    expect(nameField()).toHaveValue('Lucía')
    expect(depthOf(h)).toBe(2)
    // The register draws no quantity field: the line is its row button.
    expect(screen.getByRole('button', { name: 'Edit Rosa' })).toBeInTheDocument()
    flipViewport('phone')
    expect(rosa()).toBeInTheDocument()
    expect(nameField()).toHaveValue('Lucía')
    expect(customerQuestion()).toBeNull()
  })
})
