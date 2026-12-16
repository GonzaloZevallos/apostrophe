/** `quantityRefusal`: one message per field, from the parse, the Unit and the floor, in `en`. */

import { expect, test } from 'vitest'
import { unitRefusal } from './unitRefusal'
import { quantityRefusal } from './quantityRefusal'
import { parseQuantityInput } from '../../format/quantity'
import type { QuantityFloor } from '../../domain/stepQuantity'
import type { Unit } from '../../domain/units'

function refusalOf(text: string, unit: Unit, floor: QuantityFloor): string | null {
  return quantityRefusal(parseQuantityInput(text, unit), unit, floor)
}

test('2,5 in unit is the Unit\'s whole-numbers refusal', () => {
  expect(refusalOf('2,5', 'unit', 'zero')).toBe('Units take whole numbers only.')
})

test('1,255 in gram is the Unit\'s decimals refusal', () => {
  expect(refusalOf('1,255', 'gram', 'zero')).toBe('Grams allow up to 2 decimals.')
})

test('a number with too many decimals gets the Unit text under either floor, never the neutral one', () => {
  for (const floor of ['zero', 'none'] as const) {
    expect(refusalOf('-2,5', 'unit', floor)).toBe(unitRefusal('unit'))
  }
})

test('a negative, a zero, letters, a malformed number and an empty field are above 0 under floor zero', () => {
  for (const text of ['-2', '0', 'abc', '1.2.3', '']) {
    expect(refusalOf(text, 'kilogram', 'zero')).toBe('Enter a quantity above 0.')
  }
})

test('under floor none, 0, letters and an empty field are "other than 0"', () => {
  for (const text of ['0', '-0,00', 'abc', '1.2.3', '']) {
    expect(refusalOf(text, 'kilogram', 'none')).toBe('Enter a quantity other than 0.')
  }
})

test('1,25 in kilogram is accepted, and so is a negative under floor none', () => {
  expect(refusalOf('1,25', 'kilogram', 'zero')).toBeNull()
  expect(refusalOf('-3', 'kilogram', 'none')).toBeNull()
})

test('under floor positive, 0, -1, an empty field and letters are above 0', () => {
  for (const text of ['0', '-0,00', '-1', '', 'abc', '1.2.3']) {
    expect(refusalOf(text, 'kilogram', 'positive'), text).toBe('Enter a quantity above 0.')
  }
})

test('under floor positive, 2,5 in unit is the Unit\'s decimals refusal and a value above 0 is accepted', () => {
  expect(refusalOf('2,5', 'unit', 'positive')).toBe(unitRefusal('unit'))
  expect(refusalOf('-2,5', 'unit', 'positive')).toBe(unitRefusal('unit'))
  expect(refusalOf('0,25', 'kilogram', 'positive')).toBeNull()
  expect(refusalOf('3', 'unit', 'positive')).toBeNull()
})

test.each(['zero', 'none', 'positive'] as const)('too_large is "Enter a smaller quantity." under floor %s', (floor) => {
  expect(quantityRefusal({ kind: 'too_large' }, 'kilogram', floor)).toBe('Enter a smaller quantity.')
  expect(refusalOf('10000000000000', 'unit', floor)).toBe('Enter a smaller quantity.')
  expect(refusalOf('-10000000000000', 'kilogram', floor)).toBe('Enter a smaller quantity.')
})

test('too many decimals and too large at once gets the Unit text, not the too large one', () => {
  for (const floor of ['zero', 'none', 'positive'] as const) {
    expect(refusalOf('10000000000000,555', 'kilogram', floor)).toBe(unitRefusal('kilogram'))
    expect(refusalOf('10000000000000,5', 'unit', floor)).toBe(unitRefusal('unit'))
  }
})

test('13 whole digits are still accepted under every floor that takes a positive value', () => {
  for (const floor of ['zero', 'none', 'positive'] as const) {
    expect(refusalOf('9999999999999,99', 'kilogram', floor)).toBeNull()
  }
})
