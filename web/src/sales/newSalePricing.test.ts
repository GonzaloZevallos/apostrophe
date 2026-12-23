/**
 * `pricedSaleOf` and `newSaleReady` at their own seam: one `priceSale` per state, shipping only in the
 * totals, `complete` only for a sale that can be saved as typed. No DOM.
 */

import { afterEach, describe, expect, test, vi } from 'vitest'
import type { Variety } from '../screens/Variedades'
import {
  type CollectState,
  collectStateOf,
  collectViewOf,
  type CompleteSale,
  newSaleReady,
  pricedDraftLines,
  pricedSaleOf,
  type NewSaleInputs,
} from './newSalePricing'
import { tooManyDecimalsMessage } from '../api/amountRefusal'
import { SALES_TEXT } from '../copy/sales'
import * as pricing from './pricing'
import { draftLineOf, type DraftLine } from './saleDraft'
import { lineReadOf as readOf } from '../test/pricedLines'
import { shippingRefusalOf } from './shipping'
import { aProduct } from '../test/products'

/** Products 1 to 3 are in grams; any other id has no Product, so its line is refused. */
const lineReadOf = (lines: readonly DraftLine[]) => readOf(lines, (id) => (id <= 3 ? 'gram' : null))
const FORMAT = { symbol: '$', decimals: 0 }
const price = { id: 1, effective_from: '2026-09-01', list_price: 1000, bulk_price: null, bulk_minimum: null, vip_price: null }
const PRODUCTS: Variety[] = [
  aProduct({ id: 1, name: 'Rosa', archived: false, current_price: price }),
  aProduct({ id: 2, name: 'Sin precio', archived: false, current_price: null }),
]
const READY: NewSaleInputs = {
  status: 'ready',
  products: PRODUCTS,
  settings: { bulk: false, vip: false },
  mostSoldIds: [1],
  customerTypeId: null,
}
const PRICED_LINES: DraftLine[] = [{ ...draftLineOf(1), quantityText: '2' }]
const WITH_UNPRICED: DraftLine[] = [...PRICED_LINES, draftLineOf(2)]

