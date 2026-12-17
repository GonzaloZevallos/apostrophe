/** The opening-stock intro of the onboarding stock step, resolved through the i18n instance in `en`. */

import { expect, test } from 'vitest'
import { openingStockIntro } from './openingStockIntro'

test('the intro names the Unit in its plural', () => {
  expect(openingStockIntro('gram')).toBe('Tell us how many grams you have right now.')
})

test('another Unit reads its own plural', () => {
  expect(openingStockIntro('liter')).toBe('Tell us how many liters you have right now.')
})
