import { afterEach, describe, expect, it, vi } from 'vitest'
import type { VarietyStock } from '../api/stock'
import type { Variety } from '../screens/Variedades'
import { isAddable, pricedRows, visibleRows } from './productRows'
import { type DraftState, initialDraft, MAX_QUANTITY_HUNDREDTHS, saleDraftReducer } from './saleDraft'
import { pricedDraftLines } from './newSalePricing'
import { priceLines, pricedWithType, priceLinesInputOf } from './pricing'
import { saleLineInputsOf } from './saleDraft'

// A pass-through wrapper that a test switches to a broken collaborator, to reach the guard that only
// fires when `priceSale` breaks its contract.
const broken = vi.hoisted(() => ({ priceSale: false }))

vi.mock('./pricing', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./pricing')>()
  return {
    ...actual,
    priceSale: (...args: Parameters<typeof actual.priceSale>) =>
      broken.priceSale ? { lines: [], totals: actual.saleTotals([], 0) } : actual.priceSale(...args),
  }
})

afterEach(() => {
  broken.priceSale = false
})

const SETTINGS_OFF = { bulk: false, vip: false }
const SETTINGS_ON = { bulk: true, vip: true }

function product(id: number, over: Partial<Variety> = {}, price: Partial<NonNullable<Variety['current_price']>> = {}): Variety {
  return {
    id,
    name: `Product ${id}`,
    archived: false,
    unit: 'gram',
    current_price: {
      id: id * 10,
      effective_from: '2026-01-01',
      list_price: 100,
      bulk_price: null,
      bulk_minimum: null,
      vip_price: null,
      ...price,
    },
    ...over,
  }
}

function stockOf(productId: number, over: Partial<VarietyStock> = {}): VarietyStock {
  return {
    product_id: productId,
    unit: 'gram',
    quantity: 500,
    status: 'ok',
    sold_out_since: null,
    threshold: null,
    days_left: null,
    ...over,
  }
}

function draftWith(...actions: Parameters<typeof saleDraftReducer>[1][]): DraftState {
  return actions.reduce(saleDraftReducer, initialDraft({ today: '2026-05-01' }))
}

const EMPTY = draftWith()

function rowsOf(
  products: Variety[],
  over: { draft?: DraftState; pricingSettings?: typeof SETTINGS_ON; customerTypeId?: number | null | 'pending'; stock?: VarietyStock[] } = {},
) {
  return pricedRows({
    products,
    stock: over.stock ?? products.map((item) => stockOf(item.id)),
    draft: over.draft ?? EMPTY,
    customerTypeId: over.customerTypeId ?? null,
    pricingSettings: over.pricingSettings ?? SETTINGS_OFF,
  })
}

