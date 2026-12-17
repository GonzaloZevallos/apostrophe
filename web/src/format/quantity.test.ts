/** `formatQuantity`, `parseQuantityInput` and `inputModeFor`, in the English copy of the unit abbreviations. */

import { describe, expect, test } from 'vitest'
import { gramsToHundredths, hundredthsOfWire, type Hundredths } from '../domain/stockUnit'
import { UNIT_DECIMALS, type Unit } from '../domain/units'
import {
  formatQuantity,
  checkedQuantityText,
  formatQuantityByUnit,
  formatQuantityFigure,
  inputModeFor,
  parseQuantityInput,
  quantityFieldTextOf,
  quantityToWire,
} from './quantity'

const NBSP = ' '
const at = (text: string) => gramsToHundredths(text)
/** The grouped whole part, from the locale and not written out: no test here hand-writes a thousands dot. */
const grouped = (whole: number): string => new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(whole)

describe('formatQuantity', () => {
  test.each([
    ['250 g', '250', 'gram', `250${NBSP}g`],
    ['1,5 kg', '1,5', 'kilogram', `1,5${NBSP}kg`],
    ['1,25 kg', '1,25', 'kilogram', `1,25${NBSP}kg`],
    ['3 u', '3', 'unit', `3${NBSP}u`],
    ['thousands are grouped', '1234,5', 'gram', `${grouped(1234)},5${NBSP}g`],
    ['a negative keeps its sign', '-0,5', 'gram', `-0,5${NBSP}g`],
    ['an admitted two-decimal kilo', '2,05', 'kilogram', `2,05${NBSP}kg`],
    ['not admitted, shown as stored', '2,5', 'unit', `2,5${NBSP}u`],
    ['millions group by thousands', '1234567', 'meter', `${grouped(1234567)}${NBSP}m`],
  ] as const)('%s', (_label, typed, unit, expected) => {
    expect(formatQuantity(at(typed), unit)).toBe(expected)
  })

  test('the gap before the abbreviation is a non-breaking space', () => {
    expect(formatQuantity(at('3'), 'centimeter')).toBe(`3${NBSP}cm`)
  })
})

describe('checkedQuantityText', () => {
  test('a readable quantity is formatQuantity of its hundredths', () => {
    expect(checkedQuantityText(1200, 'gram')).toBe(formatQuantity(hundredthsOfWire(1200)!, 'gram'))
    expect(checkedQuantityText(1.5, 'kilogram')).toBe(`1,5${NBSP}kg`)
  })

  test('a figure that is not whole hundredths throws quantity.unchecked', () => {
    expect(() => checkedQuantityText(0.001, 'gram')).toThrow(new Error('quantity.unchecked'))
    expect(() => checkedQuantityText(Number.NaN, 'unit')).toThrow(new Error('quantity.unchecked'))
  })
})

