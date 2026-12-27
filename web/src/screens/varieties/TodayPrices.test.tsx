/**
 * The "Today's prices" card on a Product's page, at the screen seam: `VarietyPage` through the real
 * shell, with `fetch` faked. The card makes no request of its own: it reads the Product's current
 * price and the Bulk pricing switch the page already reads.
 */

import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { moneyFormatter } from '../../format/money'
import { VARIETY, pathTo } from '../../routes'
import { api, deferredAnswer, jsonResponse, renderVarietiesInShell } from './renderVarieties'

const PAGE = pathTo(VARIETY, { id: 1 })
const money = moneyFormatter({ symbol: '$', decimals: 0 })

const STOCK = {
  total: 18,
  entries: [],
  products: [{ product_id: 1, unit: 'gram', quantity: 18, status: 'low', sold_out_since: null, threshold: 20, days_left: 24 }],
}
const CATALOG = {
  text: 'texto',
  header: '',
  footer: '',
  products: [{ product_id: 1, name: '24K Gold', emoji: null, indica_share: null, aroma: null, shown: true, state: 'in' }],
}
const ARCHIVED_ATTRIBUTES = [{ product_id: 1, name: '24K Gold', shown: true, emoji: null, indica_share: null, aroma: null }]

interface PriceFixture {
  id: number
  effective_from: string
  list_price: number
  bulk_price: number | null
  bulk_minimum: number | null
  vip_price: number | null
}
const PRICE: PriceFixture = { id: 3, effective_from: '2026-09-25', list_price: 11000, bulk_price: 10000, bulk_minimum: 777, vip_price: 9000 }
const LIVE = {
  'GET /stock': () => jsonResponse(200, STOCK),
  'GET /catalog': () => jsonResponse(200, CATALOG),
  'GET /stock/products/1/movements': () => jsonResponse(200, []),
}
const ARCHIVED = {
  'GET /stock?archived=true': () => jsonResponse(200, STOCK),
  'GET /catalog/archived': () => jsonResponse(200, ARCHIVED_ATTRIBUTES),
  'GET /stock/products/1/movements': () => jsonResponse(200, []),
}

function product(price: PriceFixture | null, archived = false, unit: string = 'gram') {
  return () => jsonResponse(200, { id: 1, name: '24K Gold', unit, current_price: price, archived, removal: null })
}

