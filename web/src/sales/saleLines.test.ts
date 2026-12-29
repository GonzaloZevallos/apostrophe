/** `saleLines.ts`: a line's quantity text read in its Unit, the lines split into priced and refused. */

import { fireEvent, render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { QuantityField } from '../components/QuantityField'
import { quantityRefusal } from '../copy/readers/quantityRefusal'
import { instanceText } from '../i18n/instanceText'
import { QUANTITY_CEILING_HUNDREDTHS } from '../domain/stockUnit'
import { UNIT_DECIMALS, type Unit } from '../domain/units'
import { parseQuantityInput } from '../format/quantity'
import { pricedLinesOf } from '../test/pricedLines'
import { draftLineOf, initialDraft, type DraftLine } from './saleDraft'

vi.mock('./saveKey')
import {
  addOrRaise,
  lineEditChanged,
  lineEditOf,
  lineQuantityOf,
  raisedQuantityText,
  readLinesOf,
  saleLineInputsOf,
} from './saleLines'

const FORMAT = { symbol: '$', decimals: 0 }
const FORMAT_CENTS = { symbol: '$', decimals: 2 }
const MAX_QUANTITY_HUNDREDTHS = QUANTITY_CEILING_HUNDREDTHS - 1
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
        expect(Number.isSafeInteger(read.quantityHundredths)).toBe(true)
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
    expect(lineQuantityOf({ quantityText: '10000000000000' }, 'kilogram').ok).toBe(false)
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
      { productId: 2, cause: 'text', refusal: 'Enter a quantity above 0.' },
      { productId: 3, cause: 'gone', refusal: PRODUCT_GONE },
    ])
  })

  test('a null Unit is gone whatever the text, and a refused text on a known Unit is text', () => {
    const { refused } = readLinesOf([line(3, 'abc'), line(1, '0')], unitOf)
    expect(refused.map((r) => [r.productId, r.cause])).toEqual([
      [3, 'gone'],
      [1, 'text'],
    ])
  })

  test('each line is read in the Unit of its own Product', () => {
    const { priced, refused } = readLinesOf([line(1, '2,5'), line(2, '2,5')], (id) => (id === 1 ? 'kilogram' : 'unit'))
    expect(priced.map((p) => p.productId)).toEqual([1])
    expect(refused.map((r) => r.productId)).toEqual([2])
  })
})

describe('the pricing inputs of priced lines', () => {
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

describe('addOrRaise', () => {
  /** The draft's three members `addOrRaise` reads, with the two actions recorded. */
  function draftOf(lines: DraftLine[]) {
    const addProduct = vi.fn<(productId: number) => void>()
    const writeQuantity = vi.fn<(productId: number, text: string, checked: boolean) => void>()
    const state = { ...initialDraft({ today: '2026-09-01' }), lines }
    return { draft: { state, addProduct, writeQuantity }, addProduct, writeQuantity }
  }
  const held = (productId: number, quantityText: string, quantityChecked: boolean): DraftLine => ({
    ...draftLineOf(productId),
    quantityText,
    quantityChecked,
  })

  test('a Product with no line is added and nothing is written', () => {
    const { draft, addProduct, writeQuantity } = draftOf([held(2, '1', false)])
    addOrRaise(draft, 1, 'gram')
    expect(addProduct).toHaveBeenCalledExactlyOnceWith(1)
    expect(writeQuantity).not.toHaveBeenCalled()
  })

  test('a gram Product is raised one step, with the line\'s own checked flag', () => {
    const { draft, addProduct, writeQuantity } = draftOf([held(1, '100', true)])
    addOrRaise(draft, 1, 'gram')
    expect(writeQuantity).toHaveBeenCalledExactlyOnceWith(1, raisedQuantityText('100', 'gram'), true)
    expect(raisedQuantityText('100', 'gram')).not.toBe('100')
    expect(addProduct).not.toHaveBeenCalled()
  })

  test('a Unit that is not gram, with 2 decimals, is raised one step in its own text', () => {
    const { draft, writeQuantity } = draftOf([held(1, '1,5', false)])
    addOrRaise(draft, 1, 'kilogram')
    expect(writeQuantity).toHaveBeenCalledExactlyOnceWith(1, raisedQuantityText('1,5', 'kilogram'), false)
    expect(raisedQuantityText('1,5', 'kilogram')).toBe('2,5')
  })

  test('a refused text is left as it is: nothing is added or written', () => {
    const { draft, addProduct, writeQuantity } = draftOf([held(1, 'abc', false)])
    addOrRaise(draft, 1, 'gram')
    expect(addProduct).not.toHaveBeenCalled()
    expect(writeQuantity).not.toHaveBeenCalled()
  })

  test('a null Unit on an existing line changes nothing', () => {
    const { draft, addProduct, writeQuantity } = draftOf([held(1, '1,5', true)])
    addOrRaise(draft, 1, null)
    expect(addProduct).not.toHaveBeenCalled()
    expect(writeQuantity).not.toHaveBeenCalled()
  })
})

describe('raisedQuantityText', () => {
  const INCREASE = 'One more Lemon Haze'

  /** What the mounted QuantityField's + does for this text and Unit under floor `positive`. */
  function plusOf(text: string, unit: Unit | null): { enabled: boolean; written: string[] } {
    const onTextChange = vi.fn()
    const { unmount } = render(
      createElement(QuantityField, {
        unit,
        productName: 'Lemon Haze',
        text,
        checked: false,
        floor: 'positive',
        readOnly: false,
        onTextChange,
        decreaseName: 'One less Lemon Haze',
        increaseName: INCREASE,
      }),
    )
    const plus = screen.getByRole('button', { name: INCREASE })
    const enabled = !(plus as HTMLButtonElement).disabled
    fireEvent.click(plus)
    const written = onTextChange.mock.calls.map((call) => call[0] as string)
    unmount()
    return { enabled, written }
  }

  const cases: { name: string; text: string; unit: Unit | null; expected: string | null }[] = [
    { name: 'kilogram 1,5', text: '1,5', unit: 'kilogram', expected: '2,5' },
    { name: 'unit 2', text: '2', unit: 'unit', expected: '3' },
    { name: 'empty text', text: '', unit: 'kilogram', expected: '1' },
    { name: 'zero', text: '0', unit: 'kilogram', expected: '1' },
    { name: 'text that is not a number', text: 'abc', unit: 'kilogram', expected: null },
    { name: 'too many decimals for the Unit', text: '1,555', unit: 'kilogram', expected: null },
    { name: 'decimals on a whole-number Unit', text: '2,5', unit: 'unit', expected: null },
    { name: 'a null Unit', text: '1,5', unit: null, expected: null },
  ]

  test.each(cases)('$name: the helper and the field + agree', ({ text, unit, expected }) => {
    const raised = raisedQuantityText(text, unit)
    const plus = plusOf(text, unit)
    if (raised === null) {
      expect(plus.enabled).toBe(false)
      expect(plus.written).toEqual([])
    } else {
      expect(plus.enabled).toBe(true)
      expect(plus.written).toEqual([raised])
    }
    expect(raised).toBe(expected)
  })
})