describe('parseQuantityInput', () => {
  test('"2,5" is refused for a unit, with the zero decimals it allows', () => {
    expect(parseQuantityInput('2,5', 'unit')).toEqual({ kind: 'too_many_decimals', decimals: 0 })
  })

  test('"2,5" is accepted for a kilogram', () => {
    expect(parseQuantityInput('2,5', 'kilogram')).toEqual({ kind: 'value', value: 250 })
  })

  test('a negative keeps its sign', () => {
    expect(parseQuantityInput('-2', 'unit')).toEqual({ kind: 'value', value: -200 })
    expect(parseQuantityInput('2,50', 'kilogram')).toEqual({ kind: 'value', value: 250 })
  })

  test.each(['1.250', '1,250'])('%j in gram and kilogram is three decimals: refused, trailing zero included', (text) => {
    expect(parseQuantityInput(text, 'gram')).toEqual({ kind: 'too_many_decimals', decimals: 2 })
    expect(parseQuantityInput(text, 'kilogram')).toEqual({ kind: 'too_many_decimals', decimals: 2 })
  })

  test('a typed zero decimal past a whole-number Unit is refused too: "2,0" and "2,00" in unit', () => {
    expect(parseQuantityInput('2,0', 'unit')).toEqual({ kind: 'too_many_decimals', decimals: 0 })
    expect(parseQuantityInput('2,00', 'unit')).toEqual({ kind: 'too_many_decimals', decimals: 0 })
  })

  test('the dot is the decimal: "1.250" has a digit past a unit\'s decimals', () => {
    expect(parseQuantityInput('1.250', 'unit')).toEqual({ kind: 'too_many_decimals', decimals: 0 })
    expect(parseQuantityInput('1.25', 'kilogram')).toEqual({ kind: 'value', value: 125 })
  })

  test.each(['gram', 'kilogram', 'liter', 'meter'] as const)('a third non-zero decimal is refused for %s', (unit) => {
    expect(parseQuantityInput('1.255', unit)).toEqual({ kind: 'too_many_decimals', decimals: 2 })
    expect(parseQuantityInput('1,001', unit)).toEqual({ kind: 'too_many_decimals', decimals: 2 })
  })

  test('a value is never rounded: the refused digit is not applied', () => {
    expect(parseQuantityInput('0,999', 'gram')).toEqual({ kind: 'too_many_decimals', decimals: 2 })
    expect(parseQuantityInput('2,5', 'milliliter')).toEqual({ kind: 'too_many_decimals', decimals: 0 })
  })

  test('blank is empty', () => {
    expect(parseQuantityInput('', 'gram')).toEqual({ kind: 'empty' })
    expect(parseQuantityInput('   ', 'unit')).toEqual({ kind: 'empty' })
  })

  test.each(['abc', '1,2,3', '1.2.3', '1,', ',5', '--1', '1 2'])('%j is invalid', (text) => {
    expect(parseQuantityInput(text, 'gram')).toEqual({ kind: 'invalid' })
  })

  test.each(['0', '-0', '0,00', '00', ' 0 '])('%j is zero', (text) => {
    expect(parseQuantityInput(text, 'gram')).toEqual({ kind: 'zero' })
  })

  test('"1.251" in gram is three decimals and refused, never read as a thousands dot', () => {
    expect(parseQuantityInput('1.251', 'gram')).toEqual({ kind: 'too_many_decimals', decimals: 2 })
  })

  test('"1,25" in kilogram is the value 125', () => {
    expect(parseQuantityInput('1,25', 'kilogram')).toEqual({ kind: 'value', value: 125 })
  })

  test('a whole part past 13 digits is too_large, before the safe-integer check', () => {
    expect(parseQuantityInput('90071992547409,91', 'gram')).toEqual({ kind: 'too_large' })
    expect(parseQuantityInput('99999999999999999999', 'unit')).toEqual({ kind: 'too_large' })
  })

  test('9999999999999,99 on kilogram is a value: 13 whole digits are accepted', () => {
    expect(parseQuantityInput('9999999999999,99', 'kilogram')).toEqual({ kind: 'value', value: 999_999_999_999_999 })
  })

  test('10000000000000 on unit is too_large', () => {
    expect(parseQuantityInput('10000000000000', 'unit')).toEqual({ kind: 'too_large' })
  })

  test('leading zeros are stripped before counting: 0010000000000000 is too_large, 0009999999999999 a value', () => {
    expect(parseQuantityInput('0010000000000000', 'unit')).toEqual({ kind: 'too_large' })
    expect(parseQuantityInput('0009999999999999', 'unit')).toEqual({ kind: 'value', value: 999_999_999_999_900 })
  })

  test('the sign does not count: -10000000000000 is too_large and -9999999999999 a value', () => {
    expect(parseQuantityInput('-10000000000000', 'unit')).toEqual({ kind: 'too_large' })
    expect(parseQuantityInput('-9999999999999', 'unit')).toEqual({ kind: 'value', value: -999_999_999_999_900 })
  })

  test('1,555 on kilogram is too_many_decimals, and so is a too large whole part with too many decimals', () => {
    expect(parseQuantityInput('1,555', 'kilogram')).toEqual({ kind: 'too_many_decimals', decimals: 2 })
    expect(parseQuantityInput('10000000000000,555', 'kilogram')).toEqual({ kind: 'too_many_decimals', decimals: 2 })
  })
})

describe('formatQuantityFigure', () => {
  test.each([
    [125050, 'gram', '1250,5'],
    [125, 'kilogram', '1,25'],
    [100000, 'gram', '1000'],
    [-50, 'gram', '-0,5'],
    [0, 'gram', '0'],
  ] as const)('%d is the figure %j without a thousands dot', (hundredths, _unit, expected) => {
    const h = hundredthsOfWire(hundredths / 100)
    if (h === null) throw new Error('not a quantity')
    expect(formatQuantityFigure(h)).toBe(expected)
  })

  test.each([125050, 125, 5, 123456789])('%d differs from formatQuantity only by the dots and the suffix', (hundredths) => {
    const h = at(String(hundredths / 100).replace('.', ','))
    const shown = formatQuantity(h, 'gram')
    expect(shown.replaceAll('.', '').replace(`${NBSP}g`, '')).toBe(formatQuantityFigure(h))
  })
})

describe('quantityToWire', () => {
  test.each([
    [115, '1.15'],
    [-435, '-4.35'],
    [125050, '1250.5'],
    [300, '3'],
    [7, '0.07'],
    [-50, '-0.5'],
    [0, '0'],
  ])('%d is %j', (hundredths, expected) => {
    expect(quantityToWire(hundredths as Hundredths)).toBe(expected)
  })

  test.each([1.15, 4.35, 0.29, 1.01, 1.1, 0.07, -4.35, 1250.5])('%s goes through hundredthsOfWire and back byte-equal', (wire) => {
    const h = hundredthsOfWire(wire)
    if (h === null) throw new Error('not a quantity')
    expect(quantityToWire(h)).toBe(String(wire))
  })

  test('1.005 is refused by hundredthsOfWire', () => {
    expect(hundredthsOfWire(1.005)).toBeNull()
  })

  test('the largest safe integer keeps every digit', () => {
    expect(quantityToWire(Number.MAX_SAFE_INTEGER as Hundredths)).toBe('90071992547409.91')
  })
})