function pricedOf(lines: DraftLine[], shipping: string, reads: NewSaleInputs = READY, format = FORMAT) {
  const result = pricedSaleOf({
    ...reads,
    lineRead: lineReadOf(lines),
    shipping,
    format,
    draftIds: lines.map((line) => line.productId),
  })
  if (result.kind !== 'priced') throw new Error('expected a priced sale')
  return result
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('complete', () => {
  test('blank shipping gives a priced sale and a complete one, with shipping 0', () => {
    const result = pricedOf(PRICED_LINES, '')
    expect(result.sale.lines).toHaveLength(1)
    expect(result.complete?.sale).toBe(result.sale)
    expect(result.complete?.sale.totals.shippingCharged).toBe(0)
  })

  test("'0' gives complete, the same object, whose total is the sum of the lines", () => {
    const result = pricedOf(PRICED_LINES, '0')
    expect(result.complete?.sale).toBe(result.sale)
    expect(result.complete?.sale.totals.shippingCharged).toBe(0)
    const sum = result.sale.lines.reduce((total, line) => total + (line.pricing?.lineTotal ?? 0), 0)
    expect(sum).toBeGreaterThan(0)
    expect(result.complete?.sale.totals.total).toBe(sum)
  })

  test("'500' puts the shipping into complete's totals", () => {
    const without = pricedOf(PRICED_LINES, '0')
    const result = pricedOf(PRICED_LINES, '500')
    expect(result.complete?.sale.totals.shippingCharged).toBe(500)
    expect(result.complete?.sale.totals.total).toBe((without.complete?.sale.totals.total ?? 0) + 500)
  })

  test("'abc' gives a priced sale and no complete", () => {
    const result = pricedOf(PRICED_LINES, 'abc')
    expect(result.sale.totals.total).toBe(pricedOf(PRICED_LINES, '0').sale.totals.total)
    expect(result.complete).toBeNull()
  })

  test('an unpriced line gives no complete while the sale is still priced', () => {
    const result = pricedOf(WITH_UNPRICED, '0')
    expect(result.sale.lines.map((line) => line.pricing === null)).toEqual([false, true])
    expect(result.complete).toBeNull()
  })

  test('the lines are the same for any shipping text', () => {
    const lines = pricedOf(PRICED_LINES, '').sale.lines
    expect(pricedOf(PRICED_LINES, '500').sale.lines).toEqual(lines)
    expect(pricedOf(PRICED_LINES, 'abc').sale.lines).toEqual(lines)
  })
})

describe('a refused line', () => {
  const REFUSED: DraftLine[] = [{ ...draftLineOf(1), quantityText: '2' }, draftLineOf(9)]

  test('gives no complete while the valid lines are still priced', () => {
    const result = pricedOf(REFUSED, '0')
    expect(result.sale.lines.map((line) => line.id)).toEqual(['1'])
    expect(result.complete).toBeNull()
    expect(result.unpricedIds).toEqual([9])
  })

  test.each([
    ['a refused line', [{ ...draftLineOf(1), quantityText: '2' }, draftLineOf(9)], '0', false],
    ['a no-price line', [{ ...draftLineOf(1), quantityText: '2' }, draftLineOf(2)], '0', false],
    ['an unreadable shipping', [{ ...draftLineOf(1), quantityText: '2' }], 'abc', false],
    ['all three', [{ ...draftLineOf(1), quantityText: '2' }, draftLineOf(2), draftLineOf(9)], 'abc', false],
    ['none of them', [{ ...draftLineOf(1), quantityText: '2' }], '0', true],
  ])('%s: complete is null exactly when unpriced or unreadable', (_name, lines, shipping, complete) => {
    const result = pricedOf(lines, shipping)
    expect(result.complete !== null).toBe(complete)
    if (result.complete !== null) {
      expect(result.unpricedIds).toEqual([])
      expect(result.complete.lines.map((line) => line.productId)).toEqual(
        result.complete.sale.lines.map((line) => Number(line.id)),
      )
    }
  })
})

describe('notReady', () => {
  const NOT_READY: [string, NewSaleInputs][] = [
    ['loading', { ...READY, status: 'loading' }],
    ['refreshing', { ...READY, status: 'refreshing' }],
    ['failed', { ...READY, status: 'failed' }],
    ['no products', { ...READY, products: null }],
    ['no settings', { ...READY, settings: null }],
    ['no suggestions', { ...READY, mostSoldIds: null }],
    ['loading with a pending Customer', { ...READY, status: 'loading', customerTypeId: 'pending' }],
    ['no settings with a pending Customer', { ...READY, settings: null, customerTypeId: 'pending' }],
  ]

  test.each(NOT_READY)('%s gives notReady', (_name, reads) => {
    expect(newSaleReady(reads)).toBe(false)
    expect(pricedSaleOf({ ...reads, lineRead: lineReadOf(PRICED_LINES), shipping: '0', format: FORMAT })).toEqual({ kind: 'notReady' })
  })

  test('everything in gives ready, with or without a Customer type', () => {
    expect(newSaleReady(READY)).toBe(true)
    expect(newSaleReady({ ...READY, customerTypeId: 7 })).toBe(true)
  })
})

describe('a pending Customer type', () => {
  const PENDING: NewSaleInputs = { ...READY, customerTypeId: 'pending' }
  const THREE: Variety[] = [
    ...PRODUCTS,
    aProduct({ id: 3, name: 'Otra', current_price: { ...price, id: 3, list_price: 2000 } }),
  ]
  const MIXED: DraftLine[] = [
    { ...draftLineOf(1), gift: true },
    { ...draftLineOf(2), quantityText: '3' },
    { ...{ ...draftLineOf(3), quantityText: '2' }, specialPrice: 700 },
  ]
  const pendingOf = (lines: DraftLine[], reads: NewSaleInputs = PENDING) =>
    pricedSaleOf({ ...reads, products: THREE, lineRead: lineReadOf(lines), shipping: '0', format: FORMAT })

  test('prices only the Gift and Special price lines, by product', () => {
    const result = pendingOf(MIXED)
    if (result.kind !== 'typePending') throw new Error('expected typePending')
    expect([...result.fixed.keys()]).toEqual([1, 3])
    expect(result.fixed.get(1)?.pricing).toMatchObject({ rule: 'gift', pricePerGram: 0 })
    expect(result.fixed.get(3)?.pricing).toMatchObject({ rule: 'special', customerTypeId: null })
    expect(result.fixed.get(2)).toBeUndefined()
  })

  test('a list or bulk line is not in fixed', () => {
    const result = pendingOf([draftLineOf(1)])
    expect(result).toEqual({ kind: 'typePending', fixed: new Map(), unpricedIds: [] })
  })

  test('removing the first Gift keeps the others on their own products', () => {
    const two: DraftLine[] = [
      { ...draftLineOf(1), gift: true },
      { ...draftLineOf(2), gift: true },
      { ...{ ...draftLineOf(3), quantityText: '2' }, specialPrice: 700 },
    ]
    const before = pendingOf(two)
    const after = pendingOf(two.slice(1))
    if (before.kind !== 'typePending' || after.kind !== 'typePending') throw new Error('expected typePending')
    expect(after.fixed.get(2)).toEqual(before.fixed.get(2))
    expect(after.fixed.get(3)).toEqual(before.fixed.get(3))
    expect(after.fixed.get(1)).toBeUndefined()
  })

  test('the one priceSale call is for those lines, with no type', () => {
    const spy = vi.spyOn(pricing, 'priceSale')
    pendingOf(MIXED)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy.mock.calls[0]?.[0].lines.map((line) => line.productId)).toEqual([1, 3])
    expect(spy.mock.calls[0]?.[0].customerTypeId).toBeNull()
    expect(newSaleReady(PENDING)).toBe(false)
  })

  test('collectStateOf is loading while every line has a price on the date', () => {
    expect(collectStateOf(pendingOf([draftLineOf(1)]), nameOf)).toEqual({ kind: 'loading' })
  })

  test('a line with no price on the date is known without the type: collectStateOf names it, in draft order', () => {
    // Product 9 is not offered, so its line is refused; product 2 has no price that day.
    const lines = [draftLineOf(9), draftLineOf(1), { ...draftLineOf(3), specialPrice: 700 }, draftLineOf(2)]
    const result = pricedSaleOf({ ...PENDING, products: THREE, lineRead: lineReadOf(lines), shipping: '0', format: FORMAT, draftIds: [9, 1, 3, 2] })
    expect(collectStateOf(result, (id) => `product ${id}`)).toEqual({
      kind: 'unpriced',
      lines: [
        { id: 9, name: 'product 9' },
        { id: 2, name: 'product 2' },
      ],
    })
  })
})

