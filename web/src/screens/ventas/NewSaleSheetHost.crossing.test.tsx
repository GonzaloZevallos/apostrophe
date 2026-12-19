/**
 * Crossing 900 px with a stacked form open, at the plan's seam: `NewSaleSheetHost` under `<StrictMode>`,
 * rendered at a width (`renderWithViewport`) and turned with `flipViewport`, `fetch` faked, observed through
 * the screen and the router's sheet depth. Every stacked form closes back to the sale, once per crossing,
 * with no question; Collect holds the crossing while it saves.
 */

import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { SALE_NEW } from '../../routes'
import type { Viewport } from '../../routes'
import { flipViewport, renderWithViewport } from '../../test-viewport'
import {
  addLine,
  createFrom,
  customerQuestion,
  depthOf,
  formDialog,
  type Harness,
  json,
  mountHost,
  NEW_CUSTOMER,
  nameField,
  openSearch,
  saleQuestion,
  saveButton,
} from '../../test/newSaleHost'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

type Options = Parameters<typeof mountHost>[0]

const mountAt = (viewport: Viewport, options: Options = {}): Harness =>
  renderWithViewport(viewport, () => mountHost({ ...options, strict: true }))

const other = (viewport: Viewport): Viewport => (viewport === 'phone' ? 'computer' : 'phone')

const OTHER_DAY = '2026-10-01'
const NOTE = 'Leave at the door'
const typeahead = () => screen.getByRole('combobox', { name: 'Customer' })
const collectDialog = () => screen.findByRole('dialog', { name: /^The sale/ })

/**
 * The Sale in progress on either layout after a crossing: nothing stacked is left, the line is there, and
 * Collect, which draws the Customer, the date and the note on both layouts, reads them back as `prepare`
 * set them. Reading them opens and closes Collect, which is why this runs last.
 */
async function expectSale(h: Harness): Promise<void> {
  expect(h.router.state.location.pathname).toBe(SALE_NEW)
  expect(depthOf(h)).toBe(0)
  expect(screen.getByRole('button', { name: 'Edit Rosa' })).toBeInTheDocument()
  expect(saleQuestion()).toBeNull()
  expect(customerQuestion()).toBeNull()
  expect(screen.queryByRole('dialog', { name: /^(Choose a customer|New customer|The sale|Rosa)/ })).toBeNull()
  const dialog = await openCollect(h)
  expect(within(dialog).getByText('Ana')).toBeInTheDocument()
  const row = within(dialog).getByRole('button', { name: /^Date, shipping and note/ })
  if (row.getAttribute('aria-expanded') !== 'true') await h.user.click(row)
  expect(within(dialog).getByLabelText('Date')).toHaveValue(OTHER_DAY)
  expect(within(dialog).getByLabelText('Note')).toHaveValue(NOTE)
  await h.user.click(within(dialog).getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(depthOf(h)).toBe(0))
}

/** A line, Ana as the Customer, a date and a note (set in Collect, where both layouts have them). */
async function prepare(h: Harness, viewport: Viewport): Promise<void> {
  await addLine(h)
  if (viewport === 'phone') {
    const search = await openSearch(h)
    await h.user.click(await within(search).findByRole('button', { name: /Ana/ }))
    await waitFor(() => expect(depthOf(h)).toBe(0))
  } else {
    await h.user.click(typeahead())
    await h.user.click(await screen.findByRole('option', { name: /^Ana/ }))
  }
  const dialog = await openCollect(h)
  await h.user.click(within(dialog).getByRole('button', { name: /^Date, shipping and note/ }))
  fireEvent.change(within(dialog).getByLabelText('Date'), { target: { value: OTHER_DAY } })
  await h.user.type(within(dialog).getByLabelText('Note'), NOTE)
  await h.user.click(within(dialog).getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(depthOf(h)).toBe(0))
}

/** Types `query` in the register's Customer field and picks its Create option: the form opens at level 1. */
async function createFromTypeahead(h: Harness, query: string): Promise<void> {
  await h.user.click(typeahead())
  await h.user.clear(typeahead())
  await h.user.type(typeahead(), query)
  await h.user.click(await screen.findByRole('option', { name: new RegExp(`^Create «${query}»`) }))
  await screen.findByRole('dialog', { name: 'New customer' })
  expect(depthOf(h)).toBe(1)
}

