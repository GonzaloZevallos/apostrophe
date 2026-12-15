/** `saleLines.ts`: a line's quantity text read in its Unit, the lines split into priced and refused. */

import { describe, expect, test } from 'vitest'
import { quantityRefusal } from '../copy/readers/quantityRefusal'
import { instanceText } from '../i18n/instanceText'
import { UNIT_DECIMALS, type Unit } from '../domain/units'
import { parseQuantityInput } from '../format/quantity'
import { pricedLinesOf } from '../test/pricedLines'
import { bulkBasis, type PriceQuote } from './pricing'
import { isQuantityHundredths } from './saleDraft'
import {
  bulkBasisOf,
  lineEditChanged,
  lineEditOf,
  lineQuantityOf,
  lineStepOf,
  MAX_QUANTITY_HUNDREDTHS,
  readLinesOf,
  saleLineInputsOf,
} from './saleLines'

const FORMAT = { symbol: '$', decimals: 0 }
const FORMAT_CENTS = { symbol: '$', decimals: 2 }
const PRODUCT_GONE = instanceText('sales:newSale.lineProductGone')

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

  test('a null Unit is refused with the product-gone text, whatever the text', () => {
    expect(PRODUCT_GONE).toBe('This product is no longer available. Remove the line.')
    for (const quantityText of ['1', '', 'abc']) {
      expect(lineQuantityOf({ quantityText }, null)).toEqual({ ok: false, refusal: PRODUCT_GONE })
    }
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

  test('10000000000000 on unit is refused with the too_large quantityRefusal', () => {
    expect(lineQuantityOf({ quantityText: '10000000000000' }, 'unit')).toEqual({
      ok: false,
      refusal: quantityRefusal({ kind: 'too_large' }, 'unit', 'positive'),
    })
  })

  describe.each(Object.entries(UNIT_DECIMALS) as [Unit, 0 | 2][])('the cap on %s (%i decimals)', (unit, decimals) => {
    const largest = decimals === 0 ? '9999999999999' : '9999999999999,99'

    test('the largest text the Unit admits is accepted, within MAX_QUANTITY_HUNDREDTHS', () => {
      const read = lineQuantityOf({ quantityText: largest }, unit)
      expect(read.ok).toBe(true)
      if (read.ok) {
        expect(read.quantityHundredths).toBeLessThanOrEqual(MAX_QUANTITY_HUNDREDTHS)
        expect(isQuantityHundredths(read.quantityHundredths)).toBe(true)
      }
    })

    test('a whole part of 14 digits is too_large', () => {
      expect(lineQuantityOf({ quantityText: '10000000000000' }, unit)).toEqual({
        ok: false,
        refusal: quantityRefusal({ kind: 'too_large' }, unit, 'positive'),
      })
    })
  })

  test('9999999999999,99 on kilogram is exactly MAX_QUANTITY_HUNDREDTHS, and one more is not a quantity', () => {
    expect(lineQuantityOf({ quantityText: '9999999999999,99' }, 'kilogram')).toEqual({
      ok: true,
      quantityHundredths: MAX_QUANTITY_HUNDREDTHS,
    })
    expect(isQuantityHundredths(MAX_QUANTITY_HUNDREDTHS)).toBe(true)
    expect(isQuantityHundredths(MAX_QUANTITY_HUNDREDTHS + 1)).toBe(false)
  })

  test('20 digits past a safe integer get the "Enter a smaller quantity." text', () => {
    const text = '12345678901234567890'
    expect(lineQuantityOf({ quantityText: text }, 'unit')).toEqual({ ok: false, refusal: refusalOf(text, 'unit') })
    expect(refusalOf(text, 'unit')).toBe('Enter a smaller quantity.')
  })
})

const buffer = (quantityText: string, gift = false, specialText = '') => ({ quantityText, gift, specialText })