describe('priceSale calls', () => {
  test('one for a complete state, one for an unpriced line, none for notReady', () => {
    const spy = vi.spyOn(pricing, 'priceSale')

    pricedOf(PRICED_LINES, '0')
    expect(spy).toHaveBeenCalledTimes(1)

    spy.mockClear()
    pricedOf(WITH_UNPRICED, '0')
    expect(spy).toHaveBeenCalledTimes(1)

    spy.mockClear()
    pricedSaleOf({ ...READY, status: 'loading', lineRead: lineReadOf(PRICED_LINES), shipping: '0', format: FORMAT })
    expect(spy).not.toHaveBeenCalled()
  })
})

const NAMES = new Map([
  [1, 'Rosa'],
  [2, 'Sin precio'],
  [3, 'Otra sin precio'],
])
function nameOf(id: number): string {
  const name = NAMES.get(id)
  if (name === undefined) throw new Error('no name for product')
  return name
}
const NOT_READY_PRICING = pricedSaleOf({ ...READY, status: 'loading', lineRead: lineReadOf([]), shipping: '0', format: FORMAT })
const PRODUCTS_WITH_THIRD: Variety[] = [...PRODUCTS, aProduct({ id: 3, name: 'Otra sin precio', archived: false, current_price: null })]
const READY_WITH_THIRD: NewSaleInputs = { ...READY, products: PRODUCTS_WITH_THIRD }

