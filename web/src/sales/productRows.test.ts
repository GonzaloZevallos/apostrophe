import { afterEach, describe, expect, it, vi } from 'vitest'
import type { VarietyStock } from '../api/stock'
import type { Variety } from '../screens/Variedades'
import { isAddable, pricedRows, visibleRows } from './productRows'
import { QUANTITY_CEILING_HUNDREDTHS } from '../domain/stockUnit'
import { type DraftState, draftLineOf, initialDraft, saleDraftReducer } from './saleDraft'
import { pricedDraftLines } from './newSalePricing'
import { priceLines, pricedWithType, priceLinesInputOf } from './pricing'
import { saleLineInputsOf } from './saleLines'
import { lineReadOf } from '../test/pricedLines'

// A pass-through wrapper that a test switches to a broken collaborator, to reach the guard that only
// fires when `priceSale` breaks its contract.
const broken = vi.hoisted(() => ({ priceSale: false }))

vi.mock('./saveKey')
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
    photo_version: null,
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

/** Every Product is in grams, except those whose id `refused` lists: they have no Unit, so their line is refused. */
function readOf(draft: DraftState, refused: readonly number[] = []) {
  return lineReadOf(draft.lines, (id) => (refused.includes(id) ? null : 'gram'))
}

function rowsOf(
  products: Variety[],
  over: {
    draft?: DraftState
    refused?: readonly number[]
    pricingSettings?: typeof SETTINGS_ON
    customerTypeId?: number | null | 'pending'
    stock?: VarietyStock[]
  } = {},
) {
  return pricedRows({
    products,
    stock: over.stock ?? products.map((item) => stockOf(item.id)),
    lineRead: readOf(over.draft ?? EMPTY, over.refused),
    nameOf: (id) => products.find((item) => item.id === id)?.name ?? `Last known ${id}`,
    customerTypeId: over.customerTypeId ?? null,
    pricingSettings: over.pricingSettings ?? SETTINGS_OFF,
  })
}

