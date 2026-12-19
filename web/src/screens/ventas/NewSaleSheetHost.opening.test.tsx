/**
 * `NewSaleSheetHost` (unrouted) opening with the entry's Customer, at the plan's seam: Testing Library over a
 * memory data router with `fetch` faked (`mountHost` with `entry`). Rosa costs 1000 at List and 800 for the type
 * Regulars (id 7); Customer 7 is Bruno, a Regular. A test holds the `GET /customers/7` answer and releases it.
 */

import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { newSaleFor } from '../../components/feedback'
import { SALES } from '../../routes'
import { renderWithViewport } from '../../test-viewport'
import { QueryClient } from '@tanstack/react-query'
import { customerQueryOptions, type Customer } from '../../api/customers'
import { addLine, back, createFrom, type Harness, json, mountHost, openSearch, sale } from '../../test/newSaleHost'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const BRUNO: Customer = {
  id: 7,
  name: 'Bruno',
  phone: null,
  phone_display: null,
  vip: false,
  customer_type_id: 7,
  balance: 0,
  owing_since: null,
  standing: 'settled',
}
const entry = (listPrice: number, typePrice: number) => ({
  id: 1,
  effective_from: '2026-09-01',
  list_price: listPrice,
  bulk_price: null,
  bulk_minimum: null,
  vip_price: null,
  type_prices: [{ customer_type_id: 7, price: typePrice }],
})
const PRODUCTS = [{ id: 1, name: 'Rosa', archived: false, unit: 'gram', current_price: entry(1000, 800) }]

/** The Customer read is held until `answer`; every other read has its usual answer. */
function world() {
  let answer: (response: Response) => void = () => undefined
  let fail: () => void = () => undefined
  const requests: string[] = []
  /** The bodies `POST /sales` received, and what it answers. */
  const posts: unknown[] = []
  let saveAnswer: () => Response = () => json(201, { id: 55 })
  const serve = (url: string, init?: RequestInit): Response | Promise<Response> | undefined => {
    if (url === '/pricing-settings') return json(200, { is_bulk_pricing: true, is_vip_customers: true })
    if (url.startsWith('/api/products')) return json(200, PRODUCTS)
    if (url === '/api/customer-types') return json(200, [{ id: 7, name: 'Regulars', icon: 'star', is_vip: false }])
    if (url === '/customers/7') {
      requests.push(url)
      return new Promise<Response>((resolve, reject) => {
        answer = resolve
        fail = () => reject(new TypeError('Failed to fetch'))
      })
    }
    if (url === '/sales' && init?.method === 'POST') {
      posts.push(JSON.parse(String(init.body)))
      return saveAnswer()
    }
    return undefined
  }
  return {
    serve,
    requests,
    posts,
    saveWith: (answer: () => Response) => {
      saveAnswer = answer
    },
    answer: (response: Response) => act(async () => answer(response)),
    fail: () => act(async () => fail()),
  }
}

type World = ReturnType<typeof world>
const cachedBruno = (): QueryClient => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(customerQueryOptions('7').queryKey, BRUNO)
  return client
}

const mountOpening = (w: ReturnType<typeof world>, options: Parameters<typeof mountHost>[0] = {}): Harness =>
  mountHost({ serve: w.serve, entry: newSaleFor('7'), ...options })

