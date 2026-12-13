/** The Units texts of `STOCK_TEXT`: the cost line, the entry delete sentence and the refusal. */

import { expect, test } from 'vitest'
import { STOCK_TEXT } from './stock'

test('costPerUnit joins the price and the abbreviation with a no-break space before the abbreviation', () => {
  expect(STOCK_TEXT.costPerUnit('$ 11.000', 'g')).toBe('$ 11.000 x g')
  expect(STOCK_TEXT.costPerUnit('$ 4.000', 'kg')).toBe('$ 4.000 x kg')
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
  expect(STOCK_TEXT.quantityCantBeShown).toBe("Quantity can't be shown")
})