/** Opens Create customer on the layout the test is in, `typed` or not. */
async function openCreate(h: Harness, viewport: Viewport, typed: boolean): Promise<void> {
  if (viewport === 'phone') await createFrom(h, 'Lu')
  else await createFromTypeahead(h, 'Lu')
  if (typed) await h.user.type(nameField(), 'cía')
}

const closeForm = (h: Harness) => h.user.click(within(formDialog()).getByRole('button', { name: 'Close' }))

async function openCollect(h: Harness): Promise<HTMLElement> {
  await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
  return collectDialog()
}

async function payCash(h: Harness): Promise<void> {
  await h.user.click(await screen.findByRole('button', { name: /^How they pay/ }))
  await h.user.click(screen.queryByRole('option', { name: 'Cash' }) ?? (await screen.findByRole('button', { name: 'Cash' })))
}

/** The location changes the router makes while `run` runs and for a moment after it. */
async function navigations(h: Harness, run: () => void): Promise<number> {
  let count = 0
  let last = h.router.state.location
  const stop = h.router.subscribe((state) => {
    if (state.location === last) return
    last = state.location
    count += 1
  })
  run()
  await act(async () => new Promise((resolve) => setTimeout(resolve, 30)))
  stop()
  return count
}

describe('each stacked form at a crossing', () => {
  const forms: [string, Viewport, (h: Harness, from: Viewport) => Promise<void>][] = [
    ['the customer search', 'phone', async (h) => void (await openSearch(h))],
    ['an untyped Create customer', 'phone', (h, from) => openCreate(h, from, false)],
    ['a typed Create customer', 'phone', (h, from) => openCreate(h, from, true)],
    ['an untyped Create customer', 'computer', (h, from) => openCreate(h, from, false)],
    ['a typed Create customer', 'computer', (h, from) => openCreate(h, from, true)],
    ['Collect', 'phone', async (h) => void (await openCollect(h))],
    ['Collect', 'computer', async (h) => void (await openCollect(h))],
    [
      'the line detail',
      'phone',
      async (h) => {
        await h.user.click(screen.getByRole('button', { name: 'Edit Rosa' }))
        await screen.findByRole('dialog', { name: 'Rosa' })
      },
    ],
    [
      'the line detail',
      'computer',
      async (h) => {
        await h.user.click(screen.getByRole('button', { name: 'Edit Rosa' }))
        await screen.findByRole('dialog', { name: 'Rosa' })
      },
    ],
  ]

  test.each(forms)('%s opened on the %s closes, with the sale intact and no question', async (_name, from, open) => {
    const h = mountAt(from)
    await prepare(h, from)
    await open(h, from)
    expect(depthOf(h)).toBeGreaterThan(0)
    flipViewport(other(from))
    await waitFor(() => expect(depthOf(h)).toBe(0))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^(Choose a customer|New customer|The sale|Rosa)/ })).toBeNull())
    await expectSale(h)
    expect(h.creates).toHaveLength(0)
    expect(h.saves).toHaveLength(0)
  })

  test('the line detail drops a changed, unconfirmed quantity', async () => {
    const h = mountAt('phone')
    await addLine(h)
    await h.user.click(screen.getByRole('button', { name: 'Edit Rosa' }))
    const detail = await screen.findByRole('dialog', { name: 'Rosa' })
    const quantity = within(detail).getByRole('textbox', { name: /^Quantity/ })
    await h.user.clear(quantity)
    await h.user.type(quantity, '7')
    flipViewport('computer')
    await waitFor(() => expect(depthOf(h)).toBe(0))
    expect(screen.getByRole('button', { name: 'Edit Rosa' })).not.toHaveTextContent(/\b7\b/)
    flipViewport('phone')
    expect(screen.getByRole('textbox', { name: /^Quantity of Rosa( |$)/ })).toHaveValue('1')
  })
})

