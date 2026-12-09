/** `formatQuantity`, `parseQuantityInput` and `inputModeFor`, in the English copy of the unit abbreviations. */

import { describe, expect, test } from 'vitest'
import { gramsToHundredths } from '../domain/stockUnit'
import { UNIT_DECIMALS, type Unit } from '../domain/units'
import { formatQuantity, inputModeFor, parseQuantityInput } from './quantity'

const NBSP = ' '
const at = (text: string) => gramsToHundredths(text)

describe('formatQuantity', () => {
  test.each([
    ['250 g', '250', 'gram', `250${NBSP}g`],
    ['1,5 kg', '1,5', 'kilogram', `1,5${NBSP}kg`],
    ['1,25 kg', '1,25', 'kilogram', `1,25${NBSP}kg`],
    ['3 u', '3', 'unit', `3${NBSP}u`],
    ['dot thousands', '1234,5', 'gram', `1.234,5${NBSP}g`],
    ['a negative keeps its sign', '-0,5', 'gram', `-0,5${NBSP}g`],
    ['an admitted two-decimal kilo', '2,05', 'kilogram', `2,05${NBSP}kg`],
    ['not admitted, shown as stored', '2,5', 'unit', `2,5${NBSP}u`],
    ['millions group by thousands', '1234567', 'meter', `1.234.567${NBSP}m`],
  ] as const)('%s', (_label, typed, unit, expected) => {
    expect(formatQuantity(at(typed), unit)).toBe(expected)
  })

  test('the gap before the abbreviation is a non-breaking space', () => {
    expect(formatQuantity(at('3'), 'centimeter')).toBe(`3${NBSP}cm`)
  })
})

describe('parseQuantityInput', () => {
  test('"2,5" is refused for a unit, with the zero decimals it allows', () => {
    expect(parseQuantityInput('2,5', 'unit')).toEqual({ kind: 'too_many_decimals', decimals: 0 })
  })

  test('"2,5" is accepted for a kilogram', () => {
    expect(parseQuantityInput('2,5', 'kilogram')).toEqual({ kind: 'value', value: 250 })
  })

  test('trailing zeros past the decimals are accepted, and a negative keeps its sign', () => {
    expect(parseQuantityInput('2,00', 'unit')).toEqual({ kind: 'value', value: 200 })
    expect(parseQuantityInput('-2', 'unit')).toEqual({ kind: 'value', value: -200 })
    expect(parseQuantityInput('1.250', 'kilogram')).toEqual({ kind: 'value', value: 125 })
  })

  test('the dot is the decimal: "1.250" has a non-zero digit past a unit\'s decimals', () => {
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

  test.each(['0', '-0', '0,00', 'abc', '1,2,3', '1,', ',5', '--1', '1 2'])('%j is invalid', (text) => {
    expect(parseQuantityInput(text, 'gram')).toEqual({ kind: 'invalid' })
  })

  test('the largest safe integer in hundredths is a value and one past it is invalid', () => {
    expect(parseQuantityInput('90071992547409,91', 'gram')).toEqual({ kind: 'value', value: Number.MAX_SAFE_INTEGER })
    expect(parseQuantityInput('90071992547409,92', 'gram')).toEqual({ kind: 'invalid' })
    expect(parseQuantityInput('99999999999999999999', 'unit')).toEqual({ kind: 'invalid' })
  })
})

describe('inputModeFor', () => {
  test.each(Object.entries(UNIT_DECIMALS) as [Unit, 0 | 2][])('%s', (unit, decimals) => {
    expect(inputModeFor(unit)).toBe(decimals === 0 ? 'numeric' : 'decimal')
  })

  test('numeric for unit, milliliter and centimeter; decimal for gram, kilogram, liter and meter', () => {
    expect(['unit', 'milliliter', 'centimeter'].map((u) => inputModeFor(u as Unit))).toEqual(['numeric', 'numeric', 'numeric'])
    expect(['gram', 'kilogram', 'liter', 'meter'].map((u) => inputModeFor(u as Unit))).toEqual(['decimal', 'decimal', 'decimal', 'decimal'])
  })
})
