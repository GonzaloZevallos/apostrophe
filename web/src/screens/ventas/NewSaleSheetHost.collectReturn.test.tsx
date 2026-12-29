/**
 * The trip from Collect to the Customer search and back on the phone (`docs/product/owes-it.md`; the
 * computer's is in `NewSaleSheetHost.register.test.tsx`), at the plan's
 * seam: `NewSaleSheetHost` under `<StrictMode>`, `fetch` faked, observed through the screen, the router's
 * sheet depth and the requests sent.
 */

import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { SALES_TEXT } from '../../copy/sales'
import { formatDateShort } from '../../format/dates'
import { flipViewport, renderWithViewport } from '../../test-viewport'
import { addLine, ANA, chooseMethod, depthOf, type Harness, json, mountHost, openSearch, sale, saleQuestion } from '../../test/newSaleHost'
import { PRODUCTS } from './renderNuevaVentaSheet'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

type Options = Parameters<typeof mountHost>[0]

const mountPhone = (options: Options = {}): Harness => renderWithViewport('phone', () => mountHost({ ...options, strict: true }))

const OWING_LINE = 'Owing needs a customer. Pick one, or choose how they pay.'

const collectDialog = () => screen.findByRole('dialog', { name: /^The sale/ })
const noCollect = () => expect(screen.queryByRole('dialog', { name: /^The sale/ })).toBeNull()
const search = () => screen.findByRole('dialog', { name: 'Choose a customer' })

/** A line, Collect with "Owes it", and "Choose a customer" tapped: the search is the one Sheet over the sale. */
async function goChoose(h: Harness): Promise<HTMLElement> {
  await h.user.click(within(await collectDialog()).getByRole('button', { name: 'Choose a customer' }))
  const found = await search()
  noCollect()
  expect(depthOf(h)).toBe(1)
  return found
}

async function owing(h: Harness): Promise<void> {
  await addLine(h)
  await chooseMethod(h, 'Owes it')
  await waitFor(() => expect(depthOf(h)).toBe(1))
}

/** Collect again, with "Owes it" still chosen, as the one Sheet over the sale. */
async function collectAgain(h: Harness): Promise<HTMLElement> {
  const dialog = await collectDialog()
  await waitFor(() => expect(depthOf(h)).toBe(1))
  expect(screen.queryByRole('dialog', { name: 'Choose a customer' })).toBeNull()
  expect(within(dialog).getByRole('button', { name: /^How they pay/ })).toHaveTextContent('Owes it')
  expect(saleQuestion()).toBeNull()
  return dialog
}

describe('the trip ends with a Customer', () => {
  test('after a pick Collect is back with "Owes it" and the Customer, nothing is re-entered and only the tap saves', async () => {
    const h = mountPhone()
    await owing(h)
    const first = await collectDialog()
    await h.user.click(within(first).getByRole('button', { name: /^Date, shipping and note/ }))
    await h.user.type(within(first).getByLabelText('Shipping charged'), '30')
    await h.user.type(within(first).getByLabelText('Note'), 'Ring twice')

    const found = await goChoose(h)
    await h.user.click(await within(found).findByRole('button', { name: /Ana/ }))

    const dialog = await collectAgain(h)
    expect(within(dialog).getByText('Ana')).toBeInTheDocument()
    expect(within(dialog).queryByText(OWING_LINE)).toBeNull()
    expect(h.saves).toEqual([])
    await h.user.click(within(dialog).getByRole('button', { name: /^Collect/ }))
    await waitFor(() => expect(h.saves).toHaveLength(1))
    expect(h.saves[0]).toMatchObject({ customer_id: 5, shipping_charged: 30, note: 'Ring twice', lines: [{ product_id: 1 }] })
  })

  test('after a saved Create customer Collect is back naming the new Customer', async () => {
    const h = mountPhone()
    await owing(h)
    const found = await goChoose(h)
    await h.user.type(within(found).getByRole('searchbox', { name: 'Search customers' }), 'Lucía')
    await h.user.click(within(found).getByRole('button', { name: 'Create customer Lucía' }))
    const form = await screen.findByRole('dialog', { name: 'New customer' })
    await h.user.click(within(form).getByRole('button', { name: 'Save' }))

    const dialog = await collectAgain(h)
    expect(within(dialog).getByText('Lucía')).toBeInTheDocument()
    expect(h.creates).toHaveLength(1)
    expect(h.saves).toEqual([])
  })

  test('Create customer closed unsaved goes back to the search, and a pick from there still returns to Collect', async () => {
    const h = mountPhone()
    await owing(h)
    const found = await goChoose(h)
    await h.user.type(within(found).getByRole('searchbox', { name: 'Search customers' }), 'An')
    await h.user.click(within(found).getByRole('button', { name: 'Create customer An' }))
    const form = await screen.findByRole('dialog', { name: 'New customer' })
    await h.user.click(within(form).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(depthOf(h)).toBe(1))
    noCollect()

    await h.user.click(await within(await search()).findByRole('button', { name: /Ana/ }))
    expect(within(await collectAgain(h)).getByText('Ana')).toBeInTheDocument()
  })
})

