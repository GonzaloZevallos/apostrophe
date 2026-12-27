/** A price with its Unit, resolved through the i18n instance in `en`. */

import { expect, test } from 'vitest'
import { testT } from '../../i18n/testing'
import { listPriceLabel, priceWithUnit } from './priceWithUnit'

test.each([
  ['unit', '$ 1.000 x u'],
  ['gram', '$ 1.000 x g'],
  ['kilogram', '$ 1.000 x kg'],
  ['liter', '$ 1.000 x l'],
  ['milliliter', '$ 1.000 x ml'],
  ['meter', '$ 1.000 x m'],
  ['centimeter', '$ 1.000 x cm'],
])('a price in %s reads %s', (unit, text) => {
  expect(priceWithUnit('$ 1.000', unit, testT)).toBe(text)
})

test.each([undefined, null, 'furlong'])('the Unit %s leaves the amount alone, never per gram', (unit) => {
  expect(priceWithUnit('$ 1.000', unit, testT)).toBe('$ 1.000')
})

test.each([
  ['unit', 'Price per unit'],
  ['gram', 'Price per gram'],
  ['kilogram', 'Price per kilo'],
  ['liter', 'Price per liter'],
  ['milliliter', 'Price per milliliter'],
  ['meter', 'Price per meter'],
  ['centimeter', 'Price per centimeter'],
])('the List price label of a Product sold by %s reads %s', (unit, label) => {
  expect(listPriceLabel(unit, testT)).toBe(label)
})

test.each([undefined, null, 'furlong'])('the List price label with the Unit %s names none, never gram', (unit) => {
  expect(listPriceLabel(unit, testT)).toBe('Price')
})