function settings(isBulkPricing: boolean) {
  return () => jsonResponse(200, { is_bulk_pricing: isBulkPricing, is_vip_customers: true })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

async function card(): Promise<HTMLElement> {
  const heading = await screen.findByRole('heading', { level: 2, name: "Today's prices" })
  const section = heading.closest('section')
  if (section === null) throw new Error("The heading is not inside a section")
  return section
}

describe("the Today's prices card", () => {
  test('shows the List and the Bulk price in the Money format', async () => {
    renderVarietiesInShell([PAGE], api({ ...LIVE, 'GET /api/products/1': product(PRICE) }))

    const today = within(await card())
    expect(today.getByText('Price per gram').closest('div')).toHaveTextContent(money.money(11000))
    expect(today.getByText('Bulk price').closest('div')).toHaveTextContent(money.money(10000))
  })

  test('holds no Bulk minimum', async () => {
    renderVarietiesInShell([PAGE], api({ ...LIVE, 'GET /api/products/1': product(PRICE) }))

    expect((await card()).textContent).not.toContain('777')
  })

  test('shows the List row alone when Bulk pricing is off, though a bulk price is saved', async () => {
    renderVarietiesInShell(
      [PAGE],
      api({ ...LIVE, 'GET /api/products/1': product(PRICE), 'GET /pricing-settings': settings(false) }),
    )

    const today = within(await card())
    expect(today.getByText('Price per gram')).toBeInTheDocument()
    expect(today.queryByText('Bulk price')).toBeNull()
  })

  test('shows the List row alone when the entry has no bulk price', async () => {
    renderVarietiesInShell([PAGE], api({ ...LIVE, 'GET /api/products/1': product({ ...PRICE, bulk_price: null }) }))

    const today = within(await card())
    expect(today.getByText('Price per gram')).toBeInTheDocument()
    expect(today.queryByText('Bulk price')).toBeNull()
  })

  test('renders with the List row alone when the pricing settings cannot be read', async () => {
    renderVarietiesInShell(
      [PAGE],
      api({ ...LIVE, 'GET /api/products/1': product(PRICE), 'GET /pricing-settings': () => jsonResponse(500, { error: 'boom' }) }),
    )

    const today = within(await card())
    expect(today.getByText('Price per gram').closest('div')).toHaveTextContent(money.money(11000))
    expect(today.queryByText('Bulk price')).toBeNull()
  })

  test('waits for the pricing settings: Loading shows and the heading does not', async () => {
    const held = deferredAnswer()
    const base = api({ ...LIVE, 'GET /api/products/1': product(PRICE) })
    renderVarietiesInShell([PAGE], (url, init) => (url === '/pricing-settings' ? held.promise : base(url, init)))

    await waitFor(() => expect(screen.getAllByRole('progressbar').length).toBeGreaterThan(0))
    expect(screen.queryByRole('heading', { level: 2, name: "Today's prices" })).toBeNull()

    held.resolve(jsonResponse(200, { is_bulk_pricing: true, is_vip_customers: true }))
    expect(await card()).toBeInTheDocument()
  })

  test('with no price today, holds one line and no digit, symbol or control', async () => {
    renderVarietiesInShell([PAGE], api({ ...LIVE, 'GET /api/products/1': product(null) }))

    const section = await card()
    expect(within(section).getByText('No price for today.')).toBeInTheDocument()
    expect(section.textContent).not.toMatch(/\d/)
    expect(section.textContent).not.toContain('$')
    expect(within(section).queryAllByRole('button')).toHaveLength(0)
    expect(within(section).queryAllByRole('link')).toHaveLength(0)
    expect(within(section).queryAllByRole('textbox')).toHaveLength(0)
  })

  test('an archived Product with a price shows its rows', async () => {
    renderVarietiesInShell([PAGE], api({ ...ARCHIVED, 'GET /api/products/1': product(PRICE, true) }))

    const today = within(await card())
    expect(today.getByText('Price per gram').closest('div')).toHaveTextContent(money.money(11000))
    expect(today.getByText('Bulk price').closest('div')).toHaveTextContent(money.money(10000))
  })

  test('an archived Product with no price shows the one line', async () => {
    renderVarietiesInShell([PAGE], api({ ...ARCHIVED, 'GET /api/products/1': product(null, true) }))

    expect(within(await card()).getByText('No price for today.')).toBeInTheDocument()
  })

  test("the state block's price row holds the same string as the card's List value", async () => {
    renderVarietiesInShell([PAGE], api({ ...LIVE, 'GET /api/products/1': product(PRICE) }))

    const section = await card()
    const value = within(section).getByText('Price per gram').closest('div')?.querySelector('dd')?.textContent ?? ''
    expect(value).toBe(money.keepTogether(money.money(11000)))
    const stateBlock = within(screen.getByRole('main')).getByRole('list', { name: '24K Gold' })
    expect(stateBlock.textContent).toContain(value)
  })
})

/** The stock row is in `gram` (18), so a price in another Unit can only come from the Product. */
describe("the state block's price Unit", () => {
  async function stateRows(): Promise<HTMLElement[]> {
    await card()
    const list = within(screen.getByRole('main')).getByRole('list', { name: '24K Gold' })
    return within(list).getAllByRole('listitem')
  }

  test.each([
    { kind: 'active', routes: LIVE, archived: false },
    { kind: 'archived', routes: ARCHIVED, archived: true },
  ])("an $kind Product's price reads in the Product's Unit, its Stock in the stock row's", async ({ routes, archived }) => {
    renderVarietiesInShell([PAGE], api({ ...routes, 'GET /api/products/1': product(PRICE, archived, 'unit') }))

    const [stock, price] = await stateRows()
    expect(stock).toHaveTextContent('18 g')
    expect(price).toHaveTextContent(/^\$ 11\.000 x u$/)
  })

  test('an unknown Unit on the Product leaves the amount alone, whatever the stock row says', async () => {
    renderVarietiesInShell([PAGE], api({ ...LIVE, 'GET /api/products/1': product(PRICE, false, 'furlong') }))

    const [, price] = await stateRows()
    expect(price).toHaveTextContent(/^\$ 11\.000$/)
  })
})

describe("the Unit in the Today's prices card", () => {
  // The stock row (`STOCK`) says `gram` in every case here: only the Product's own Unit may name the price.
  test("names the Product's Unit, not its stock row's", async () => {
    renderVarietiesInShell([PAGE], api({ ...LIVE, 'GET /api/products/1': product(PRICE, false, 'unit') }))

    expect(within(await card()).getByText('Price per unit')).toBeInTheDocument()
  })

  test("names the Product's Unit on an archived Product's page", async () => {
    renderVarietiesInShell([PAGE], api({ ...ARCHIVED, 'GET /api/products/1': product(PRICE, true, 'unit') }))

    expect(within(await card()).getByText('Price per unit')).toBeInTheDocument()
  })

  test("names no Unit when the Product's is unknown, whatever its stock row says", async () => {
    renderVarietiesInShell([PAGE], api({ ...LIVE, 'GET /api/products/1': product(PRICE, false, 'furlong') }))

    expect(within(await card()).getByText('Price')).toBeInTheDocument()
  })
})
