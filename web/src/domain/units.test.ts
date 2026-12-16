/** The Unit list and its decimals, pinned against `app/shared/unit.py`. */

import { expect, test } from 'vitest'
import { UNITS } from '../components/fixedSets'
import { isUnit, UNIT_DECIMALS } from './units'

test('every unit keeps the decimals the backend Unit gives it', () => {
  expect(UNIT_DECIMALS).toEqual({
    unit: 0,
    gram: 2,
    kilogram: 2,
    liter: 2,
    milliliter: 0,
    meter: 2,
    centimeter: 0,
  })
})

test('the Fixed set holds the same seven keys as the decimals table, in order', () => {
  expect(UNITS.map((option) => option.value)).toEqual(Object.keys(UNIT_DECIMALS))
})

test('the sorted decimals keys equal the sorted values of the Fixed set', () => {
  expect(Object.keys(UNIT_DECIMALS).sort()).toEqual(UNITS.map((option) => option.value).sort())
})

test('isUnit accepts each of the seven Units', () => {
  for (const unit of UNITS.map((option) => option.value)) expect(isUnit(unit)).toBe(true)
})

test.each(['constructor', '__proto__', 'toString', 'stone', '', undefined, null, 1, {}, ['gram']])(
  'isUnit refuses %j',
  (value) => {
    expect(isUnit(value)).toBe(false)
  },
)
