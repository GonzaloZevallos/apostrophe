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
  type CompletePricing,
  type LineProblem,
  lineProblemsOf,
  type LineRead,
  newSaleReady,
  pricedDraftLines,
  pricedSaleOf,
  type NewSaleInputs,
  type NewSalePricing,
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

  test('a pending Customer type alone is waiting', () => {
    expect(stateOf(pendingOf([draftLineOf(1)]))).toEqual({ kind: 'waiting' })
  })

  test('a line with no price on the date is known without the type: collectStateOf names it, in draft order', () => {
    // Product 9 is not offered, so its line is refused; product 2 has no price that day.
    const lines = [draftLineOf(9), draftLineOf(1), { ...draftLineOf(3), specialPrice: 700 }, draftLineOf(2)]
    const result = pricedSaleOf({ ...PENDING, products: THREE, lineRead: lineReadOf(lines), shipping: '0', format: FORMAT, draftIds: [9, 1, 3, 2] })
    const lineProblems = lineProblemsOf({ lines, lineRead: lineReadOf(lines), dateProducts: THREE })
    expect(stateOf(result, { name: (id) => `product ${id}`, lineProblems })).toEqual({
      kind: 'fix',
      warnings: [
        { productId: 9, name: 'product 9', cause: 'noPrice' },
        { productId: 2, name: 'product 2', cause: 'noPrice' },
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

/** `collectStateOf` as Collect calls it: `shipping` is the text the pricing was built with. */
function stateOf(
  pricing: NewSalePricing,
  {
    lineProblems = [],
    name = nameOf,
    shipping = '0',
    format = FORMAT,
  }: { lineProblems?: LineProblem[]; name?: (id: number) => string; shipping?: string; format?: typeof FORMAT } = {},
) {
  return collectStateOf({ pricing, lineProblems, shipping, format, nameOf: name })
}

/** The problems of `lines` once the date's Products (`dateProducts`) are in. */
const problemsFor = (lines: DraftLine[], dateProducts: Variety[] | null = PRODUCTS_WITH_THIRD) =>
  lineProblemsOf({ lines, lineRead: lineReadOf(lines), dateProducts })

describe('collectStateOf', () => {
  test('a Gift line and a Special price line on a no-price date stay priced', () => {
    const lines: DraftLine[] = [
      { ...draftLineOf(2), gift: true },
      { ...draftLineOf(3), specialPrice: 700 },
    ]
    expect(stateOf(pricedOf(lines, '0', READY_WITH_THIRD)).kind).toBe('ready')
  })

  test('the unpriced lines are named by nameOf, in draft order', () => {
    const lines = [draftLineOf(3), draftLineOf(1), draftLineOf(2)]
    expect(stateOf(pricedOf(lines, '0', READY_WITH_THIRD), { lineProblems: problemsFor(lines) })).toEqual({
      kind: 'fix',
      warnings: [
        { productId: 3, name: 'Otra sin precio', cause: 'noPrice' },
        { productId: 2, name: 'Sin precio', cause: 'noPrice' },
      ],
    })
  })

  test('a refused line is named like a no-price line, and the two keep draft order', () => {
    // Product 9 has no Product (refused), product 2 has no price, product 3 has no price: draft order 3, 9, 1, 2.
    const lines = [draftLineOf(3), draftLineOf(9), draftLineOf(1), draftLineOf(2)]
    const names = (id: number) => (id === 9 ? 'Gone' : nameOf(id))
    expect(stateOf(pricedOf(lines, '0', READY_WITH_THIRD), { name: names, lineProblems: problemsFor(lines) })).toEqual({
      kind: 'fix',
      warnings: [
        { productId: 3, name: 'Otra sin precio', cause: 'noPrice' },
        { productId: 9, name: 'Gone', cause: 'noPrice' },
        { productId: 2, name: 'Sin precio', cause: 'noPrice' },
      ],
    })
  })

  test('a refused line with a readable shipping gives fix with its name', () => {
    const lines = [draftLineOf(1), draftLineOf(9)]
    expect(stateOf(pricedOf(lines, '0'), { name: () => 'Gone', lineProblems: problemsFor(lines) })).toEqual({
      kind: 'fix',
      warnings: [{ productId: 9, name: 'Gone', cause: 'noPrice' }],
    })
  })

  test('an unreadable shipping with every line priced is fix with no warnings', () => {
    expect(stateOf(pricedOf(PRICED_LINES, 'abc'), { shipping: 'abc' })).toEqual({ kind: 'fix', warnings: [] })
  })

  test('a blank shipping with every line priced is ready', () => {
    expect(stateOf(pricedOf(PRICED_LINES, ''), { shipping: '' }).kind).toBe('ready')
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
      const state = stateOf(pricedOf(PRICED_LINES, text, READY, format), { shipping: text, format })

      expect(state.kind === 'fix').toBe(refusal !== null)
      if (BLANK_OR_ZERO.has(text)) {
        expect(refusal).toBeNull()
        expect(state.kind).toBe('ready')
        if (state.kind !== 'ready') return
        expect(state.complete.sale.totals.shippingCharged).toBe(0)
        expect(state.complete.sale.totals.total).toBe(sumOfLines(PRICED_LINES, format))
      } else if (text === '-5' || text === 'abc' || decimals === 0) {
        expect(refusal).toBe(SALES_TEXT.shippingNotNegative)
      } else {
        expect(refusal).toBe(tooManyDecimalsMessage(format))
      }
    })
  })

  test('two causes at once are fix, with the line named and the shipping left to its own refusal', () => {
    expect(stateOf(pricedOf(WITH_UNPRICED, 'abc'), { shipping: 'abc', lineProblems: problemsFor(WITH_UNPRICED) })).toEqual({
      kind: 'fix',
      warnings: [{ productId: 2, name: 'Sin precio', cause: 'noPrice' }],
    })
  })

  test('a sale not ready with nothing to fix is waiting', () => {
    expect(NOT_READY_PRICING.kind).toBe('notReady')
    expect(stateOf(NOT_READY_PRICING)).toEqual({ kind: 'waiting' })
  })

  test('a refused shipping is fix even while the sale is not ready', () => {
    expect(stateOf(NOT_READY_PRICING, { shipping: '-5' })).toEqual({ kind: 'fix', warnings: [] })
  })

  test('a pending Customer type with an unpriced line is fix', () => {
    const pending = pricedSaleOf({ ...READY, customerTypeId: 'pending', lineRead: lineReadOf(WITH_UNPRICED), shipping: '0', format: FORMAT })
    expect(pending.kind).toBe('typePending')
    expect(stateOf(pending, { lineProblems: problemsFor(WITH_UNPRICED) })).toEqual({
      kind: 'fix',
      warnings: [{ productId: 2, name: 'Sin precio', cause: 'noPrice' }],
    })
  })

  test('a complete sale gives ready with that complete pricing', () => {
    const priced = pricedOf(PRICED_LINES, '0')
    const state = stateOf(priced)
    expect(state.kind === 'ready' && state.complete).toBe(priced.complete)
  })

  const REFUSED_ROSA: DraftLine = { ...draftLineOf(1), quantityText: '0' }
  const QUANTITY = { productId: 1, name: 'Rosa', cause: 'quantity', refusal: 'Enter a quantity above 0.' }

  test('one Product with a refused quantity and no price has both warnings, quantity first', () => {
    const lines: DraftLine[] = [{ ...draftLineOf(2), quantityText: '0' }]
    expect(stateOf(pricedOf(lines, '0'), { lineProblems: problemsFor(lines) })).toEqual({
      kind: 'fix',
      warnings: [
        { productId: 2, name: 'Sin precio', cause: 'quantity', refusal: 'Enter a quantity above 0.' },
        { productId: 2, name: 'Sin precio', cause: 'noPrice' },
      ],
    })
  })

  test('a refused shipping and line problems are one fix, with every line warning', () => {
    const lines = [REFUSED_ROSA, draftLineOf(2)]
    expect(stateOf(NOT_READY_PRICING, { shipping: 'abc', lineProblems: problemsFor(lines) })).toEqual({
      kind: 'fix',
      warnings: [QUANTITY, { productId: 2, name: 'Sin precio', cause: 'noPrice' }],
    })
  })

  /** The state table of `docs/product/collect-total.md`: `dateProducts` null is "pending or failed". */
  describe('each case of the state table', () => {
    const WITHOUT_PRODUCTS_READ = { lines: [REFUSED_ROSA], lineRead: null, dateProducts: null }

    test('a refused quantity with the new date\'s Products pending or failed is fix', () => {
      expect(stateOf(NOT_READY_PRICING, { lineProblems: problemsFor([REFUSED_ROSA], null) })).toEqual({
        kind: 'fix',
        warnings: [QUANTITY],
      })
    })

    test('a refused quantity with no Products ever read is waiting', () => {
      expect(stateOf(NOT_READY_PRICING, { lineProblems: lineProblemsOf(WITHOUT_PRODUCTS_READ) })).toEqual({
        kind: 'waiting',
      })
    })

    test.each<[string, DraftLine]>([
      ['a gone Product', draftLineOf(9)],
      ['a line with no price', draftLineOf(2)],
    ])('%s with the Products pending or failed is waiting', (_name, line) => {
      expect(stateOf(NOT_READY_PRICING, { lineProblems: problemsFor([line], null) })).toEqual({ kind: 'waiting' })
    })

    test.each<[string, DraftLine]>([
      ['a gone Product', draftLineOf(9)],
      ['a gone Product with a Gift', { ...draftLineOf(9), gift: true }],
      ['a gone Product with a Special price', { ...draftLineOf(9), specialPrice: 700 }],
      ['a line with no price', draftLineOf(2)],
    ])('%s with the Products in is fix, whatever the other reads do', (_name, line) => {
      const state = stateOf(NOT_READY_PRICING, { name: () => 'Rosa', lineProblems: problemsFor([line]) })
      expect(state).toEqual({ kind: 'fix', warnings: [{ productId: line.productId, name: 'Rosa', cause: 'noPrice' }] })
    })
  })
})

describe('lineProblemsOf', () => {
  /** Products 1 and 2 are offered in grams (1 has a price, 2 none); 8 has a Unit nobody knows; 9 is gone. */
  const OFFERED: Variety[] = [...PRODUCTS, aProduct({ id: 8, name: 'Unidad rara', unit: 'grams' as Variety['unit'], current_price: price })]
  const problemsOf = (lines: DraftLine[], dateProducts: Variety[] | null = OFFERED, lineRead: LineRead | null = lineReadOf(lines)) =>
    lineProblemsOf({ lines, lineRead, dateProducts })
  const refused: DraftLine = { ...draftLineOf(1), quantityText: '0' }

  test('a refused quantity text is a quantity problem, with the sentence unchanged', () => {
    expect(problemsOf([refused])).toEqual([{ productId: 1, cause: 'quantity', refusal: 'Enter a quantity above 0.' }])
  })

  test('a line whose Product has no price on the date is a noPrice problem', () => {
    expect(problemsOf([draftLineOf(1), draftLineOf(2)])).toEqual([{ productId: 2, cause: 'noPrice' }])
  })

  test.each<[string, DraftLine]>([
    ['a Gift', { ...draftLineOf(2), gift: true }],
    ['a Special price', { ...draftLineOf(2), specialPrice: 700 }],
  ])('%s on an available Product with no price gives nothing', (_name, line) => {
    expect(problemsOf([line])).toEqual([])
  })

  test.each<[string, number]>([
    ['a gone Product', 9],
    ['an unknown Unit', 8],
  ])('%s is a noPrice problem, with a Gift, a Special price or neither', (_name, id) => {
    const lines = [draftLineOf(id), { ...draftLineOf(id), gift: true }, { ...draftLineOf(id), specialPrice: 700 }]
    for (const line of lines) expect(problemsOf([line])).toEqual([{ productId: id, cause: 'noPrice' }])
  })

  test('one Product with a refused quantity and no price has both, quantity first', () => {
    expect(problemsOf([{ ...draftLineOf(2), quantityText: '0' }])).toEqual([
      { productId: 2, cause: 'quantity', refusal: 'Enter a quantity above 0.' },
      { productId: 2, cause: 'noPrice' },
    ])
  })

  test('several lines keep draft order, whatever their causes', () => {
    const lines = [draftLineOf(9), refused, draftLineOf(2)]
    expect(problemsOf(lines).map((problem) => [problem.productId, problem.cause])).toEqual([
      [9, 'noPrice'],
      [1, 'quantity'],
      [2, 'noPrice'],
    ])
  })

  test("without the date's Products no line has a noPrice problem, and a refused quantity still shows", () => {
    const lines = [draftLineOf(9), draftLineOf(2), refused]
    expect(problemsOf(lines, null).map((problem) => [problem.productId, problem.cause])).toEqual([[1, 'quantity']])
  })

  test('without a line read there is no quantity problem', () => {
    expect(problemsOf([{ ...draftLineOf(2), quantityText: '0' }], OFFERED, null)).toEqual([{ productId: 2, cause: 'noPrice' }])
    expect(lineProblemsOf({ lines: [refused], lineRead: null, dateProducts: null })).toEqual([])
  })
})

describe('an unpriced line always has a line problem', () => {
  const LINE_SETS: [string, DraftLine[]][] = [
    ['every line priced', PRICED_LINES],
    ['a no-price line', WITH_UNPRICED],
    ['a gone Product', [draftLineOf(1), draftLineOf(9)]],
    ['a gone Product with a Gift', [{ ...draftLineOf(9), gift: true }]],
    ['a refused quantity on a priced Product', [{ ...draftLineOf(1), quantityText: '0' }]],
    ['a Gift and a Special price on no-price Products', [{ ...draftLineOf(2), gift: true }, { ...draftLineOf(3), specialPrice: 700 }]],
    ['all causes', [{ ...draftLineOf(1), quantityText: 'abc' }, draftLineOf(2), draftLineOf(9)]],
  ]
  const CASES = LINE_SETS.flatMap(([name, lines]) =>
    (['priced', 'typePending'] as const).map((kind) => [name, kind, lines] as const),
  )

  test.each(CASES)('%s, %s', (_name, kind, lines) => {
    const lineRead = lineReadOf(lines)
    const customerTypeId = kind === 'priced' ? null : 'pending'
    const result = pricedSaleOf({ ...READY_WITH_THIRD, customerTypeId, lineRead, shipping: '0', format: FORMAT })
    if (result.kind !== kind) throw new Error(`expected ${kind}`)
    const problems = lineProblemsOf({ lines, lineRead, dateProducts: PRODUCTS_WITH_THIRD })
    if (result.unpricedIds.length > 0) expect(problems).not.toEqual([])
    expect(new Set(problems.map((problem) => problem.productId))).toEqual(new Set(result.unpricedIds))
  })
})

describe('collectViewOf', () => {
  /** A real complete sale of `hundredths` of Rosa at 1000 a unit, so its goods total is 10 * hundredths. */
  const complete = (hundredths: number, shipping = '0'): CompletePricing => {
    const priced = pricedOf([{ ...draftLineOf(1), quantityText: (hundredths / 100).toFixed(2).replace('.', ',') }], shipping)
    if (priced.complete === null) throw new Error('expected a complete sale')
    return priced.complete
  }
  const SNAPSHOT = { date: '2026-10-01', total: complete(100).sale.totals.goods }
  const view = (collectState: CollectState, date = SNAPSHOT.date) => collectViewOf({ collectState, snapshot: SNAPSHOT, date })
  const readyOf = (hundredths: number, shipping = '0'): CollectState => ({ kind: 'ready', complete: complete(hundredths, shipping) })
  const WARNINGS = [
    { productId: 2, name: 'Sin precio', cause: 'quantity' as const, refusal: 'Enter a quantity above 0.' },
    { productId: 2, name: 'Sin precio', cause: 'noPrice' as const },
  ]
  const NOT_SENDABLE: CollectState[] = [{ kind: 'waiting' }, { kind: 'fix', warnings: WARNINGS }, { kind: 'fix', warnings: [] }]

  test.each<[string, CollectState, ReturnType<typeof view>]>([
    ['waiting', { kind: 'waiting' }, { figure: { kind: 'loading' }, warnings: [], note: null }],
    ['fix with a line', { kind: 'fix', warnings: WARNINGS }, { figure: { kind: 'none' }, warnings: WARNINGS, note: null }],
    ['fix for the shipping alone', { kind: 'fix', warnings: [] }, { figure: { kind: 'none' }, warnings: [], note: null }],
    ['ready', readyOf(100), { figure: { kind: 'total', total: complete(100).sale.totals.total }, warnings: [], note: null }],
  ])('%s', (_name, collectState, expected) => {
    expect(view(collectState)).toEqual(expected)
  })

  test('a date change gives no note while the state is not ready, whatever the total', () => {
    for (const state of NOT_SENDABLE) expect(view(state, '2026-09-20').note).toBeNull()
  })

  test('a shipping-only change gives no note', () => {
    expect(view(readyOf(150)).note).toBeNull()
  })

  test('the date changed and back, with a different total, gives no note', () => {
    expect(view(readyOf(150), SNAPSHOT.date).note).toBeNull()
  })

  test('a different date with the same total gives no note', () => {
    expect(view(readyOf(100), '2026-09-20').note).toBeNull()
  })

  test('a different date with a different total gives the note', () => {
    expect(view(readyOf(150), '2026-09-20').note).toEqual({
      date: '2026-09-20',
      oldTotal: SNAPSHOT.total,
      newTotal: complete(150).sale.totals.goods,
    })
  })

  test('with shipping above 0 the figure is the full total and the note compares goods', () => {
    const shipped = complete(150, '500').sale.totals
    expect(shipped.total).not.toBe(shipped.goods)
    const shown = view(readyOf(150, '500'), '2026-09-20')
    expect(shown.figure).toEqual({ kind: 'total', total: shipped.total })
    expect(shown.note).toEqual({ date: '2026-09-20', oldTotal: SNAPSHOT.total, newTotal: shipped.goods })
  })

  test('a date and shipping change at the same prices gives no note', () => {
    expect(complete(100, '500').sale.totals.total).not.toBe(SNAPSHOT.total)
    expect(view(readyOf(100, '500'), '2026-09-20').note).toBeNull()
  })

  test('a price rise exactly cancelled by a shipping drop still gives the note', () => {
    const before = complete(100, '500').sale.totals
    const after = complete(150).sale.totals
    expect(after.total).toBe(before.total)
    expect(after.goods).not.toBe(before.goods)
    expect(view(readyOf(150), '2026-09-20').note).toEqual({ date: '2026-09-20', oldTotal: SNAPSHOT.total, newTotal: after.goods })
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