describe('collectStateOf', () => {
  test('a Gift line and a Special price line on a no-price date stay priced', () => {
    const lines: DraftLine[] = [
      { ...draftLineOf(2), gift: true },
      { ...draftLineOf(3), specialPrice: 700 },
    ]
    const state = collectStateOf(pricedOf(lines, '0', READY_WITH_THIRD), nameOf)
    expect(state.kind).toBe('ready')
  })

  test('the unpriced lines are named by nameOf, in draft order', () => {
    const lines = [draftLineOf(3), draftLineOf(1), draftLineOf(2)]
    expect(collectStateOf(pricedOf(lines, '0', READY_WITH_THIRD), nameOf)).toEqual({
      kind: 'unpriced',
      lines: [
        { id: 3, name: 'Otra sin precio' },
        { id: 2, name: 'Sin precio' },
      ],
    })
  })

  test('a refused line is named like a no-price line, and the two keep draft order', () => {
    // Product 9 has no Product (refused), product 2 has no price, product 3 has no price: draft order 3, 9, 1, 2.
    const lines = [draftLineOf(3), draftLineOf(9), draftLineOf(1), draftLineOf(2)]
    const names = (id: number) => (id === 9 ? 'Gone' : nameOf(id))
    expect(collectStateOf(pricedOf(lines, '0', READY_WITH_THIRD), names)).toEqual({
      kind: 'unpriced',
      lines: [
        { id: 3, name: 'Otra sin precio' },
        { id: 9, name: 'Gone' },
        { id: 2, name: 'Sin precio' },
      ],
    })
  })

  test('a refused line with a readable shipping gives unpriced with its name', () => {
    const lines = [draftLineOf(1), draftLineOf(9)]
    expect(collectStateOf(pricedOf(lines, '0'), () => 'Gone')).toEqual({
      kind: 'unpriced',
      lines: [{ id: 9, name: 'Gone' }],
    })
  })

  test('an unreadable shipping with every line priced is shippingInvalid', () => {
    expect(collectStateOf(pricedOf(PRICED_LINES, 'abc'), nameOf)).toEqual({ kind: 'shippingInvalid' })
  })

  test('a blank shipping with every line priced is ready', () => {
    expect(collectStateOf(pricedOf(PRICED_LINES, ''), nameOf).kind).toBe('ready')
  })

  describe('shipping text: the refusal helper and the pricing give one answer', () => {
    const TEXTS = ['', '  ', '0', '-5', '1,234', '12,345', '1,2345', 'abc']
    const BLANK_OR_ZERO = new Set(['', '  ', '0'])
    const rows = [0, 2].flatMap((decimals) => TEXTS.map((text) => ({ decimals, text })))
    const sumOfLines = (lines: DraftLine[], format: { symbol: string; decimals: number }) =>
      pricedOf(lines, '0', READY, format).sale.lines.reduce((total, line) => total + (line.pricing?.lineTotal ?? 0), 0)

    test.each(rows)('$text at $decimals decimals', ({ decimals, text }) => {
      const format = { symbol: '$', decimals }
      const refusal = shippingRefusalOf(text, format)
      const state = collectStateOf(pricedOf(PRICED_LINES, text, READY, format), nameOf)

      expect(state.kind === 'shippingInvalid').toBe(refusal !== null)
      if (BLANK_OR_ZERO.has(text)) {
        expect(refusal).toBeNull()
        expect(state.kind).toBe('ready')
        if (state.kind !== 'ready') return
        expect(state.sale.totals.shippingCharged).toBe(0)
        expect(state.sale.totals.total).toBe(sumOfLines(PRICED_LINES, format))
      } else if (text === '-5' || text === 'abc' || decimals === 0) {
        expect(refusal).toBe(SALES_TEXT.shippingNotNegative)
      } else {
        expect(refusal).toBe(tooManyDecimalsMessage(format))
      }
    })
  })

  test('an unpriced line and an unreadable shipping give unpriced', () => {
    expect(collectStateOf(pricedOf(WITH_UNPRICED, 'abc'), nameOf)).toEqual({
      kind: 'unpriced',
      lines: [{ id: 2, name: 'Sin precio' }],
    })
  })

  test('a sale not ready gives loading', () => {
    expect(NOT_READY_PRICING.kind).toBe('notReady')
    expect(collectStateOf(NOT_READY_PRICING, nameOf)).toEqual({ kind: 'loading' })
  })

  test('a complete sale gives ready with that sale', () => {
    const priced = pricedOf(PRICED_LINES, '0')
    const state = collectStateOf(priced, nameOf)
    expect(state).toEqual({ kind: 'ready', sale: priced.complete?.sale })
  })
})