describe('pricedRows', () => {
  it('prices a new line at the quantity the draft gives a product added', () => {
    const added = saleDraftReducer(EMPTY, { type: 'productAdded', productId: 1 })
    const defaultQuantity = added.lines[0]?.quantityHundredths
    const [row] = rowsOf([product(1, {}, { list_price: 7 })])
    expect(defaultQuantity).toBeDefined()
    expect(row?.pricing).toMatchObject({ rule: 'list', pricePerGram: 7 })
    // The default quantity is the draft's: the bulk minimum set at exactly that quantity applies.
    const [bulkRow] = rowsOf(
      [product(1, {}, { list_price: 100, bulk_price: 80, bulk_minimum: (defaultQuantity ?? 0) / 100 })],
      { pricingSettings: SETTINGS_ON },
    )
    expect(bulkRow?.pricing).toMatchObject({ rule: 'bulk', pricePerGram: 80 })
  })

  it('shows a product already in the sale the price of its own line, not its line plus a step', () => {
    const wholesale = product(1, {}, { list_price: 100, bulk_price: 80, bulk_minimum: 3 })
    const inSale = draftWith(
      { type: 'productAdded', productId: 1 },
      { type: 'quantityTyped', productId: 1, text: '2' },
    )
    const [row] = rowsOf([wholesale], { draft: inSale, pricingSettings: SETTINGS_ON })
    expect(row?.pricing).toMatchObject({ rule: 'list', pricePerGram: 100, lineTotal: 200 })
    const atMinimum = draftWith(
      { type: 'productAdded', productId: 1 },
      { type: 'quantityTyped', productId: 1, text: '3' },
    )
    const [bulk] = rowsOf([wholesale], { draft: atMinimum, pricingSettings: SETTINGS_ON })
    expect(bulk?.pricing).toMatchObject({ rule: 'bulk', pricePerGram: 80, lineTotal: 240 })
  })

  it('prices a row outside the sale on the whole sale basis plus one step', () => {
    const wholesale = (id: number) => product(id, {}, { list_price: 100, bulk_price: 80, bulk_minimum: 3 })
    const draft = draftWith(
      { type: 'productAdded', productId: 1 },
      { type: 'quantityTyped', productId: 1, text: '2' },
    )
    const [, outside] = rowsOf([wholesale(1), wholesale(2)], { draft, pricingSettings: SETTINGS_ON })
    expect(outside?.pricing).toMatchObject({ rule: 'bulk', pricePerGram: 80, lineTotal: 80 })
  })

  it('a row in the sale equals its line, a gift line and a special price line included', () => {
    const products = [product(1, {}, { bulk_price: 80, bulk_minimum: 1 }), product(2), product(3)]
    const draft: DraftState = {
      ...EMPTY,
      lines: [
        { productId: 1, quantityHundredths: 150, gift: false, specialPrice: null },
        { productId: 2, quantityHundredths: 100, gift: true, specialPrice: null },
        { productId: 3, quantityHundredths: 200, gift: false, specialPrice: 450 },
      ],
    }
    const rows = rowsOf(products, { draft, pricingSettings: SETTINGS_ON })
    const lines = pricedDraftLines({ lines: draft.lines, products, customerTypeId: null, pricingSettings: SETTINGS_ON })
    expect(rows.map((row) => row.pricing)).toEqual(products.map((item) => lines.get(String(item.id))?.pricing))
    expect(rows.map((row) => (row.pricing === 'pending' || row.pricing === null ? row.pricing : row.pricing.rule))).toEqual([
      'bulk',
      'gift',
      'special',
    ])
  })

  it('a half-typed line (quantity 0, special price 0) shows No price and does not change another line', () => {
    const products = [1, 2, 3, 4].map((id) => product(id, {}, { bulk_price: 80, bulk_minimum: 2 }))
    const draft: DraftState = {
      ...EMPTY,
      lines: [
        { productId: 1, quantityHundredths: 100, gift: false, specialPrice: null },
        { productId: 2, quantityHundredths: 0, gift: false, specialPrice: null },
        { productId: 3, quantityHundredths: 100, gift: false, specialPrice: 0 },
      ],
    }
    const rows = rowsOf(products, { draft, pricingSettings: SETTINGS_ON })
    expect(rows.map((row) => row.pricing === null ? null : row.pricing === 'pending' ? row.pricing : row.pricing.rule)).toEqual([
      'list',
      null,
      null,
      'bulk',
    ])
  })

  it('a row outside the sale and the same product after productAdded give the same type-stamped price', () => {
    const typed = (id: number): Variety => ({
      ...product(id, {}, { list_price: 100, bulk_price: 90, bulk_minimum: 1 }),
      current_price: {
        ...product(id, {}, { list_price: 100, bulk_price: 90, bulk_minimum: 1 }).current_price!,
        type_prices: [{ customer_type_id: 4, price: 60 }],
      },
    })
    const products = [typed(1)]
    for (const customerTypeId of [4, null]) {
      const [outside] = rowsOf(products, { customerTypeId, pricingSettings: SETTINGS_ON })
      const added = saleDraftReducer(EMPTY, { type: 'productAdded', productId: 1 })
      const [inside] = rowsOf(products, { draft: added, customerTypeId, pricingSettings: SETTINGS_ON })
      expect(outside?.pricing).toEqual(inside?.pricing)
      expect(outside?.pricing).toEqual(
        pricedWithType(
          priceLines({ lines: priceLinesInputOf(saleLineInputsOf(added.lines)), products, customerTypeId, pricingSettings: SETTINGS_ON })[0]?.pricing ?? null,
          customerTypeId,
        ),
      )
    }
    const [typedRow] = rowsOf(products, { customerTypeId: 4, pricingSettings: SETTINGS_ON })
    expect(typedRow?.pricing).toMatchObject({ rule: 'type', customerTypeId: 4, pricePerGram: 60 })
    const [untyped] = rowsOf(products, { customerTypeId: null, pricingSettings: SETTINGS_ON })
    expect(untyped?.pricing).toMatchObject({ rule: 'bulk', customerTypeId: null })
  })

  it('prices a line at the cap at exactly that quantity', () => {
    const atCap = draftWith(
      { type: 'productAdded', productId: 1 },
      { type: 'quantityTyped', productId: 1, text: '9999999999999.99' },
    )
    expect(atCap.lines[0]?.quantityHundredths).toBe(MAX_QUANTITY_HUNDREDTHS)
    const [row] = rowsOf([product(1, {}, { list_price: 1 })], { draft: atCap })
    expect(row?.pricing).toMatchObject({ rule: 'list', lineTotal: 10_000_000_000_000 })
  })

  it('applies the bulk price only when bulk pricing is on', () => {
    const wholesale = product(1, {}, { list_price: 100, bulk_price: 80, bulk_minimum: 1 })
    const [off] = rowsOf([wholesale], { pricingSettings: { bulk: false, vip: true } })
    const [on] = rowsOf([wholesale], { pricingSettings: { bulk: true, vip: false } })
    expect(off?.pricing).toMatchObject({ rule: 'list', pricePerGram: 100 })
    expect(on?.pricing).toMatchObject({ rule: 'bulk', pricePerGram: 80 })
  })

  it('applies the Customer-type price only when the switch is on and the customer has a type', () => {
    const typed: Variety = {
      ...product(1),
      current_price: {
        ...product(1).current_price!,
        type_prices: [{ customer_type_id: 4, price: 60 }],
      },
    }
    const [off] = rowsOf([typed], { customerTypeId: 4, pricingSettings: { bulk: true, vip: false } })
    const [on] = rowsOf([typed], { customerTypeId: 4, pricingSettings: { bulk: false, vip: true } })
    const [noType] = rowsOf([typed], { customerTypeId: null, pricingSettings: SETTINGS_ON })
    expect(off?.pricing).toMatchObject({ rule: 'list', pricePerGram: 100 })
    expect(on?.pricing).toMatchObject({ rule: 'type', pricePerGram: 60, customerTypeId: 4 })
    expect(noType?.pricing).toMatchObject({ rule: 'list', pricePerGram: 100 })
  })

  it('gives no pricing for a product with no current price', () => {
    const [row] = rowsOf([product(1, { current_price: null })])
    expect(row?.pricing).toBeNull()
  })

  it('leaves archived products out', () => {
    const rows = rowsOf([product(1), product(2, { archived: true }), product(3)])
    expect(rows.map((row) => row.id)).toEqual([1, 3])
  })

  it('carries name, id and the stock figure and status of each product', () => {
    const [row] = rowsOf([product(5, { name: 'Rosa' })], {
      stock: [stockOf(5, { quantity: 12, status: 'low' })],
    })
    expect(row).toMatchObject({ id: 5, name: 'Rosa', stock: { quantity: 12, status: 'low' } })
  })

  it('gives stock null for a product the stock view has no row for', () => {
    const [row] = rowsOf([product(1)], { stock: [stockOf(2)] })
    expect(row?.stock).toBeNull()
  })

  it('throws on a malformed bulk minimum instead of giving no price', () => {
    const broken = product(1, {}, { bulk_price: 80, bulk_minimum: 1.005 })
    expect(() => rowsOf([broken])).toThrow('toHundredths expects grams already validated by parse.ts')
  })
})

