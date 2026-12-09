/** The Unit list and its decimals, pinned against `app/shared/unit.py`. */

import { expect, test } from 'vitest'
import { UNITS } from '../components/fixedSets'
import { UNIT_DECIMALS } from './units'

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
