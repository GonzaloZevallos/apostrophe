/** The per-unit cost line of the stock entry form, resolved through the i18n instance in `en`. */

import { expect, test } from 'vitest'
import { unitCostPreview } from './unitCostPreview'

test('unitCostPreview words the gram cost per gram', () => {
  expect(unitCostPreview('$ 8.500', 'gram')).toBe('It comes to $ 8.500 per gram')
})

test('unitCostPreview words a kilogram cost per kilo', () => {
  expect(unitCostPreview('$ 8.500', 'kilogram')).toContain('per kilo')
})