describe('inputModeFor', () => {
  test('an unknown Unit (null) asks for the decimal keyboard, never a default Unit', () => {
    expect(inputModeFor(null)).toBe('decimal')
  })

  test.each(Object.entries(UNIT_DECIMALS) as [Unit, 0 | 2][])('%s', (unit, decimals) => {
    expect(inputModeFor(unit)).toBe(decimals === 0 ? 'numeric' : 'decimal')
  })

  test('numeric for unit, milliliter and centimeter; decimal for gram, kilogram, liter and meter', () => {
    expect(['unit', 'milliliter', 'centimeter'].map((u) => inputModeFor(u as Unit))).toEqual(['numeric', 'numeric', 'numeric'])
    expect(['gram', 'kilogram', 'liter', 'meter'].map((u) => inputModeFor(u as Unit))).toEqual(['decimal', 'decimal', 'decimal', 'decimal'])
  })
})

describe('formatQuantityByUnit', () => {
  const kilo = { unit: 'kilogram', quantity: 1.5 } as const
  const unit = { unit: 'unit', quantity: 3 } as const

  test('joins each Unit with a middle dot', () => {
    expect(formatQuantityByUnit([kilo, unit])).toBe(`1,5${NBSP}kg · 3${NBSP}u`)
  })

  test('drops a zero entry', () => {
    expect(formatQuantityByUnit([kilo, { unit: 'gram', quantity: 0 }, unit])).toBe(`1,5${NBSP}kg · 3${NBSP}u`)
  })

  test('keeps the order of the caller', () => {
    expect(formatQuantityByUnit([unit, kilo])).toBe(`3${NBSP}u · 1,5${NBSP}kg`)
  })

  test('a negative keeps its minus sign', () => {
    expect(formatQuantityByUnit([{ unit: 'kilogram', quantity: -0.5 }, unit])).toBe(`-0,5${NBSP}kg · 3${NBSP}u`)
  })

  test('an empty list and an all-zero list give an empty string', () => {
    expect(formatQuantityByUnit([])).toBe('')
    expect(formatQuantityByUnit([{ unit: 'gram', quantity: 0 }, { unit: 'unit', quantity: -0 }])).toBe('')
  })

  test('never merges or sorts, and shows a digit the Unit does not admit as stored', () => {
    expect(
      formatQuantityByUnit([
        { unit: 'unit', quantity: 3 },
        { unit: 'kilogram', quantity: 1.5 },
        { unit: 'unit', quantity: 2.5 },
        { unit: 'gram', quantity: 0 },
        { unit: 'gram', quantity: -0 },
      ]),
    ).toBe(`3${NBSP}u · 1,5${NBSP}kg · 2,5${NBSP}u`)
  })

  test.each([
    ['an exponent small', 1e-7],
    ['an exponent large', 1e21],
    ['three decimals', 0.001],
  ] as const)('%s makes the whole line null', (_label, quantity) => {
    expect(formatQuantityByUnit([kilo, { unit: 'gram', quantity }])).toBeNull()
  })
})

describe('the threshold field figure is the grams field figure', () => {
  test.each([
    [1000, '1000'],
    [3.5, '3,5'],
    [4.05, '4,05'],
    [0.5, '0,5'],
    [12, '12'],
    [0.05, '0,05'],
  ] as const)('%s types back %s and reads back to itself', (grams, text) => {
    const hundredths = hundredthsOfWire(grams)
    if (hundredths === null) throw new Error('unreadable vector')
    const typed = formatQuantityFigure(hundredths)
    expect(typed).toBe(text)
    const parsed = parseQuantityInput(typed, 'gram')
    expect(parsed).toEqual({ kind: 'value', value: hundredths })
    expect(hundredths / 100).toBe(grams)
  })
})

describe('quantityFieldTextOf', () => {
  test.each([
    [1000, '1000'],
    [3.5, '3,5'],
    [4.05, '4,05'],
    [0.5, '0,5'],
    [12, '12'],
    [0.05, '0,05'],
    [0, '0'],
  ])('%s is typed as %s', (wire, text) => {
    expect(quantityFieldTextOf(wire)).toBe(text)
  })

  test.each([1.005, Number.NaN, Number.POSITIVE_INFINITY, 1e21])('%s is off the hundredths grid: null', (wire) => {
    expect(quantityFieldTextOf(wire)).toBeNull()
  })
})
