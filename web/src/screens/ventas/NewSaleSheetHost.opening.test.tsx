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
import { addLine, type Harness, json, mountHost, openSearch, sale } from '../../test/newSaleHost'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const BRUNO = {
  id: 7,
  name: 'Bruno',
  phone: null,
  phone_display: null,
  vip: false,
  customer_type_id: 7,
  balance: 0,
  owing_since: null,
  standing: 'ok',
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
    void init
    return undefined
  }
  return {
    serve,
    requests,
    answer: (response: Response) => act(async () => answer(response)),
    fail: () => act(async () => fail()),
  }
}

const mountOpening = (w: ReturnType<typeof world>, options: Parameters<typeof mountHost>[0] = {}): Harness =>
  mountHost({ serve: w.serve, entry: newSaleFor('7'), ...options })

const GONE = () => json(404, { code: 'customer.not_found' })
const note = () => within(sale()).queryByText(/ applied$/)
const collect = () => screen.queryByRole('button', { name: 'Collect' })
const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 60)))
/** A seller sees a Rosa line at this price (the line row and the bar both show it). */
const TYPE_PRICE = /^\$ 800$/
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
  test('on the Sheet with no line yet: nobody chosen and Collect has nothing to collect', async () => {
    const w = world()
    mountOpening(w, { strict })
    await w.answer(GONE())
    expect(await within(sale()).findByText('No customer')).toBeInTheDocument()
    expect(collect()).toBeNull()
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