describe('one crossing from any depth', () => {
  test('Collect with its method Selector open (depth 2) returns to depth 0 in one crossing', async () => {
    for (const from of ['phone'] as const) {
      const h = mountAt(from)
      await addLine(h)
      await openCollect(h)
      await h.user.click(await screen.findByRole('button', { name: /^How they pay/ }))
      await waitFor(() => expect(depthOf(h)).toBe(2))
      flipViewport(other(from))
      await waitFor(() => expect(depthOf(h)).toBe(0))
      expect(h.router.state.location.pathname).toBe(SALE_NEW)
      expect(saleQuestion()).toBeNull()
      cleanup()
    }
  })

  test('a crossing at depth 0 issues no navigation, there and back', async () => {
    const h = mountAt('phone')
    await addLine(h)
    const changes = await navigations(h, () => {
      flipViewport('computer')
      flipViewport('phone')
    })
    expect(changes).toBe(0)
    expect(depthOf(h)).toBe(0)
    expect(h.router.state.location.pathname).toBe(SALE_NEW)
    expect(saleQuestion()).toBeNull()
  })

  test('crossing there and back closes the form again on the second crossing', async () => {
    const h = mountAt('phone')
    await addLine(h)
    await openCollect(h)
    flipViewport('computer')
    await waitFor(() => expect(depthOf(h)).toBe(0))
    await openCollect(h)
    expect(depthOf(h)).toBe(1)
    flipViewport('phone')
    await waitFor(() => expect(depthOf(h)).toBe(0))
    expect(screen.queryByRole('dialog', { name: /^The sale/ })).toBeNull()
    await openCollect(h)
    flipViewport('computer')
    await waitFor(() => expect(depthOf(h)).toBe(0))
  })

  test('a Close after a crossing still asks "Discard the customer?" for a typed form', async () => {
    const h = mountAt('phone')
    await addLine(h)
    await createFrom(h, 'Lu')
    flipViewport('computer')
    await waitFor(() => expect(depthOf(h)).toBe(0))
    flipViewport('phone')
    await createFrom(h, 'Lu')
    await h.user.type(nameField(), 'cía')
    await closeForm(h)
    expect(await screen.findByText('Discard the customer?')).toBeInTheDocument()
    expect(depthOf(h)).toBe(2)
    expect(saleQuestion()).toBeNull()
  })
})

describe('Collect while it saves', () => {
  test('a crossing leaves it open; when the save fails Close works and a later crossing closes a reopened Collect', async () => {
    const posts: ((response: Response) => void)[] = []
    const h = mountAt('phone', {
      serve: (url, init) =>
        url === '/sales' && init?.method === 'POST'
          ? new Promise<Response>((resolve) => posts.push(resolve))
          : undefined,
    })
    await addLine(h)
    const dialog = await openCollect(h)
    await payCash(h)
    await h.user.click(within(dialog).getByRole('button', { name: /^Collect/ }))
    await waitFor(() => expect(posts).toHaveLength(1))
    const changes = await navigations(h, () => flipViewport('computer'))
    expect(changes).toBe(0)
    expect(depthOf(h)).toBe(1)
    expect(screen.getByRole('dialog', { name: /^The sale/ })).toBeInTheDocument()

    await act(async () => posts[0]?.(json(500, {})))
    expect(await within(screen.getByRole('dialog', { name: /^The sale/ })).findByText(/The sale was not saved/)).toBeInTheDocument()
    expect(depthOf(h)).toBe(1)
    await h.user.click(within(screen.getByRole('dialog', { name: /^The sale/ })).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(depthOf(h)).toBe(0))

    await openCollect(h)
    expect(depthOf(h)).toBe(1)
    flipViewport('phone')
    await waitFor(() => expect(depthOf(h)).toBe(0))
    expect(screen.queryByRole('dialog', { name: /^The sale/ })).toBeNull()
  })
})