describe('pricedRows with a pending Customer type', () => {
  it('gives a pending row per Product, with no price figure and no archived Product', () => {
    const rows = rowsOf([product(1), product(2, { archived: true }), product(3, { current_price: null })], {
      customerTypeId: 'pending',
      pricingSettings: SETTINGS_ON,
    })
    expect(rows.map((row) => [row.id, row.pricing])).toEqual([
      [1, 'pending'],
      [3, 'pending'],
    ])
  })

  it('prices nothing: a malformed bulk minimum does not throw', () => {
    const rows = rowsOf([product(1, {}, { bulk_price: 80, bulk_minimum: 1.005 })], { customerTypeId: 'pending' })
    expect(rows.map((row) => row.pricing)).toEqual(['pending'])
  })

  it('keeps name and stock of each row', () => {
    const [row] = rowsOf([product(5, { name: 'Rosa' })], {
      customerTypeId: 'pending',
      stock: [stockOf(5, { quantity: 12, status: 'low' })],
    })
    expect(row).toMatchObject({ id: 5, name: 'Rosa', stock: { quantity: 12, status: 'low' } })
  })
})

describe('isAddable', () => {
  it('is false for No price and for a pending row, and true for a priced row', () => {
    const [priced] = rowsOf([product(1)])
    const [noPrice] = rowsOf([product(1, { current_price: null })])
    const [pending] = rowsOf([product(1)], { customerTypeId: 'pending' })
    expect(priced && isAddable(priced)).toBe(true)
    expect(noPrice && isAddable(noPrice)).toBe(false)
    expect(pending && isAddable(pending)).toBe(false)
  })
})

describe('pricedRows guards', () => {
  it('throws when pricing answers no line for a product in the sale instead of giving No price', () => {
    broken.priceSale = true
    const draft = draftWith({ type: 'productAdded', productId: 1 })
    expect(() => rowsOf([product(1)], { draft })).toThrow('pricing left no answer for a draft line')
  })
})

describe('visibleRows', () => {
  function named(...names: string[]) {
    return rowsOf(names.map((name, index) => product(index + 1, { name })))
  }

  it('ignores case, accents and surrounding or extra spaces when filtering', () => {
    const rows = named('Árbol', 'Aroma', 'Bruma')
    expect(visibleRows(rows, '  ARBOL ').map((row) => row.name)).toEqual(['Árbol'])
    expect(visibleRows(rows, 'ÁROMA').map((row) => row.name)).toEqual(['Aroma'])
    expect(visibleRows(rows, '   ').map((row) => row.name)).toHaveLength(3)
  })

  it('returns no rows for a query that matches nothing', () => {
    expect(visibleRows(named('Árbol', 'Aroma'), 'zzz')).toEqual([])
  })

  it('orders by name', () => {
    const rows = named('Bruma', 'Aroma', 'Árbol')
    expect(visibleRows(rows, '').map((row) => row.name)).toEqual(['Árbol', 'Aroma', 'Bruma'])
  })

  it('breaks a tie of names by id', () => {
    const rows = rowsOf([product(7, { name: 'Rosa' }), product(3, { name: 'Rosa' })])
    expect(visibleRows(rows, '').map((row) => row.id)).toEqual([3, 7])
  })
})
