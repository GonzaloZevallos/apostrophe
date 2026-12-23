/**
 * `NewSaleSheetHost` choosing the register by width, at the plan's seam: Testing Library over a memory data
 * router with `fetch` faked, widths only from `test-viewport.ts`. Layout, Collect, the line detail, Escape
 * and the inert covering.
 */

import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { SALE_NEW } from '../../routes'
import { saleBodyOf } from '../../sales/saleBody'
import { newSaveKey } from '../../sales/saveKey'
import { flipViewport, renderWithViewport } from '../../test-viewport'
import { TODAY } from './renderNuevaVentaSheet'
import { addLine, ANA, depthOf, type Harness, json, mountHost, sale, saleQuestion } from '../../test/newSaleHost'

vi.mock('../../sales/saveKey')

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const mountComputer = (options: Parameters<typeof mountHost>[0] = {}): Harness =>
  renderWithViewport('computer', () => mountHost(options))

const register = () => screen.getByRole('region', { name: 'Sale in progress' })
const frame = () => register().closest('main') as HTMLElement
const dialogs = () => screen.queryAllByRole('dialog')
const typeahead = () => screen.getByRole('combobox', { name: 'Customer' })

async function chooseCustomer(h: Harness, name: string): Promise<void> {
  await h.user.click(typeahead())
  await h.user.type(typeahead(), name)
  await h.user.click(await screen.findByRole('option', { name: new RegExp(`^${name}`) }))
}

/** Opens Collect and picks Cash, the dialog it answers in. */
async function openCollectPaying(h: Harness): Promise<HTMLElement> {
  await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
  const dialog = await screen.findByRole('dialog', { name: /^The sale/ })
  await h.user.click(await screen.findByRole('button', { name: /^How they pay/ }))
  const cash = screen.queryByRole('option', { name: 'Cash' }) ?? (await screen.findByRole('button', { name: 'Cash' }))
  await h.user.click(cash)
  return dialog
}