describe('"Discard the customer?" over a typed Create customer form keeps the trip', () => {
  /** The trip as far as a typed Create customer form that was asked to close: the question is up. */
  async function askToDiscard(h: Harness): Promise<HTMLElement> {
    await owing(h)
    const found = await goChoose(h)
    await h.user.type(within(found).getByRole('searchbox', { name: 'Search customers' }), 'Lu')
    await h.user.click(within(found).getByRole('button', { name: 'Create customer Lu' }))
    const form = await screen.findByRole('dialog', { name: 'New customer' })
    await h.user.type(within(form).getByLabelText('Name'), 'cía')
    await h.user.click(within(form).getByRole('button', { name: 'Close' }))
    await screen.findByText('Discard the customer?')
    return form
  }

  test('"Yes, discard it", then a pick in the search: Collect is back with "Owes it" and the Customer', async () => {
    const h = mountPhone()
    await askToDiscard(h)
    await h.user.click(screen.getByRole('button', { name: 'Yes, discard it' }))
    await waitFor(() => expect(depthOf(h)).toBe(1))
    const found = await search()
    // The search kept the typed query: cleared, it offers Ana again.
    await h.user.clear(within(found).getByRole('searchbox', { name: 'Search customers' }))
    await h.user.click(await within(found).findByRole('button', { name: /Ana/ }))

    expect(within(await collectAgain(h)).getByText('Ana')).toBeInTheDocument()
    expect(h.creates).toEqual([])
  })

  test('"No, keep entering", then Save: Collect is back naming the new Customer', async () => {
    const h = mountPhone()
    const form = await askToDiscard(h)
    await h.user.click(screen.getByRole('button', { name: 'No, keep entering' }))
    await waitFor(() => expect(screen.queryByText('Discard the customer?')).toBeNull())
    await h.user.click(within(form).getByRole('button', { name: 'Save' }))

    expect(within(await collectAgain(h)).getByText('Lucía')).toBeInTheDocument()
    expect(h.saves).toEqual([])
  })
})