const GONE = () => json(404, { code: 'customer.not_found' })
const note = () => within(sale()).queryByText(/ applied$/)
const collect = () => screen.queryByRole('button', { name: 'Collect' })
const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 60)))
/** A seller sees a Rosa line at this price (the line row and the bar both show it). */
const TYPE_PRICE = /^\$ 800$/
const LIST_PRICE = /^\$ 1[.,]?000$/
const escape = () => act(() => void document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
const priceShown = (pattern: RegExp) => screen.queryAllByText(pattern).length > 0
const mountRegister = (w: ReturnType<typeof world>, options: Parameters<typeof mountHost>[0] = {}): Harness =>
  renderWithViewport('computer', () => mountOpening(w, options))

describe('opening with the entry Customer', () => {
  test('the name shows, a line is at the type price, no note, and Close leaves without asking', async () => {
    const w = world()
    const h = mountOpening(w)
    await w.answer(json(200, BRUNO))
    expect(await within(sale()).findByText('Bruno')).toBeInTheDocument()
    await addLine(h)
    await waitFor(() => expect(priceShown(TYPE_PRICE)).toBe(true))
    await settle()
    expect(note()).toBeNull()
    cleanup()
    const fresh = world()
    const h2 = mountOpening(fresh)
    await fresh.answer(json(200, BRUNO))
    await within(sale()).findByText('Bruno')
    await h2.user.click(within(sale()).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(h2.router.state.location.pathname).toBe(SALES))
    expect(screen.queryByText('Discard the sale?')).toBeNull()
  })

  test('no opening Customer: no read and no Customer', async () => {
    const w = world()
    mountHost({ serve: w.serve, entry: newSaleFor('7x') })
    expect(await within(sale()).findByText('No customer')).toBeInTheDocument()
    await settle()
    expect(w.requests).toEqual([])
  })
})

describe.each([false, true])('a 404 on the opening Customer (strict: %s)', (strict) => {
  test('after a line added while the name is pending: nobody chosen, the line at list price, no note, Collect reachable', async () => {
    const w = world()
    const h = mountOpening(w, { strict })
    await addLine(h)
    expect(priceShown(LIST_PRICE)).toBe(false)
    expect(priceShown(TYPE_PRICE)).toBe(false)
    expect(collect()).toBeNull()
    await w.answer(GONE())
    expect(await within(sale()).findByText('No customer')).toBeInTheDocument()
    await waitFor(() => expect(priceShown(LIST_PRICE)).toBe(true))
    await settle()
    expect(note()).toBeNull()
    expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
  })

  test('with the Customer cached: the line goes to list price, List prices applied shows, Collect is reachable', async () => {
    const w = world()
    const h = mountOpening(w, { client: cachedBruno(), strict })
    expect(await within(sale()).findByText('Bruno')).toBeInTheDocument()
    await addLine(h)
    await waitFor(() => expect(priceShown(TYPE_PRICE)).toBe(true))
    await w.answer(GONE())
    expect(await within(sale()).findByText('No customer')).toBeInTheDocument()
    expect(await within(sale()).findByText('List prices applied')).toBeInTheDocument()
    await waitFor(() => expect(priceShown(LIST_PRICE)).toBe(true))
    expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
  })
})

describe('while the name is pending', () => {
  test('a Product can be added: its price is the Loading mark until the Customer is known, then the type price', async () => {
    const w = world()
    const h = mountOpening(w)
    await addLine(h)
    expect(screen.queryByText('Add a product to collect')).toBeNull()
    expect(priceShown(LIST_PRICE)).toBe(false)
    expect(priceShown(TYPE_PRICE)).toBe(false)
    await w.answer(json(200, BRUNO))
    await waitFor(() => expect(priceShown(TYPE_PRICE)).toBe(true))
  })

  test('on the register a Product can be added too, and the 404 then prices it at list', async () => {
    const w = world()
    const h = mountRegister(w)
    await addLine(h)
    expect(priceShown(LIST_PRICE)).toBe(false)
    await w.answer(GONE())
    await waitFor(() => expect(priceShown(LIST_PRICE)).toBe(true))
    expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
  })
})

describe.each([
  ['network', (w: World) => w.fail(), "You're offline"],
  ['server', (w: World) => w.answer(json(500, {})), 'Something went wrong. Try again.'],
] as const)('a %s failure on the opening Customer', (_name, fails, words) => {
  test('the notice shows under the Customer row, the Customer stays pending, and Change then No customer brings Collect back', async () => {
    const w = world()
    const h = mountOpening(w)
    await fails(w)
    expect(await within(sale()).findByText(words)).toBeInTheDocument()
    expect(within(sale()).queryByText('No customer')).toBeNull()
    await addLine(h)
    expect(collect()).toBeNull()
    const search = await openSearch(h)
    await h.user.click(within(search).getByRole('button', { name: 'Continue without a customer' }))
    expect(await within(sale()).findByText('No customer')).toBeInTheDocument()
    expect(within(sale()).queryByText(words)).toBeNull()
    expect(await screen.findByRole('button', { name: 'Collect' })).toBeInTheDocument()
  })

  test('cached data wins: the Customer and its type price stay, with no notice', async () => {
    const w = world()
    const h = mountOpening(w, { client: cachedBruno() })
    await within(sale()).findByText('Bruno')
    await addLine(h)
    await fails(w)
    await settle()
    expect(within(sale()).getByText('Bruno')).toBeInTheDocument()
    expect(within(sale()).queryByText(words)).toBeNull()
    expect(priceShown(TYPE_PRICE)).toBe(true)
  })

  test('on the register Enter in the Customer box and in the product search sends no sale', async () => {
    const w = world()
    const h = mountRegister(w)
    await fails(w)
    expect(await screen.findByText(words)).toBeInTheDocument()
    await h.user.type(screen.getByRole('combobox', { name: 'Customer' }), '{Enter}')
    await h.user.type(screen.getByRole('combobox', { name: 'Search products' }), 'Rosa{Enter}')
    await settle()
    expect(w.posts).toEqual([])
    expect(h.saves).toEqual([])
  })
})

describe('the 404 waits while something covers the sale', () => {
  test('Collect open: the Customer stays, saving answers 404 once, and closing Collect clears with the note', async () => {
    const w = world()
    w.saveWith(() => json(404, { code: 'sale.customer_not_found' }))
    const h = mountOpening(w, { client: cachedBruno() })
    await within(sale()).findByText('Bruno')
    await addLine(h)
    await waitFor(() => expect(priceShown(TYPE_PRICE)).toBe(true))
    await h.user.click(await screen.findByRole('button', { name: 'Collect' }))
    const dialog = await screen.findByRole('dialog', { name: /^The sale/ })
    await w.answer(GONE())
    await settle()
    expect(within(dialog).getByText(/Bruno/)).toBeInTheDocument()
    await h.user.click(await screen.findByRole('button', { name: /^How they pay/ }))
    await h.user.click(await screen.findByRole('button', { name: 'Cash' }))
    await h.user.click(within(await screen.findByRole('dialog', { name: /^The sale/ })).getByRole('button', { name: /^Collect/ }))
    expect(await screen.findByText('The sale was not saved. Your lines are kept, so try again.')).toBeInTheDocument()
    expect(w.posts).toHaveLength(1)
    expect(screen.getAllByText(/Bruno/).length).toBeGreaterThan(0)
    escape()
    expect(await within(sale()).findByText('No customer')).toBeInTheDocument()
    expect(await within(sale()).findByText('List prices applied')).toBeInTheDocument()
  })

  test('the line detail open: the clear waits, then the line is at list price and the note follows', async () => {
    const w = world()
    const h = mountOpening(w, { client: cachedBruno() })
    await within(sale()).findByText('Bruno')
    await addLine(h)
    await waitFor(() => expect(priceShown(TYPE_PRICE)).toBe(true))
    await h.user.click(await within(sale()).findByRole('button', { name: 'Edit Rosa' }))
    await screen.findByRole('dialog', { name: 'Rosa' })
    await w.answer(GONE())
    await settle()
    expect(screen.getByText('Bruno')).toBeInTheDocument()
    escape()
    expect(await within(sale()).findByText('No customer')).toBeInTheDocument()
    expect(await within(sale()).findByText('List prices applied')).toBeInTheDocument()
    await waitFor(() => expect(priceShown(LIST_PRICE)).toBe(true))
  })

  test('the Create customer form open, closed without saving: the clear waits, then runs', async () => {
    const w = world()
    const h = mountOpening(w, { client: cachedBruno() })
    await within(sale()).findByText('Bruno')
    await createFrom(h, 'Zed')
    await w.answer(GONE())
    await settle()
    expect(screen.getByText('Bruno')).toBeInTheDocument()
    await back(h)
    await back(h)
    expect(await within(sale()).findByText('No customer')).toBeInTheDocument()
  })
})

describe('the seller moves first', () => {
  test('picking another Customer before the 404 lands: nothing is cleared', async () => {
    const w = world()
    const h = mountOpening(w)
    const search = await openSearch(h)
    await h.user.click(await within(search).findByRole('button', { name: /^Ana/ }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Choose a customer' })).toBeNull())
    await w.answer(GONE())
    await settle()
    expect(within(sale()).getByText('Ana')).toBeInTheDocument()
  })

  test('a 404 after No customer does nothing, and a line edit after the 404 shows no note', async () => {
    const w = world()
    const h = mountOpening(w)
    const search = await openSearch(h)
    await h.user.click(within(search).getByRole('button', { name: 'Continue without a customer' }))
    await w.answer(GONE())
    await settle()
    expect(within(sale()).getByText('No customer')).toBeInTheDocument()
    await addLine(h)
    await settle()
    expect(note()).toBeNull()
  })
})

describe('on the register', () => {
  test('a 404 after typing keeps the typed text and chooses nobody', async () => {
    const w = world()
    const h = mountRegister(w)
    const box = await screen.findByRole('combobox', { name: 'Customer' })
    await h.user.type(box, 'ana')
    await w.answer(GONE())
    await settle()
    expect(screen.getByRole('combobox', { name: 'Customer' })).toHaveValue('ana')
    expect(screen.queryByText('Bruno')).toBeNull()
  })
})
