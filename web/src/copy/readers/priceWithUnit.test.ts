/** A price with its Unit, resolved through the i18n instance in `en`. */

import { expect, test } from 'vitest'
import { testT } from '../../i18n/testing'
import { listPriceLabel, priceWithUnit, returnNotice, savedCost } from './priceWithUnit'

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

test.each([
  ['unit', 'Back to $ 1.000 x u from 12/09'],
  ['gram', 'Back to $ 1.000 x g from 12/09'],
  ['kilogram', 'Back to $ 1.000 x kg from 12/09'],
  ['liter', 'Back to $ 1.000 x l from 12/09'],
  ['milliliter', 'Back to $ 1.000 x ml from 12/09'],
  ['meter', 'Back to $ 1.000 x m from 12/09'],
  ['centimeter', 'Back to $ 1.000 x cm from 12/09'],
])('the return to a price in %s reads %s', (unit, text) => {
  expect(returnNotice('$ 1.000', '12/09', unit, testT)).toBe(text)
})

test.each([undefined, null, 'furlong'])('the return notice for the Unit %s names no Unit', (unit) => {
  expect(returnNotice('$ 1.000', '12/09', unit, testT)).toBe('Back to $ 1.000 from 12/09')
})

test.each([
  ['unit', '$ 5.000 per unit'],
  ['gram', '$ 5.000 per gram'],
  ['kilogram', '$ 5.000 per kilo'],
  ['liter', '$ 5.000 per liter'],
  ['milliliter', '$ 5.000 per milliliter'],
  ['meter', '$ 5.000 per meter'],
  ['centimeter', '$ 5.000 per centimeter'],
])('a saved cost in %s reads %s', (unit, text) => {
  expect(savedCost('$ 5.000', unit, testT)).toBe(text)
})

test.each([undefined, null, 'furlong'])('a saved cost in the Unit %s is the amount alone', (unit) => {
  expect(savedCost('$ 5.000', unit, testT)).toBe('$ 5.000')
})