describe('the trip ends without a Customer', () => {
  const ways: [string, (h: Harness, found: HTMLElement) => Promise<unknown>][] = [
    ['Close', (h, found) => h.user.click(within(found).getByRole('button', { name: 'Close' }))],
    ['the system back', (h) => h.router.navigate(-1)],
    ['Escape', (h) => h.user.keyboard('{Escape}')],
    ['"No customer"', (h, found) => h.user.click(within(found).getByRole('button', { name: 'Continue without a customer' }))],
  ]

  test.each(ways)('%s returns to Collect with "Owes it", the line and the link', async (_name, leave) => {
    const h = mountPhone()
    await owing(h)
    await leave(h, await goChoose(h))

    const dialog = await collectAgain(h)
    expect(within(dialog).getByText(OWING_LINE)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Choose a customer' })).toBeInTheDocument()
    expect(h.saves).toEqual([])
  })

  test('the Collect it reopens closes back to the sale and stays closed', async () => {
    const h = mountPhone()
    await owing(h)
    await h.user.click(within(await goChoose(h)).getByRole('button', { name: 'Close' }))
    await h.user.click(within(await collectAgain(h)).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(depthOf(h)).toBe(0))
    noCollect()
  })
})

/** Ana with a Customer type: her total is known only once the types are read. The test answers that read. */
function typedAna(): { options: Options; answerTypes: (response: Response) => Promise<void> } {
  let answer: (response: Response) => void = () => undefined
  const serve: NonNullable<NonNullable<Options>['serve']> = (url, init) => {
    if (url === '/pricing-settings') return json(200, { is_bulk_pricing: true, is_vip_customers: true })
    if (url === '/api/customer-types') return new Promise<Response>((resolve) => (answer = resolve))
    if (url.startsWith('/customers') && init?.method !== 'POST') return json(200, [{ ...ANA, customer_type_id: 3 }])
    return undefined
  }
  return { options: { serve }, answerTypes: (response) => act(async () => answer(response)) }
}

const GOLD = () => json(200, [{ id: 3, name: 'Gold', icon: 'star', is_vip: false }])

/** Long enough for the task that would open a Sheet, and for a pop or push to land. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)))

async function pickAnaAndWait(h: Harness): Promise<void> {
  await owing(h)
  await h.user.click(await within(await goChoose(h)).findByRole('button', { name: /Ana/ }))
  await waitFor(() => expect(depthOf(h)).toBe(0))
  await settle()
  noCollect()
}

/** The sale stays as it is: nothing opened over it. */
async function staysInSale(h: Harness): Promise<void> {
  await settle()
  noCollect()
  expect(depthOf(h)).toBe(0)
}

/** "Owes it" is still the choice when the seller opens Collect by hand. */
async function owesItByHand(h: Harness): Promise<void> {
  await h.user.click(await within(sale()).findByRole('button', { name: 'Collect' }))
  expect(within(await collectDialog()).getByRole('button', { name: /^How they pay/ })).toHaveTextContent('Owes it')
}

describe('while the Customer type is read', () => {
  test('New sale shows its loading mark, and Collect opens when the total is known', async () => {
    const { options, answerTypes } = typedAna()
    const h = mountPhone(options)
    await pickAnaAndWait(h)
    expect(within(sale()).queryByRole('button', { name: 'Collect' })).toBeNull()
    expect(within(sale()).getByText('1 item')).toBeInTheDocument()

    await answerTypes(GOLD())
    expect(within(await collectAgain(h)).getByText('Ana')).toBeInTheDocument()
  })

  test('a failed read leaves the seller in New sale with the notice and "Owes it", and a later retry opens nothing', async () => {
    const { options, answerTypes } = typedAna()
    const h = mountPhone(options)
    await pickAnaAndWait(h)

    await answerTypes(json(500, {}))
    expect(await within(sale()).findByRole('alert')).toHaveTextContent('Something went wrong')
    await staysInSale(h)

    // Choosing Ana again retries the read; the trip is over, so Collect waits for the seller's tap.
    const found = await openSearch(h)
    await h.user.click(await within(found).findByRole('button', { name: /Ana/ }))
    await answerTypes(GOLD())
    await within(sale()).findByRole('button', { name: 'Collect' })
    await staysInSale(h)
    await owesItByHand(h)
  })

  const meanwhile: [string, (h: Harness) => Promise<unknown>][] = [
    ['changes a quantity', (h) => h.user.type(within(sale()).getByRole('textbox', { name: /^Quantity of Rosa / }), '2')],
    [
      'opens a line and closes it',
      async (h) => {
        await h.user.click(within(sale()).getByRole('button', { name: 'Edit Rosa' }))
        const line = await screen.findByRole('dialog', { name: /^Rosa/ })
        await h.user.click(within(line).getByRole('button', { name: 'Close' }))
      },
    ],
    [
      'opens the Customer search and closes it',
      async (h) => h.user.click(within(await openSearch(h)).getByRole('button', { name: 'Close' })),
    ],
  ]

  test.each(meanwhile)('a seller who %s meanwhile gets no Collect by surprise', async (_what, run) => {
    const { options, answerTypes } = typedAna()
    const h = mountPhone(options)
    await pickAnaAndWait(h)

    await run(h)
    await waitFor(() => expect(depthOf(h)).toBe(0))
    await answerTypes(GOLD())
    await within(sale()).findByRole('button', { name: 'Collect' })
    await staysInSale(h)
  })

  test('a question about leaving New sale drops the reopening', async () => {
    const { options, answerTypes } = typedAna()
    const h = mountPhone(options)
    await pickAnaAndWait(h)

    await act(async () => h.router.navigate(-1))
    await screen.findByText('Discard the sale?')
    await h.user.click(screen.getByRole('button', { name: 'No, keep entering' }))
    await answerTypes(GOLD())
    await within(sale()).findByRole('button', { name: 'Collect' })
    await staysInSale(h)
  })

  test('crossing to computer width drops the reopening and keeps "Owes it"', async () => {
    const { options, answerTypes } = typedAna()
    const h = mountPhone(options)
    await pickAnaAndWait(h)

    flipViewport('computer')
    await answerTypes(GOLD())
    await screen.findByRole('button', { name: 'Collect' })
    await staysInSale(h)
    await h.user.click(screen.getByRole('button', { name: 'Collect' }))
    const dialog = await collectDialog()
    expect(within(dialog).getByRole('button', { name: /^How they pay/ })).toHaveTextContent('Owes it')
  })
})

describe('what is not the trip', () => {
  test('crossing to computer width from the search lands in the sale, and Collect does not reopen', async () => {
    const h = mountPhone()
    await owing(h)
    await goChoose(h)

    flipViewport('computer')
    await waitFor(() => expect(depthOf(h)).toBe(0))
    await staysInSale(h)
  })

  test('changing the Customer from New sale never opens Collect', async () => {
    const h = mountPhone()
    await owing(h)
    await h.user.click(within(await collectDialog()).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(depthOf(h)).toBe(0))

    const found = await openSearch(h)
    await h.user.click(await within(found).findByRole('button', { name: /Ana/ }))
    await waitFor(() => expect(depthOf(h)).toBe(0))
    await staysInSale(h)
  })
})

describe('the total stays missing until the seller fixes something', () => {
  const UNPRICED_DAY = '2026-09-01'
  const DEARER_DAY = '2026-09-02'

  /** Rosa has no price on `UNPRICED_DAY` and twice today's on `DEARER_DAY`. */
  const productsOn: NonNullable<Options>['productsOn'] = (date) =>
    PRODUCTS.map((product) => {
      if (product.id !== 1 || product.current_price === null) return product
      if (date === UNPRICED_DAY) return { ...product, current_price: null }
      if (date === DEARER_DAY) return { ...product, current_price: { ...product.current_price, list_price: product.current_price.list_price * 2 } }
      return product
    })

  async function fields(h: Harness): Promise<HTMLElement> {
    const dialog = await collectDialog()
    await h.user.click(within(dialog).getByRole('button', { name: /^Date, shipping and note/ }))
    return dialog
  }

  const causes: [string, (h: Harness) => Promise<unknown>, RegExp][] = [
    [
      'a line has no price on the date',
      async (h) => fireEvent.change(within(await fields(h)).getByLabelText('Date'), { target: { value: UNPRICED_DAY } }),
      /^Rosa has no price on /,
    ],
    [
      'the shipping is refused',
      async (h) => h.user.type(within(await fields(h)).getByLabelText('Shipping charged'), '-5'),
      new RegExp(SALES_TEXT.shippingNotNegative),
    ],
  ]

  async function reopensWithoutTotal(h: Harness, said: RegExp): Promise<HTMLElement> {
    const dialog = await collectAgain(h)
    await h.user.click(within(dialog).getByRole('button', { name: /^Date, shipping and note/ }))
    expect(await within(dialog).findByText(said)).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Date')).toBeEnabled()
    expect(within(dialog).getByLabelText('Shipping charged')).toBeEnabled()
    await h.user.click(within(dialog).getByRole('button', { name: /^Collect/ }))
    await settle()
    expect(h.saves).toEqual([])
    return dialog
  }

  test.each(causes)('Collect reopens with no total when %s', async (_why, cause, said) => {
    const h = mountPhone({ productsOn })
    await owing(h)
    await cause(h)
    await h.user.click(await within(await goChoose(h)).findByRole('button', { name: /Ana/ }))
    await reopensWithoutTotal(h, said)
  })

  test.each(causes)('it reopens too when the Customer type read failed and %s, naming the Customer and what to fix', async (_why, cause, said) => {
    const { options, answerTypes } = typedAna()
    const h = mountPhone({ ...options, productsOn })
    await owing(h)
    await cause(h)
    await h.user.click(await within(await goChoose(h)).findByRole('button', { name: /Ana/ }))
    await waitFor(() => expect(depthOf(h)).toBe(0))
    await staysInSale(h)

    await answerTypes(json(500, {}))
    const dialog = await reopensWithoutTotal(h, said)
    expect(within(dialog).getByText('Ana')).toBeInTheDocument()
  })

  test("it reopens when the date has no price for the line and that date's settings read failed", async () => {
    let settingsFail = false
    const h = mountPhone({
      productsOn,
      serve: (url) => (url === '/pricing-settings' && settingsFail ? json(500, {}) : undefined),
    })
    await owing(h)
    const dialog = await fields(h)
    settingsFail = true
    fireEvent.change(within(dialog).getByLabelText('Date'), { target: { value: UNPRICED_DAY } })
    expect(await within(dialog).findByText(/^Rosa has no price on /)).toBeInTheDocument()
    await h.user.click(await within(await goChoose(h)).findByRole('button', { name: /Ana/ }))
    await reopensWithoutTotal(h, /^Rosa has no price on /)
  })

  test('the reopened Collect compares new totals with the date and total from before the trip', async () => {
    const h = mountPhone({ productsOn })
    await owing(h)
    const first = await fields(h)
    const button = () => within(screen.getByRole('dialog', { name: /^The sale/ })).getByRole('button', { name: /^Collect/ })
    const before = button().textContent
    const date = within(first).getByLabelText('Date') as HTMLInputElement
    const today = date.value
    fireEvent.change(date, { target: { value: UNPRICED_DAY } })
    await h.user.click(await within(await goChoose(h)).findByRole('button', { name: /Ana/ }))

    const dialog = await reopensWithoutTotal(h, /^Rosa has no price on /)
    fireEvent.change(within(dialog).getByLabelText('Date'), { target: { value: DEARER_DAY } })
    expect(await within(dialog).findByText(SALES_TEXT.repriceNote(formatDateShort(DEARER_DAY)))).toBeInTheDocument()

    // Back to the day before the trip: nothing differs from what Collect was open with then.
    fireEvent.change(within(dialog).getByLabelText('Date'), { target: { value: today } })
    await waitFor(() => expect(button().textContent).toBe(before))
    expect(within(dialog).queryByText(/^Prices updated for /)).toBeNull()
  })
})
