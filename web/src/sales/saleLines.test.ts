/** `saleLines.ts`: a line's quantity text read in its Unit, the lines split into priced and refused. */

import { describe, expect, test } from 'vitest'
import { quantityRefusal } from '../copy/readers/quantityRefusal'
import { SALES_TEXT } from '../copy/sales'
import type { Unit } from '../domain/units'
import { parseQuantityInput } from '../format/quantity'
import { pricedLinesOf } from '../test/pricedLines'
import { bulkBasis, type PriceQuote } from './pricing'
import { bulkBasisOf, lineQuantityOf, MAX_QUANTITY_HUNDREDTHS, readLinesOf, saleLineInputsOf } from './saleLines'

function refusalOf(text: string, unit: Unit): string | null {
  return quantityRefusal(parseQuantityInput(text, unit), unit, 'positive')
}

const line = (productId: number, quantityText: string, gift = false, specialPrice: number | null = null) => ({
  productId,
  quantityText,
  gift,
  specialPrice,
})

describe('lineQuantityOf', () => {
  test('1,25 is accepted for kilogram', () => {
    expect(lineQuantityOf({ quantityText: '1,25' }, 'kilogram')).toEqual({ ok: true, quantityHundredths: 125 })
  })

  test('2,5 is refused for unit with quantityRefusal text', () => {
    const refusal = refusalOf('2,5', 'unit')
    expect(refusal).toBe('Units take whole numbers only.')
    expect(lineQuantityOf({ quantityText: '2,5' }, 'unit')).toEqual({ ok: false, refusal })
  })

  test.each(['', '0', '-3', 'abc'])('%j is refused for kilogram with the above-zero text', (text) => {
    expect(lineQuantityOf({ quantityText: text }, 'kilogram')).toEqual({ ok: false, refusal: 'Enter a quantity above 0.' })
  })

  test('a null Unit is refused, whatever the text', () => {
    expect(lineQuantityOf({ quantityText: '1' }, null)).toEqual({ ok: false, refusal: SALES_TEXT.lineQuantityInvalid })
  })

  test('the cap is accepted in unit and in kilogram', () => {
    expect(lineQuantityOf({ quantityText: '9999999999999' }, 'unit')).toEqual({
      ok: true,
      quantityHundredths: 999_999_999_999_900,
    })
    expect(lineQuantityOf({ quantityText: '9999999999999,99' }, 'kilogram')).toEqual({
      ok: true,
      quantityHundredths: 999_999_999_999_999,
    })
  })

  test('the cap is 13 whole digits and two decimals', () => {
    expect(MAX_QUANTITY_HUNDREDTHS).toBe(999_999_999_999_999)
  })

  test('a whole part of 14 digits gets the "Enter a smaller quantity." text, in unit and in kilogram', () => {
    for (const unit of ['unit', 'kilogram'] as const) {
      expect(lineQuantityOf({ quantityText: '10000000000000' }, unit)).toEqual({
        ok: false,
        refusal: 'Enter a smaller quantity.',
      })
    }
  })

  test('20 digits past a safe integer get the "Enter a smaller quantity." text', () => {
    const text = '12345678901234567890'
    expect(lineQuantityOf({ quantityText: text }, 'unit')).toEqual({ ok: false, refusal: refusalOf(text, 'unit') })
    expect(refusalOf(text, 'unit')).toBe('Enter a smaller quantity.')
  })
})

describe('readLinesOf', () => {
  const unitOf = (productId: number): Unit | null => (productId === 3 ? null : 'kilogram')

  test('splits priced and refused in line order, keeping gift and special price', () => {
    const { priced, refused } = readLinesOf(
      [line(1, '1,5'), line(2, 'abc'), line(3, '2'), line(4, '3', true), line(5, '4', false, 900)],
      unitOf,
    )
    expect(priced.map((p) => [p.productId, p.quantityHundredths, p.gift, p.specialPrice])).toEqual([
      [1, 150, false, null],
      [4, 300, true, null],
      [5, 400, false, 900],
    ])
    expect(refused).toEqual([
      { productId: 2, refusal: 'Enter a quantity above 0.' },
      { productId: 3, refusal: SALES_TEXT.lineQuantityInvalid },
    ])
  })

  test('each line is read in the Unit of its own Product', () => {
    const { priced, refused } = readLinesOf([line(1, '2,5'), line(2, '2,5')], (id) => (id === 1 ? 'kilogram' : 'unit'))
    expect(priced.map((p) => p.productId)).toEqual([1])
    expect(refused.map((r) => r.productId)).toEqual([2])
  })
})

describe('the Bulk basis and the pricing inputs of priced lines', () => {
  const quote: PriceQuote = { listPrice: 10, bulk: { minimumHundredths: 100, price: 8 }, vipPrice: null }
  const quoteOf = (): PriceQuote | null => quote

  test('a refused line adds nothing to the Bulk basis', () => {
    const { priced, refused } = readLinesOf([line(1, '1,5'), line(2, 'abc'), line(3, '2')], () => 'kilogram')
    expect(refused).toHaveLength(1)
    const expected = bulkBasis(
      priced.map((p) => ({ gift: p.gift, specialPrice: p.specialPrice, quote, gramsHundredths: p.quantityHundredths })),
    )
    expect(expected).toBe(350)
    expect(bulkBasisOf(priced, quoteOf)).toBe(expected)
  })

  test('a line without a quote adds nothing, and a Gift neither', () => {
    const priced = pricedLinesOf([line(1, '1'), line(2, '2', true), line(3, '4')], 'kilogram')
    expect(bulkBasisOf(priced, (id) => (id === 3 ? null : quote))).toBe(100)
  })

  test('with the middle of three lines refused, the ids are the Products, never the positions', () => {
    const { priced } = readLinesOf([line(7, '1'), line(8, 'x'), line(9, '2')], () => 'kilogram')
    const inputs = saleLineInputsOf(priced)
    expect(inputs.map((i) => i.id)).toEqual(['7', '9'])
    expect(inputs).toEqual([
      { id: '7', productId: 7, gramsHundredths: 100, gift: false, specialPrice: null },
      { id: '9', productId: 9, gramsHundredths: 200, gift: false, specialPrice: null },
    ])
  })
})

describe('pricedLinesOf', () => {
  test('throws when a line is refused, naming the Product', () => {
    expect(() => pricedLinesOf([line(1, '1'), line(2, '2,5')], 'unit')).toThrow(
      'pricedLinesOf: product 2 refused: Units take whole numbers only.',
    )
  })

  test('returns the lines when all are accepted', () => {
    expect(pricedLinesOf([line(1, '1,5')], 'kilogram').map((p) => p.quantityHundredths)).toEqual([150])
  })
})
