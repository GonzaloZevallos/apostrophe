/**
 * `formatQuantity(…, 'gram')` against `formatGrams`: the two group thousands in separate code, and a
 * gram figure must read the same through either. Both sides have the non-breaking space normalized.
 */

import { describe, expect, test } from 'vitest'
import { hundredthsOfWire } from '../domain/stockUnit'
import { formatGrams } from './money'
import { formatQuantity } from './quantity'

const plain = (text: string): string => text.replace(/ /g, ' ')

const GRAMS = [0, 0.5, 2.5, 3.5, 12, 999, 1000, 1200, 1250, 9999, 10000, 12000, 1234567, -0.5, -1200]

describe('formatQuantity in gram reads as formatGrams', () => {
  test.each(GRAMS)('%s', (grams) => {
    const hundredths = hundredthsOfWire(grams)
    if (hundredths === null) throw new Error(`${grams} is not a readable quantity`)
    expect(plain(formatQuantity(hundredths, 'gram'))).toBe(plain(formatGrams(grams)))
  })
})