describe('pricedRows', () => {
  it('prices a new line at the quantity the draft gives a product added', () => {
    const added = saleDraftReducer(EMPTY, { type: 'productAdded', productId: 1 })
    const defaultQuantity = added.lines[0]?.quantityText
    const [row] = rowsOf([product(1, {}, { list_price: 7 })])
    expect(defaultQuantity).toBe('1')
    expect(row?.pricing).toMatchObject({ rule: 'list', pricePerGram: 7 })
    // The default quantity is the draft's: the bulk minimum set at exactly that quantity applies.
    const [bulkRow] = rowsOf(
      [product(1, {}, { list_price: 100, bulk_price: 80, bulk_minimum: 1 })],
      { pricingSettings: SETTINGS_ON },
    )
    expect(bulkRow?.pricing).toMatchObject({ rule: 'bulk', pricePerGram: 80 })
  })

  it('shows a product already in the sale the price of its own line, not its line plus a step', () => {
    const wholesale = product(1, {}, { list_price: 100, bulk_price: 80, bulk_minimum: 3 })
    const inSale = draftWith(
      { type: 'productAdded', productId: 1 },
      { type: 'quantityWritten', productId: 1, text: '2', checked: false },
    )
    const [row] = rowsOf([wholesale], { draft: inSale, pricingSettings: SETTINGS_ON })
    expect(row?.pricing).toMatchObject({ rule: 'list', pricePerGram: 100, lineTotal: 200 })
    const atMinimum = draftWith(
      { type: 'productAdded', productId: 1 },
      { type: 'quantityWritten', productId: 1, text: '3', checked: false },
    )
    const [bulk] = rowsOf([wholesale], { draft: atMinimum, pricingSettings: SETTINGS_ON })
    expect(bulk?.pricing).toMatchObject({ rule: 'bulk', pricePerGram: 80, lineTotal: 240 })
  })

  it('prices a row outside the sale on the whole sale basis plus one step', () => {
    const wholesale = (id: number) => product(id, {}, { list_price: 100, bulk_price: 80, bulk_minimum: 3 })
    const draft = draftWith(
      { type: 'productAdded', productId: 1 },
      { type: 'quantityWritten', productId: 1, text: '2', checked: false },
    )
    const [, outside] = rowsOf([wholesale(1), wholesale(2)], { draft, pricingSettings: SETTINGS_ON })
    expect(outside?.pricing).toMatchObject({ rule: 'bulk', pricePerGram: 80, lineTotal: 80 })
  })

  it('a row in the sale equals its line, a gift line and a special price line included', () => {
    const products = [product(1, {}, { bulk_price: 80, bulk_minimum: 1 }), product(2), product(3)]
    const draft: DraftState = {
      ...EMPTY,
      lines: [
        { ...draftLineOf(1), quantityText: '1,5' },
        { ...draftLineOf(2), quantityText: '1', gift: true },
        { ...draftLineOf(3), quantityText: '2', specialPrice: 450 },
      ],
    }
    const rows = rowsOf(products, { draft, pricingSettings: SETTINGS_ON })
    const lines = pricedDraftLines({ lines: readOf(draft).priced, products, customerTypeId: null, pricingSettings: SETTINGS_ON })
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
        { ...draftLineOf(1), quantityText: '1' },
        { ...draftLineOf(2), quantityText: '0' },
        { ...draftLineOf(3), quantityText: '1', specialPrice: 0 },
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
          priceLines({ lines: priceLinesInputOf(saleLineInputsOf(readOf(added).priced)), products, customerTypeId, pricingSettings: SETTINGS_ON })[0]?.pricing ?? null,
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
      { type: 'quantityWritten', productId: 1, text: '9999999999999,99', checked: false },
    )
    expect(atCap.lines[0]?.quantityText).toBe('9999999999999,99')
    expect(QUANTITY_CEILING_HUNDREDTHS - 1).toBe(999_999_999_999_999)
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

describe('pricedRows with a refused line', () => {
  const wholesale = (id: number) => product(id, {}, { list_price: 100, bulk_price: 80, bulk_minimum: 3 })
  /** The draft with one line per id, each typed at `grams` (the first argument). */
  const draftOf = (grams: number, ...ids: number[]) =>
    ids.reduce(
      (state, id) =>
        saleDraftReducer(saleDraftReducer(state, { type: 'productAdded', productId: id }), {
          type: 'quantityWritten',
          productId: id,
          text: String(grams),
          checked: false,
        }),
      EMPTY,
    )
  const pricingOf = (rows: ReturnType<typeof rowsOf>, id: number) => rows.find((row) => row.id === id)?.pricing

  it('prices two lines that reach the Bulk minimum only together with the refused one at list, as with it removed', () => {
    // 1 + 1 + 1 grams reach the minimum of 3 only with the refused line counted.
    const products = [wholesale(1), wholesale(2), wholesale(3)]
    const allThree = rowsOf(products, { draft: draftOf(1, 1, 2, 3), pricingSettings: SETTINGS_ON })
    expect(pricingOf(allThree, 1)).toMatchObject({ rule: 'bulk' })
    const withRefused = rowsOf(products, { draft: draftOf(1, 1, 2, 3), refused: [3], pricingSettings: SETTINGS_ON })
    const removed = rowsOf(products, { draft: draftOf(1, 1, 2), pricingSettings: SETTINGS_ON })
    expect(pricingOf(withRefused, 1)).toMatchObject({ rule: 'list', pricePerGram: 100 })
    expect(pricingOf(withRefused, 2)).toMatchObject({ rule: 'list', pricePerGram: 100 })
    expect(pricingOf(withRefused, 3)).toBeNull()
    expect(withRefused.filter((row) => row.id !== 3).map((row) => row.pricing)).toEqual(
      removed.filter((row) => row.id !== 3).map((row) => row.pricing),
    )
  })

  it('keeps the last known name and a null stock for a refused id the products no longer list', () => {
    const rows = pricedRows({
      products: [product(1)],
      stock: [stockOf(1)],
      lineRead: readOf(draftOf(2, 1, 9), [9]),
      nameOf: (id) => (id === 9 ? 'Gone Rosa' : `Product ${id}`),
      customerTypeId: null,
      pricingSettings: SETTINGS_OFF,
    })
    expect(rows.find((row) => row.id === 9)).toEqual({ id: 9, name: 'Gone Rosa', stock: null, pricing: null })
    expect(rows.map((row) => row.id).sort()).toEqual([1, 9])
  })

  it('gives No price to the refused line and nothing priced to the rest while the Customer type is pending', () => {
    const rows = rowsOf([wholesale(1), wholesale(2)], {
      draft: draftOf(2, 1, 2),
      refused: [2],
      customerTypeId: 'pending',
      pricingSettings: SETTINGS_ON,
    })
    expect(rows.map((row) => [row.id, row.pricing])).toEqual([
      [1, 'pending'],
      [2, null],
    ])
  })

  it('still throws for a priced line pricing left unanswered, next to a refused one', () => {
    broken.priceSale = true
    expect(() => rowsOf([wholesale(1), wholesale(2)], { draft: draftOf(2, 1, 2), refused: [2] })).toThrow(
      'pricing left no answer for a draft line',
    )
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
