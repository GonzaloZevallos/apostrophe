/**
 * The stock quantity rules: grams typed as text and API numbers become integer hundredths
 * on digit strings, never by multiplying a parsed float.
 */

import { expect, test } from 'vitest'
import { gramsToHundredths, hundredthsOfWire, ONE_UNIT, quantityFromHundredths, safeHundredths, STOCK_UNIT } from './stockUnit'

test.each([
  ['-3,5', -350],
  ['-0,5', -50],
  ['0,05', 5],
  ['-0,05', -5],
  ['30', 3000],
  ['11.5', 1150],
  ['11,5', 1150],
])('gramsToHundredths(%j) is %d', (text, expected) => {
  expect(gramsToHundredths(text)).toBe(expected)
})

test('the stock unit is the gram label, kept to two decimals', () => {
  expect(STOCK_UNIT).toEqual({ unit: 'gram', decimals: 2 })
})

test('one unit is 100 hundredths', () => {
  expect(ONE_UNIT).toBe(100)
})

test('quantityFromHundredths refuses zero, NaN, fractions and anything past the safe range', () => {
  expect(quantityFromHundredths(0)).toBeNull()
  expect(quantityFromHundredths(Number.NaN)).toBeNull()
  expect(quantityFromHundredths(Number.MAX_SAFE_INTEGER + 1)).toBeNull()
  expect(quantityFromHundredths(-Number.MAX_SAFE_INTEGER - 1)).toBeNull()
  expect(quantityFromHundredths(Number.MAX_SAFE_INTEGER)).toBe(Number.MAX_SAFE_INTEGER)
  expect(quantityFromHundredths(-ONE_UNIT)).toBe(-ONE_UNIT)
})

test('safeHundredths keeps zero and refuses NaN, fractions and anything past the safe range', () => {
  expect(safeHundredths(0)).toBe(0)
  expect(safeHundredths(-ONE_UNIT)).toBe(-ONE_UNIT)
  expect(safeHundredths(Number.NaN)).toBeNull()
  expect(safeHundredths(0.5)).toBeNull()
  expect(safeHundredths(Number.MAX_SAFE_INTEGER + 1)).toBeNull()
})

test.each([
  [1.5, 150],
  [-0.5, -50],
  [3, 300],
  [0.05, 5],
] as const)('hundredthsOfWire reads the API number %s as %s hundredths', (quantity, expected) => {
  expect(hundredthsOfWire(quantity)).toBe(expected)
})

test.each([
  ['an exponent small', 1e-7],
  ['an exponent large', 1e21],
  ['three decimals', 0.001],
  ['NaN', Number.NaN],
  ['Infinity', Number.POSITIVE_INFINITY],
  ['past the safe range', 9007199254740991],
] as const)('hundredthsOfWire refuses %s with null', (_label, quantity) => {
  expect(hundredthsOfWire(quantity)).toBeNull()
})
