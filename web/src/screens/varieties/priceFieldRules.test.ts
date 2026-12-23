/** The Bulk minimum is read and refused in the Product's Unit, by the form and for the server's codes. */

import { expect, test } from 'vitest'
import type { Unit } from '../../domain/units'
import { fieldOfCode, readPriceValues } from './priceFieldRules'

const SETTINGS = { is_bulk_pricing: true, is_vip_customers: false }
const FORMAT = { symbol: '$', decimals: 0 }

function read(bulkMinimum: string, unit: Unit | null) {
  return readPriceValues({ listPrice: '12000', bulkPrice: '11000', bulkMinimum, vipPrice: '' }, SETTINGS, FORMAT, unit)
}

test.each<[Unit, string, string]>([
  ['unit', '1,5', 'Units take whole numbers only.'],
  ['unit', '', 'Enter a quantity above 0.'],
  ['unit', '0', 'Enter a quantity above 0.'],
  ['unit', '-3', 'Enter a quantity above 0.'],
  ['unit', 'abc', 'Enter a quantity above 0.'],
  ['unit', '10000000000000', 'Enter a smaller quantity.'],
  ['unit', '10000000000000,5', 'Units take whole numbers only.'],
  ['kilogram', '1,555', 'Kilos allow up to 2 decimals.'],
  ['kilogram', '', 'Enter a quantity above 0.'],
  ['kilogram', '0', 'Enter a quantity above 0.'],
  ['kilogram', '-3', 'Enter a quantity above 0.'],
  ['kilogram', 'abc', 'Enter a quantity above 0.'],
  ['kilogram', '10000000000000', 'Enter a smaller quantity.'],
  ['kilogram', '10000000000000,555', 'Kilos allow up to 2 decimals.'],
])('for %s the Bulk minimum "%s" is refused with "%s"', (unit, typed, message) => {
  expect(read(typed, unit)).toEqual({ ok: false, errors: { bulkMinimum: message } })
})

test.each<[Unit, string, string]>([
  ['unit', ' 007 ', '7'],
  ['kilogram', '2,50', '2.5'],
  ['kilogram', '9999999999999', '9999999999999'],
  ['kilogram', '009999999999999', '9999999999999'],
])('for %s the Bulk minimum "%s" is read as "%s"', (unit, typed, sent) => {
  expect(read(typed, unit)).toMatchObject({ ok: true, amounts: { bulk_minimum: sent } })
})

const ONE_TEXT: [Unit | null, string][] = [
  ['gram', 'Check the grams entered'],
  [null, 'Check the minimum entered'],
]

const REFUSED_TEXTS = ['1,555', '', '0', '-3', 'abc', '10000000000000', '000010000000000000,5']

test.each(ONE_TEXT)('for %s every refused Bulk minimum says "%s"', (unit, message) => {
  for (const typed of REFUSED_TEXTS) {
    expect(read(typed, unit), typed).toEqual({ ok: false, errors: { bulkMinimum: message } })
  }
})

test.each<[Unit | null, string, string]>([
  ['gram', ' 2,50 ', '2.50'],
  ['gram', '9999999999999', '9999999999999'],
  ['gram', '009999999999999,5', '009999999999999.5'],
  [null, '2,50', '2.50'],
  [null, '9999999999999', '9999999999999'],
  [null, '009999999999999,5', '009999999999999.5'],
])('for %s the Bulk minimum "%s" is read as grams are, as "%s"', (unit, typed, sent) => {
  expect(read(typed, unit)).toMatchObject({ ok: true, amounts: { bulk_minimum: sent } })
})

test.each<[Unit | null, string, string]>([
  ['gram', 'Check the grams entered', 'Check the grams entered'],
  ['unit', 'Enter a quantity above 0.', 'Units take whole numbers only.'],
  ['kilogram', 'Enter a quantity above 0.', 'Kilos allow up to 2 decimals.'],
  [null, 'Check the minimum entered', 'Check the minimum entered'],
])('for %s the server codes go under the Bulk minimum', (unit, invalid, tooManyDecimals) => {
  expect(fieldOfCode('grams.invalid', FORMAT, unit)).toEqual({ field: 'bulkMinimum', message: invalid })
  expect(fieldOfCode('quantity.too_many_decimals', FORMAT, unit)).toEqual({
    field: 'bulkMinimum',
    message: tooManyDecimals,
  })
})

test('with Bulk price off a bad Bulk minimum is neither refused nor sent', () => {
  const values = { listPrice: '12000', bulkPrice: '11000', bulkMinimum: 'abc', vipPrice: '' }
  const off = { is_bulk_pricing: false, is_vip_customers: false }

  expect(readPriceValues(values, off, FORMAT, null)).toEqual({ ok: true, amounts: { list_price: 12000 } })
})