describe('lineEditOf', () => {
  test('1,25 on kilogram is accepted, with the Gift and the Special price as typed', () => {
    expect(lineEditOf(buffer('1,25', false, '12,5'), 'kilogram', FORMAT_CENTS)).toMatchObject({
      ok: true,
      edit: { quantityText: '1,25', gift: false, specialPrice: 12.5 },
    })
  })

  test('2,5 on unit is refused as a quantity, with the text lineQuantityOf gives', () => {
    expect(lineEditOf(buffer('2,5'), 'unit', FORMAT)).toEqual({
      ok: false,
      refusal: { kind: 'quantity', text: 'Units take whole numbers only.' },
    })
  })

  test('a null Unit is refused with the product-gone text, through both', () => {
    expect(lineEditOf(buffer('1'), null, FORMAT)).toEqual({
      ok: false,
      refusal: { kind: 'quantity', text: PRODUCT_GONE },
    })
  })

  test('10000000000000 on unit is refused with the too_large text', () => {
    expect(lineEditOf(buffer('10000000000000'), 'unit', FORMAT)).toEqual({
      ok: false,
      refusal: { kind: 'quantity', text: quantityRefusal({ kind: 'too_large' }, 'unit', 'positive') },
    })
  })

  test('a Gift with a Special price text is refused, a blank one is no Special price', () => {
    expect(lineEditOf(buffer('1', true, '500'), 'unit', FORMAT)).toEqual({
      ok: false,
      refusal: { kind: 'giftWithSpecial' },
    })
    expect(lineEditOf(buffer('1', true, '  '), 'unit', FORMAT)).toMatchObject({
      ok: true,
      edit: { gift: true, specialPrice: null },
    })
  })

  test.each(['0', 'abc', '-5'])('a Special price text of %j is refused as specialZero', (specialText) => {
    expect(lineEditOf(buffer('1', false, specialText), 'unit', FORMAT_CENTS)).toEqual({
      ok: false,
      refusal: { kind: 'specialZero' },
    })
  })

  test('the quantity is judged first, then the Gift, then the Special price', () => {
    expect(lineEditOf(buffer('0', true, '500'), 'unit', FORMAT)).toMatchObject({
      refusal: { kind: 'quantity' },
    })
    expect(lineEditOf(buffer('1', true, '0'), 'unit', FORMAT)).toEqual({
      ok: false,
      refusal: { kind: 'giftWithSpecial' },
    })
  })
})

describe('lineEditChanged', () => {
  const same = { quantityText: '1,5', gift: false, specialPrice: null }

  test('1,5 to 1,50 on kilogram is unchanged, 1,5 to 1,6 is changed', () => {
    expect(lineEditChanged(same, buffer('1,50'), 'kilogram', FORMAT)).toBe(false)
    expect(lineEditChanged(same, buffer('1,6'), 'kilogram', FORMAT)).toBe(true)
  })

  test('a Gift or a Special price that differs is changed, one that matches is not', () => {
    expect(lineEditChanged(same, buffer('1,5', true), 'kilogram', FORMAT)).toBe(true)
    expect(lineEditChanged(same, buffer('1,5', false, '500'), 'kilogram', FORMAT)).toBe(true)
    const special = { ...same, specialPrice: 500 }
    expect(lineEditChanged(special, buffer('1,5', false, '500'), 'kilogram', FORMAT)).toBe(false)
  })

  test('a refused buffer counts as changed', () => {
    expect(lineEditChanged(same, buffer('2,555'), 'kilogram', FORMAT)).toBe(true)
    expect(lineEditChanged(same, buffer('1,5', true, '5'), 'kilogram', FORMAT)).toBe(true)
    expect(lineEditChanged(same, buffer('1,5', false, '0'), 'kilogram', FORMAT)).toBe(true)
  })

  test('with a null Unit the text is compared as typed, never parsed', () => {
    expect(lineEditChanged(same, buffer('1,5'), null, FORMAT)).toBe(false)
    expect(lineEditChanged(same, buffer('1,50'), null, FORMAT)).toBe(true)
    expect(lineEditChanged(same, buffer('abc'), null, FORMAT)).toBe(true)
    expect(lineEditChanged({ ...same, quantityText: 'abc' }, buffer('abc'), null, FORMAT)).toBe(false)
  })

  test('with a null Unit and the same text, the Gift and the Special price decide', () => {
    expect(lineEditChanged(same, buffer('1,5', true), null, FORMAT)).toBe(true)
    expect(lineEditChanged(same, buffer('1,5', false, '500'), null, FORMAT)).toBe(true)
    expect(lineEditChanged(same, buffer('1,5', false, '0'), null, FORMAT)).toBe(true)
    expect(lineEditChanged(same, buffer('1,5', true, '500'), null, FORMAT)).toBe(true)
    const special = { ...same, specialPrice: 500 }
    expect(lineEditChanged(special, buffer('1,5', false, '500'), null, FORMAT)).toBe(false)
  })
})

describe('lineStepOf', () => {
  test("'1' on unit steps up to 2 and has no step down", () => {
    expect(lineStepOf('1', 'unit')).toEqual({ up: '2', down: null })
  })

  test('the typed decimals are kept and a step down above 0 is written', () => {
    expect(lineStepOf('2,5', 'kilogram')).toEqual({ up: '3,5', down: '1,5' })
  })

  test.each(['', '0', 'abc', '2,5'])('%j on unit has no step', (text) => {
    expect(lineStepOf(text, 'unit')).toEqual({ up: null, down: null })
  })

  test('a null Unit has no step, whatever the text', () => {
    expect(lineStepOf('1', null)).toEqual({ up: null, down: null })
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
      { productId: 3, refusal: PRODUCT_GONE },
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

  test('two lines at 9999999999999,99 give an exact Bulk basis', () => {
    const priced = pricedLinesOf([line(1, '9999999999999,99'), line(2, '9999999999999,99')], 'kilogram')
    const exact: PriceQuote = { listPrice: 1, bulk: { minimumHundredths: 100, price: 1 }, vipPrice: null }
    expect(bulkBasisOf(priced, () => exact)).toBe(1999999999999998)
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
