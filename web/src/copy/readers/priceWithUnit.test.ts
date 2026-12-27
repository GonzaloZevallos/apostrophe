/** A price with its Unit, resolved through the i18n instance in `en`. */

import i18n from 'i18next'
import { expect, test } from 'vitest'
import { priceWithUnit } from './priceWithUnit'

test.each([
  ['unit', '$ 1.000 x u'],
  ['gram', '$ 1.000 x g'],
  ['kilogram', '$ 1.000 x kg'],
  ['liter', '$ 1.000 x l'],
  ['milliliter', '$ 1.000 x ml'],
  ['meter', '$ 1.000 x m'],
  ['centimeter', '$ 1.000 x cm'],
])('a price in %s reads %s', (unit, text) => {
  expect(priceWithUnit('$ 1.000', unit, i18n.t)).toBe(text)
})

test.each([undefined, null, 'furlong'])('the Unit %s leaves the amount alone, never per gram', (unit) => {
  expect(priceWithUnit('$ 1.000', unit, i18n.t)).toBe('$ 1.000')
})