describe('"Discard the customer?" showing at the crossing', () => {
  test.each<Viewport>(['phone', 'computer'])('on the %s it is gone, the depth is 0 and no dialog is left over the sale', async (from) => {
    const h = mountAt(from)
    await addLine(h)
    await openCreate(h, from, true)
    await closeForm(h)
    expect(await screen.findByText('Discard the customer?')).toBeInTheDocument()
    flipViewport(other(from))
    await waitFor(() => expect(depthOf(h)).toBe(0))
    await waitFor(() => expect(customerQuestion()).toBeNull())
    expect(saleQuestion()).toBeNull()
    expect(screen.queryByRole('button', { name: 'Yes, discard it' })).toBeNull()
    expect(screen.queryByRole('dialog', { name: /^(Choose a customer|New customer)/ })).toBeNull()
    expect(h.router.state.location.pathname).toBe(SALE_NEW)
    // The blocker is free: a later Close of the sale asks only its own question.
    expect(screen.getByRole('button', { name: 'Edit Rosa' })).toBeInTheDocument()
  })
})

describe('a Create save cut off by a crossing', () => {
  /** `POST /customers` answers held, each one answerable on its own. */
  function heldCreates() {
    const answers: ((response: Response) => void)[] = []
    return {
      answers,
      serve: (url: string, init?: RequestInit) =>
        url === '/customers' && init?.method === 'POST'
          ? new Promise<Response>((resolve) => answers.push(resolve))
          : undefined,
    }
  }

  test('does not choose the Customer when it lands, and Escape still closes a newly opened search', async () => {
    const held = heldCreates()
    const h = mountAt('phone', { serve: held.serve })
    await addLine(h)
    await createFrom(h, 'Lu')
    await h.user.type(nameField(), 'cía')
    await h.user.click(saveButton())
    await waitFor(() => expect(held.answers).toHaveLength(1))
    flipViewport('computer')
    await waitFor(() => expect(depthOf(h)).toBe(0))
    await act(async () => held.answers[0]?.(json(201, NEW_CUSTOMER)))
    expect(depthOf(h)).toBe(0)
    expect(screen.queryByText('Lucía')).toBeNull()
    flipViewport('phone')
    await openSearch(h)
    await h.user.keyboard('{Escape}')
    await waitFor(() => expect(depthOf(h)).toBe(0))
    expect(screen.queryByText('Lucía')).toBeNull()
  })

  test('a stale finally does not release a newer save: Escape does nothing until the new request lands', async () => {
    const held = heldCreates()
    const h = mountAt('computer', { serve: held.serve })
    await addLine(h)
    await createFromTypeahead(h, 'Lu')
    await h.user.type(nameField(), 'cía')
    await h.user.click(saveButton())
    await waitFor(() => expect(held.answers).toHaveLength(1))
    flipViewport('phone')
    await waitFor(() => expect(depthOf(h)).toBe(0))
    flipViewport('computer')

    await createFromTypeahead(h, 'Ma')
    await h.user.type(nameField(), 'ría')
    await h.user.click(saveButton())
    await waitFor(() => expect(held.answers).toHaveLength(2))
    await act(async () => held.answers[0]?.(json(201, { ...NEW_CUSTOMER, id: 78, name: 'Lucía' })))
    await h.user.keyboard('{Escape}')
    expect(depthOf(h)).toBe(1)
    expect(formDialog()).toBeInTheDocument()

    await act(async () => held.answers[1]?.(json(201, { ...NEW_CUSTOMER, id: 79, name: 'María' })))
    await waitFor(() => expect(depthOf(h)).toBe(0))
    expect(screen.queryByRole('dialog', { name: 'New customer' })).toBeNull()
    expect(screen.queryByText('Lucía')).toBeNull()
  })
})

describe('what a crossing does not touch', () => {
  test('a crossing out of the computer Create customer does not focus the Customer typeahead', async () => {
    const h = mountAt('computer')
    await createFromTypeahead(h, 'Lu')
    flipViewport('phone')
    await waitFor(() => expect(depthOf(h)).toBe(0))
    flipViewport('computer')
    await act(async () => new Promise((resolve) => setTimeout(resolve, 30)))
    expect(typeahead()).not.toHaveFocus()
  })

  test('"Mar", Create and a flip to the phone and back: the typeahead still shows "Mar"', async () => {
    const h = mountAt('computer')
    await createFromTypeahead(h, 'Mar')
    flipViewport('phone')
    await waitFor(() => expect(depthOf(h)).toBe(0))
    flipViewport('computer')
    await waitFor(() => expect(typeahead()).toHaveValue('Mar'))
  })
})