describe('collectViewOf', () => {
  /** A real complete sale of `hundredths` of Rosa at 1000 a unit, so its goods total is 10 * hundredths. */
  const sale = (hundredths: number, shipping = '0'): CompleteSale => {
    const { complete } = pricedOf([{ ...draftLineOf(1), quantityText: (hundredths / 100).toFixed(2).replace('.', ',') }], shipping)
    if (complete === null) throw new Error('expected a complete sale')
    return complete.sale
  }
  const SNAPSHOT = { date: '2026-10-01', total: sale(100).totals.goods }
  const view = (collectState: CollectState, date = SNAPSHOT.date) => collectViewOf({ collectState, snapshot: SNAPSHOT, date })
  const READY_STATE: CollectState = { kind: 'ready', sale: sale(100) }
  const UNPRICED = [{ id: 2, name: 'Sin precio' }]

  test.each<[string, CollectState, ReturnType<typeof view>]>([
    ['loading', { kind: 'loading' }, { figure: { kind: 'loading' }, warnings: [], note: null, canSend: false }],
    [
      'unpriced',
      { kind: 'unpriced', lines: UNPRICED },
      { figure: { kind: 'none' }, warnings: UNPRICED, note: null, canSend: false },
    ],
    ['shippingInvalid', { kind: 'shippingInvalid' }, { figure: { kind: 'none' }, warnings: [], note: null, canSend: false }],
    ['ready', READY_STATE, { figure: { kind: 'total', total: sale(100).totals.total }, warnings: [], note: null, canSend: true }],
  ])('%s', (_name, collectState, expected) => {
    expect(view(collectState)).toEqual(expected)
  })

  test('a date change gives no note while the state is not ready, whatever the total', () => {
    for (const state of [{ kind: 'loading' }, { kind: 'unpriced', lines: UNPRICED }, { kind: 'shippingInvalid' }] as const) {
      expect(view(state, '2026-09-20').note).toBeNull()
    }
  })

  test('a shipping-only change gives no note', () => {
    expect(view({ kind: 'ready', sale: sale(150) }).note).toBeNull()
  })

  test('the date changed and back, with a different total, gives no note', () => {
    expect(view({ kind: 'ready', sale: sale(150) }, SNAPSHOT.date).note).toBeNull()
  })

  test('a different date with the same total gives no note', () => {
    expect(view(READY_STATE, '2026-09-20').note).toBeNull()
  })

  test('a different date with a different total gives the note', () => {
    expect(view({ kind: 'ready', sale: sale(150) }, '2026-09-20').note).toEqual({
      date: '2026-09-20',
      oldTotal: SNAPSHOT.total,
      newTotal: sale(150).totals.goods,
    })
  })

  test('with shipping above 0 the figure is the full total and the note compares goods', () => {
    const shipped = sale(150, '500')
    expect(shipped.totals.total).not.toBe(shipped.totals.goods)
    const shown = view({ kind: 'ready', sale: shipped }, '2026-09-20')
    expect(shown.figure).toEqual({ kind: 'total', total: shipped.totals.total })
    expect(shown.note).toEqual({ date: '2026-09-20', oldTotal: SNAPSHOT.total, newTotal: shipped.totals.goods })
  })

  test('a date and shipping change at the same prices gives no note', () => {
    const shipped = sale(100, '500')
    expect(shipped.totals.total).not.toBe(SNAPSHOT.total)
    expect(view({ kind: 'ready', sale: shipped }, '2026-09-20').note).toBeNull()
  })

  test('a price rise exactly cancelled by a shipping drop still gives the note', () => {
    const before = sale(100, '500')
    const after = sale(150)
    expect(after.totals.total).toBe(before.totals.total)
    expect(after.totals.goods).not.toBe(before.totals.goods)
    expect(view({ kind: 'ready', sale: after }, '2026-09-20').note).toEqual({
      date: '2026-09-20',
      oldTotal: SNAPSHOT.total,
      newTotal: after.totals.goods,
    })
  })

  test('loading shows no figure and cannot send', () => {
    const loading = view({ kind: 'loading' }, '2026-09-20')
    expect(loading.figure).toEqual({ kind: 'loading' })
    expect(loading.note).toBeNull()
    expect(loading.canSend).toBe(false)
  })
})

describe('pricedDraftLines', () => {
  const wholesale = (id: number): Variety =>
    aProduct({
      id,
      name: `Mayorista ${id}`,
      current_price: { ...price, id, list_price: 1000, bulk_price: 800, bulk_minimum: 10 },
    })
  const run = (lines: DraftLine[]) =>
    pricedDraftLines({
      lines: lineReadOf(lines).priced,
      products: [wholesale(1), wholesale(2)],
      customerTypeId: null,
      pricingSettings: { bulk: true, vip: true },
    })

  test('two lines that reach the minimum together are both bulk, keyed by line id', () => {
    const result = run([{ ...draftLineOf(1), quantityText: '5' }, { ...draftLineOf(2), quantityText: '5' }])
    expect(result.get('1')?.pricing).toMatchObject({ rule: 'bulk', pricePerGram: 800 })
    expect(result.get('2')?.pricing).toMatchObject({ rule: 'bulk', pricePerGram: 800 })
  })

  test('the same two lines one hundredth short are both list', () => {
    const result = run([{ ...draftLineOf(1), quantityText: '5' }, { ...draftLineOf(2), quantityText: '4,99' }])
    expect(result.get('1')?.pricing).toMatchObject({ rule: 'list' })
    expect(result.get('2')?.pricing).toMatchObject({ rule: 'list' })
  })

  test('a refused line is not priced and adds nothing to the Bulk basis of the others', () => {
    // Product 9 has no Unit, so its line is refused: 500 + 499 is one hundredth short of the minimum.
    const result = run([{ ...draftLineOf(1), quantityText: '5' }, { ...draftLineOf(2), quantityText: '4,99' }, { ...draftLineOf(9), quantityText: '5' }])
    expect([...result.keys()]).toEqual(['1', '2'])
    expect(result.get('1')?.pricing).toMatchObject({ rule: 'list' })
    expect(result.get('2')?.pricing).toMatchObject({ rule: 'list' })
  })
})