describe('layout', () => {
  test('the register at computer width, the Sheet at phone width', async () => {
    mountComputer()
    expect(await screen.findByRole('group', { name: 'Products' })).toBeInTheDocument()
    expect(dialogs()).toHaveLength(0)
    cleanup()
    renderWithViewport('phone', () => mountHost())
    expect(await screen.findByRole('dialog', { name: 'New sale' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Products' })).toBeNull()
  })

  test('a two-Product sale shows no dialog until Collect, then exactly one', async () => {
    const h = mountComputer()
    await addLine(h)
    await h.user.click(await screen.findByRole('button', { name: 'Add Árbol' }))
    await chooseCustomer(h, 'Ana')
    expect(dialogs()).toHaveLength(0)
    await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
    expect(await screen.findAllByRole('dialog')).toHaveLength(1)
  })
})

describe('Collect', () => {
  test('a refused save keeps the lines; the retry sends exactly one sale, with no Received or Change', async () => {
    let refuse = true
    const h = mountComputer({
      serve: (url, init) => (url === '/sales' && init?.method === 'POST' && refuse ? json(500, {}) : undefined),
    })
    await addLine(h)
    await chooseCustomer(h, 'Ana')
    const dialog = await openCollectPaying(h)
    await h.user.click(within(dialog).getByRole('button', { name: /^Collect/ }))
    expect(await within(dialog).findByText(/The sale was not saved/)).toBeInTheDocument()
    expect(h.saves).toHaveLength(0)
    refuse = false
    await h.user.click(within(dialog).getByRole('button', { name: /^Collect/ }))
    await waitFor(() => expect(h.saves).toHaveLength(1))
    expect(h.saves[0]).toEqual(
      saleBodyOf({
        date: TODAY,
        customerId: 5,
        shippingCharged: 0,
        note: '',
        payment: { kind: 'paid', payment_method_id: 1 },
        saveKey: newSaveKey(),
        lines: [{ productId: 1, quantity: '1', gift: false, specialPrice: null }],
      }),
    )
    expect(JSON.stringify(h.saves[0])).not.toMatch(/received|change/i)
  })

  test('a network failure keeps Collect open with the Offline notice', async () => {
    const h = mountComputer({
      serve: (url, init) =>
        url === '/sales' && init?.method === 'POST' ? (Promise.reject(new TypeError('offline')) as never) : undefined,
    })
    await addLine(h)
    const dialog = await openCollectPaying(h)
    await h.user.click(within(dialog).getByRole('button', { name: /^Collect/ }))
    expect(await within(dialog).findByText("You're offline")).toBeInTheDocument()
    expect(within(dialog).queryByText(/The sale was not saved/)).toBeNull()
  })

  test('Owes it with no Customer says what is missing, and Collect sends nothing', async () => {
    const h = mountComputer()
    await addLine(h)
    await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
    const dialog = await screen.findByRole('dialog', { name: /^The sale/ })
    const method = () => within(dialog).getByRole('button', { name: /^How they pay/ })
    await waitFor(() => expect(method()).toBeEnabled())
    await h.user.click(method())
    await h.user.click(await screen.findByRole('option', { name: 'Owes it' }))
    expect(await within(dialog).findByText(/Owing needs a customer/)).toBeInTheDocument()
    await h.user.click(within(dialog).getByRole('button', { name: /^Collect/ }))
    expect(method()).toHaveFocus()
    expect(h.saves).toHaveLength(0)
  })
})

describe('the line detail', () => {
  test('opens on click, and closing it keeps every line and asks nothing', async () => {
    const h = mountComputer()
    await addLine(h)
    await h.user.click(await screen.findByRole('button', { name: 'Edit Rosa' }))
    const detail = await screen.findByRole('dialog', { name: 'Rosa' })
    await h.user.click(within(detail).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(dialogs()).toHaveLength(0))
    expect(screen.getByRole('button', { name: 'Edit Rosa' })).toBeInTheDocument()
    expect(saleQuestion()).toBeNull()
  })

  test('Remove line takes that line off the panel and leaves the other', async () => {
    const h = mountComputer()
    await addLine(h)
    await h.user.click(await screen.findByRole('button', { name: 'Add Árbol' }))
    const panel = within(register())
    expect(panel.getAllByRole('listitem')).toHaveLength(2)
    await h.user.click(panel.getByRole('button', { name: 'Edit Rosa' }))
    const detail = await screen.findByRole('dialog', { name: 'Rosa' })
    await h.user.click(within(detail).getByRole('button', { name: 'Remove line' }))
    await waitFor(() => expect(dialogs()).toHaveLength(0))
    expect(panel.queryByRole('button', { name: 'Edit Rosa' })).toBeNull()
    expect(panel.queryByRole('textbox', { name: /^Quantity of Rosa / })).toBeNull()
    expect(panel.getAllByRole('listitem')).toHaveLength(1)
    expect(panel.getByRole('button', { name: 'Edit Árbol' })).toBeInTheDocument()
  })
})

describe('Escape', () => {
  test('with the list open it closes only the list; then, with lines, it asks "Discard the sale?"', async () => {
    const h = mountComputer()
    await addLine(h)
    await h.user.click(typeahead())
    expect(typeahead()).toHaveAttribute('aria-expanded', 'true')
    await h.user.keyboard('{Escape}')
    expect(typeahead()).toHaveAttribute('aria-expanded', 'false')
    expect(saleQuestion()).toBeNull()
    await h.user.keyboard('{Escape}')
    expect(await screen.findByText('Discard the sale?')).toBeInTheDocument()
  })

  test('Close with no lines leaves at once', async () => {
    const h = mountComputer()
    await screen.findByRole('button', { name: 'Add Rosa' })
    await h.user.click(within(register()).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(h.router.state.location.pathname).not.toBe(SALE_NEW))
    expect(saleQuestion()).toBeNull()
  })
})

describe('inert', () => {
  test('the frame is inert while Collect is open, the dialog is outside it, and Add works once closed', async () => {
    const h = mountComputer()
    await addLine(h)
    expect(frame()).not.toHaveAttribute('inert')
    await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
    const dialog = await screen.findByRole('dialog', { name: /^The sale/ })
    expect(frame()).toHaveAttribute('inert')
    expect(frame().contains(dialog)).toBe(false)
    await h.user.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(frame()).not.toHaveAttribute('inert'))
    await h.user.click(screen.getByRole('button', { name: 'Add Árbol' }))
    expect(await screen.findByRole('button', { name: 'Edit Árbol' })).toBeInTheDocument()
  })

  test('the frame is inert while the line detail is open, and the dialog is outside it', async () => {
    const h = mountComputer()
    await addLine(h)
    await h.user.click(await screen.findByRole('button', { name: 'Edit Rosa' }))
    const detail = await screen.findByRole('dialog', { name: 'Rosa' })
    expect(frame()).toHaveAttribute('inert')
    expect(frame().contains(detail)).toBe(false)
    await h.user.click(within(detail).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(frame()).not.toHaveAttribute('inert'))
  })

  test('the leave question covers the register too', async () => {
    const h = mountComputer()
    await addLine(h)
    await h.user.click(within(register()).getByRole('button', { name: 'Close' }))
    await screen.findByText('Discard the sale?')
    expect(frame()).toHaveAttribute('inert')
  })
})

describe('Customer type pricing', () => {
  const REGULARS = { id: 7, name: 'Regulars', icon: 'star', is_vip: false }
  const person = (id: number, name: string, customer_type_id: number | null) => ({
    id,
    name,
    phone: null,
    phone_display: null,
    vip: false,
    customer_type_id,
    balance: 0,
    owing_since: null,
    standing: 'ok',
  })
  const entry = (list: number, typePrice: number) => ({
    id: 1,
    effective_from: '2026-09-01',
    list_price: list,
    bulk_price: null,
    bulk_minimum: null,
    vip_price: null,
    type_prices: [{ customer_type_id: 7, price: typePrice }],
  })
  const PRODUCTS = [
    { id: 1, name: 'Rosa', archived: false, unit: 'gram', current_price: entry(1000, 800) },
    { id: 2, name: 'Árbol', archived: false, unit: 'gram', current_price: entry(500, 500) },
  ]
  const world = (vip: boolean) => ({
    serve: (url: string, init?: RequestInit): Response | undefined => {
      if (url === '/pricing-settings') return json(200, { is_bulk_pricing: true, is_vip_customers: vip })
      if (url.startsWith('/api/products')) return json(200, PRODUCTS)
      if (url === '/api/customer-types') return json(200, [REGULARS])
      if (url.startsWith('/customers') && init?.method !== 'POST') {
        return json(200, [person(5, 'Ana', null), person(6, 'Bruno', 7)])
      }
      return undefined
    },
  })
  const panel = () => within(register())
  // The whole line: its price and total sit beside the Edit button, whose name would hide them.
  const rowOf = (name: string) => {
    const found = screen.getAllByRole('listitem').find((item) => within(item).queryByRole('button', { name: `Edit ${name}` }) !== null)
    if (found === undefined) throw new Error(`no line for ${name}`)
    return found
  }

  test('with the switch on a typed Customer re-prices row, line total and bar total in one act, with the note', async () => {
    const h = mountComputer(world(true))
    await addLine(h)
    await screen.findByRole('button', { name: 'Collect' })
    expect(rowOf('Rosa')).toHaveTextContent(/1\.?000/)
    await chooseCustomer(h, 'Bruno')
    expect(await panel().findByText('Prices for Regulars applied')).toBeInTheDocument()
    // The note is on screen, so the row and the bar already carry the type price: nothing waits.
    expect(rowOf('Rosa')).toHaveTextContent(/800/)
    expect(rowOf('Rosa')).not.toHaveTextContent(/1\.?000/)
    expect(register()).toHaveTextContent(/1 item · .*800/)
    expect(register()).not.toHaveTextContent(/1\.?000/)
  })

  test('with the switch off nothing re-prices and no note shows', async () => {
    const h = mountComputer(world(false))
    await addLine(h)
    await screen.findByRole('button', { name: 'Collect' })
    await chooseCustomer(h, 'Bruno')
    await waitFor(() => expect(typeahead()).toHaveValue(''))
    await act(async () => new Promise((resolve) => setTimeout(resolve, 60)))
    expect(rowOf('Rosa')).toHaveTextContent(/1\.?000/)
    expect(register()).toHaveTextContent(/1 item · .*1\.?000/)
    expect(panel().queryByText(/ applied$/)).toBeNull()
  })

  test('a Gift and a Special price are kept when a Customer type is chosen', async () => {
    const h = mountComputer(world(true))
    await addLine(h)
    await h.user.click(await screen.findByRole('button', { name: 'Add Árbol' }))
    await h.user.click(await screen.findByRole('button', { name: 'Edit Rosa' }))
    await h.user.click(await screen.findByRole('switch', { name: 'Gift' }))
    await h.user.click(screen.getByRole('button', { name: 'Done' }))
    await h.user.click(await screen.findByRole('button', { name: 'Edit Árbol' }))
    await h.user.type(await screen.findByRole('textbox', { name: 'Special price' }), '300')
    await h.user.click(screen.getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(dialogs()).toHaveLength(0))
    expect(rowOf('Árbol')).toHaveTextContent(/300/)
    const rosa = rowOf('Rosa').textContent
    await chooseCustomer(h, 'Bruno')
    await waitFor(() => expect(typeahead()).toHaveValue(''))
    await act(async () => new Promise((resolve) => setTimeout(resolve, 60)))
    expect(rowOf('Rosa').textContent).toBe(rosa)
    expect(rowOf('Rosa')).not.toHaveTextContent(/800/)
    expect(rowOf('Árbol')).toHaveTextContent(/300/)
  })
})

describe('the trip from Collect to the Customer field and back', () => {
  const OWING_LINE = 'Owing needs a customer. Pick one, or choose how they pay.'
  const productsSearch = () => screen.getByRole('combobox', { name: 'Search products' })
  const collectDialog = () => screen.findByRole('dialog', { name: /^The sale/ })
  const method = (dialog: HTMLElement) => within(dialog).getByRole('button', { name: /^How they pay/ })
  /** Long enough for the task that would open Collect, and for a pop or push to land. */
  const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)))

  const mountStrict = (options: Parameters<typeof mountHost>[0] = {}): Harness => mountComputer({ ...options, strict: true })

  /** A line, Collect with "Owes it" and no Customer: the dialog that offers "Choose a customer". */
  async function owing(h: Harness): Promise<HTMLElement> {
    await addLine(h)
    await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
    const dialog = await collectDialog()
    await waitFor(() => expect(method(dialog)).toBeEnabled())
    await h.user.click(method(dialog))
    await h.user.click(await screen.findByRole('option', { name: 'Owes it' }))
    await waitFor(() => expect(depthOf(h)).toBe(1))
    return dialog
  }

  /** "Choose a customer" tapped: Collect is gone and the register's Customer field has the focus. */
  async function goChoose(h: Harness, dialog: HTMLElement): Promise<void> {
    await h.user.click(within(dialog).getByRole('button', { name: 'Choose a customer' }))
    await waitFor(() => expect(typeahead()).toHaveFocus())
    expect(dialogs()).toHaveLength(0)
    expect(depthOf(h)).toBe(0)
  }

  const pickAna = async (h: Harness) => h.user.click(await screen.findByRole('option', { name: /^Ana/ }))

  /** Collect again, as the one dialog, with "Owes it" still chosen. */
  async function collectAgain(h: Harness): Promise<HTMLElement> {
    const dialog = await collectDialog()
    await waitFor(() => expect(depthOf(h)).toBe(1))
    expect(dialogs()).toHaveLength(1)
    expect(method(dialog)).toHaveTextContent('Owes it')
    return dialog
  }

  async function staysInSale(h: Harness): Promise<void> {
    await settle()
    expect(dialogs()).toHaveLength(0)
    expect(depthOf(h)).toBe(0)
  }

  async function owesItByHand(h: Harness): Promise<HTMLElement> {
    await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
    const dialog = await collectDialog()
    expect(method(dialog)).toHaveTextContent('Owes it')
    return dialog
  }

  test('after a pick Collect is back with "Owes it" and the Customer, nothing is re-entered and only the tap saves', async () => {
    const h = mountStrict()
    const first = await owing(h)
    await h.user.click(within(first).getByRole('button', { name: /^Date, shipping and note/ }))
    await h.user.type(within(first).getByLabelText('Shipping charged'), '30')
    await h.user.type(within(first).getByLabelText('Note'), 'Ring twice')

    await goChoose(h, first)
    await pickAna(h)

    const dialog = await collectAgain(h)
    expect(within(dialog).getByText('Ana')).toBeInTheDocument()
    expect(within(dialog).queryByText(OWING_LINE)).toBeNull()
    expect(h.saves).toEqual([])
    await h.user.click(within(dialog).getByRole('button', { name: /^Collect/ }))
    await waitFor(() => expect(h.saves).toHaveLength(1))
    expect(h.saves[0]).toMatchObject({ customer_id: 5, shipping_charged: 30, note: 'Ring twice', lines: [{ product_id: 1 }] })
  })

  test('what was typed in Received before "Owes it" is gone from the reopened Collect', async () => {
    const h = mountStrict()
    await addLine(h)
    const first = await openCollectPaying(h)
    await h.user.type(within(first).getByLabelText('Received'), '5000')
    await h.user.click(method(first))
    await h.user.click(await screen.findByRole('option', { name: 'Owes it' }))
    await waitFor(() => expect(depthOf(h)).toBe(1))
    await goChoose(h, first)
    await pickAna(h)

    const dialog = await collectAgain(h)
    await h.user.click(method(dialog))
    await h.user.click(await screen.findByRole('option', { name: 'Cash' }))
    await waitFor(() => expect(within(dialog).getByLabelText('Received')).toHaveDisplayValue(''))
  })

  test('a saved Create customer reopens Collect naming the new Customer, and the Products search takes no focus', async () => {
    const h = mountStrict()
    await goChoose(h, await owing(h))
    await h.user.type(typeahead(), 'Lu')
    await h.user.click(await screen.findByRole('option', { name: /^Create «Lu»/ }))
    const form = await screen.findByRole('dialog', { name: 'New customer' })
    await h.user.type(within(form).getByLabelText('Name'), 'cía')
    await h.user.click(within(form).getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('dialog', { name: /^The sale/ })).toBeInTheDocument()
    const dialog = await collectAgain(h)
    expect(within(dialog).getByText('Lucía')).toBeInTheDocument()
    expect(productsSearch()).not.toHaveFocus()
    expect(h.creates).toHaveLength(1)
    expect(h.saves).toEqual([])
  })

  test('Create customer closed unsaved returns to the field, and a later pick still reopens Collect', async () => {
    const h = mountStrict()
    await goChoose(h, await owing(h))
    await h.user.type(typeahead(), 'An')
    await h.user.click(await screen.findByRole('option', { name: /^Create «An»/ }))
    const form = await screen.findByRole('dialog', { name: 'New customer' })
    await h.user.click(within(form).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(typeahead()).toHaveFocus())
    await staysInSale(h)

    await h.user.clear(typeahead())
    await pickAna(h)
    expect(within(await collectAgain(h)).getByText('Ana')).toBeInTheDocument()
  })

  const gone: [string, (h: Harness) => Promise<unknown>][] = [
    ['leaves the field', (h) => act(async () => productsSearch().focus()).then(() => h.user.click(typeahead()))],
    ['taps "No customer"', async (h) => h.user.click(await screen.findByRole('option', { name: 'No customer' }))],
    ['adds a Product', (h) => h.user.click(screen.getByRole('button', { name: 'Add Árbol' }))],
  ]

  test.each(gone)('a seller who %s gets no Collect back, and "Owes it" is still chosen', async (_what, run) => {
    const h = mountStrict()
    await goChoose(h, await owing(h))
    await run(h)
    await staysInSale(h)
    const dialog = await owesItByHand(h)
    expect(within(dialog).getByText(OWING_LINE)).toBeInTheDocument()

    // The trip is over: a later pick never opens Collect.
    await h.user.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(depthOf(h)).toBe(0))
    await h.user.click(productsSearch())
    await h.user.click(typeahead())
    await pickAna(h)
    await staysInSale(h)
    expect(h.saves).toEqual([])
  })

  /** Ana with a Customer type: her total is known only once the types are read. The test answers that read. */
  function typedAna() {
    let answer: (response: Response) => void = () => undefined
    const options: Parameters<typeof mountHost>[0] = {
      serve: (url, init) => {
        if (url === '/pricing-settings') return json(200, { is_bulk_pricing: true, is_vip_customers: true })
        if (url === '/api/customer-types') return new Promise<Response>((resolve) => (answer = resolve))
        if (url.startsWith('/customers') && init?.method !== 'POST') return json(200, [{ ...ANA, customer_type_id: 3 }])
        return undefined
      },
    }
    const gold = () => json(200, [{ id: 3, name: 'Gold', icon: 'star', is_vip: false }])
    return { options, answerTypes: (response: Response = gold()) => act(async () => answer(response)) }
  }

  test('Collect opens once the total is known', async () => {
    const { options, answerTypes } = typedAna()
    const h = mountStrict(options)
    await goChoose(h, await owing(h))
    await pickAna(h)
    await staysInSale(h)
    await answerTypes()
    expect(within(await collectAgain(h)).getByText('Ana')).toBeInTheDocument()
  })

  test('a failed read leaves the seller in the sale with the notice and "Owes it", and a later retry opens nothing', async () => {
    const { options, answerTypes } = typedAna()
    const h = mountStrict(options)
    await goChoose(h, await owing(h))
    await pickAna(h)

    await answerTypes(json(500, {}))
    expect(await within(register()).findByRole('alert')).toHaveTextContent('Something went wrong')
    await staysInSale(h)

    // Picking Ana again retries the read; the trip is over, so Collect waits for the seller's tap.
    await h.user.click(productsSearch())
    await h.user.click(typeahead())
    await pickAna(h)
    await answerTypes()
    await within(register()).findByRole('button', { name: 'Collect' })
    await staysInSale(h)
    await owesItByHand(h)
  })

  const meanwhile: [string, (h: Harness) => Promise<unknown>][] = [
    [
      'opens Create customer and closes it unsaved',
      async (h) => {
        await h.user.type(typeahead(), 'Lu')
        await h.user.click(await screen.findByRole('option', { name: /^Create «Lu»/ }))
        const form = await screen.findByRole('dialog', { name: 'New customer' })
        await h.user.click(within(form).getByRole('button', { name: 'Close' }))
        await waitFor(() => expect(depthOf(h)).toBe(0))
      },
    ],
    ['adds a Product', (h) => h.user.click(screen.getByRole('button', { name: 'Add Árbol' }))],
    [
      'changes the shipping',
      async (h) => {
        await h.user.click(within(register()).getByRole('button', { name: /^Date, shipping and note/ }))
        await h.user.type(within(register()).getByLabelText('Shipping charged'), '5')
      },
    ],
  ]

  test.each(meanwhile)('a seller who %s while the total is read gets no Collect by surprise', async (_what, run) => {
    const { options, answerTypes } = typedAna()
    const h = mountStrict(options)
    await goChoose(h, await owing(h))
    await pickAna(h)
    await run(h)
    await answerTypes()
    await within(register()).findByRole('button', { name: 'Collect' })
    await staysInSale(h)
  })

  test('crossing to phone width ends the trip in the sale with "Owes it", and a later pick opens nothing', async () => {
    const h = mountStrict()
    await goChoose(h, await owing(h))
    flipViewport('phone')
    await screen.findByRole('dialog', { name: 'New sale' })
    flipViewport('computer')
    await h.user.click(typeahead())
    await pickAna(h)
    await staysInSale(h)
    await owesItByHand(h)
  })

  test('crossing to phone width while the total is read drops the reopening, and "Owes it" stays chosen', async () => {
    const { options, answerTypes } = typedAna()
    const h = mountStrict(options)
    await goChoose(h, await owing(h))
    await pickAna(h)
    flipViewport('phone')
    await answerTypes()
    const collect = await within(sale()).findByRole('button', { name: 'Collect' })
    await settle()
    expect(screen.queryByRole('dialog', { name: /^The sale/ })).toBeNull()

    await h.user.click(collect)
    expect(method(await collectDialog())).toHaveTextContent('Owes it')
  })

  test('with no trip pending, picking a Customer never opens Collect', async () => {
    const h = mountStrict()
    await addLine(h)
    await h.user.click(typeahead())
    await pickAna(h)
    await staysInSale(h)
  })
})
