/** The Units texts of `STOCK_TEXT`: the cost line, the entry delete sentence and the refusal. */

import { expect, test } from 'vitest'
import { perGramPreview, STOCK_TEXT, unitCostPreview } from './stock'

test('unitCostPreview words the gram cost exactly as perGramPreview does', () => {
  expect(unitCostPreview('$ 8.500', 'gram')).toBe('It comes to $ 8.500 per gram')
  expect(unitCostPreview('$ 8.500', 'gram')).toBe(perGramPreview('$ 8.500'))
})

test('unitCostPreview words a kilogram cost per kilo', () => {
  expect(unitCostPreview('$ 8.500', 'kilogram')).toContain('per kilo')
})

test('costPerUnit joins the price and the abbreviation with a slash', () => {
  expect(STOCK_TEXT.costPerUnit('$ 11.000', 'g')).toBe('$ 11.000/g')
  expect(STOCK_TEXT.costPerUnit('$ 4.000', 'kg')).toBe('$ 4.000/kg')
})

test('deleteEntryWithoutQuantity is the delete sentence without the quantity and its comma', () => {
  expect(STOCK_TEXT.deleteEntryWithoutQuantity('12 Nov', 'Rosa')).toBe(
    "Delete the 12 Nov entry of Rosa? This can't be undone.",
  )
  expect(STOCK_TEXT.borrasLaEntradaDel('12 Nov', 'Rosa', '5 g')).toBe(
    "Delete the 12 Nov entry of Rosa, 5 g? This can't be undone.",
  )
})

test('quantityCantBeShown is plain text, with no warning sign in it', () => {
  expect(STOCK_TEXT.quantityCantBeShown).toBe('Quantity cannot be shown')
})
