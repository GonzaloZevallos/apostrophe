/** The geometry of the reveal: where the page has to be for a row to show in the clear band. */

import { expect, test } from 'vitest'
import { revealOffset } from './revealPlan'

const BAND = { top: 100, bottom: 700 }

test.each([
  ['inside the band', { top: 300, bottom: 350 }],
  ['on both edges of the band', { top: 100, bottom: 700 }],
])('a row %s stays', (_, row) => {
  expect(revealOffset({ row, band: BAND, y: 500, maxY: 2000 })).toBe('stay')
})

test.each([
  ['above the band is centred', { top: -100, bottom: -50 }, BAND, 500, 2000, 25],
  ['below the band is centred', { top: 900, bottom: 950 }, BAND, 500, 2000, 1025],
  ['cut by the top edge is centred', { top: 90, bottom: 140 }, BAND, 500, 2000, 215],
  ['cut by the bottom edge is centred', { top: 660, bottom: 710 }, BAND, 500, 2000, 785],
  ['near the start of the page stops at 0', { top: -100, bottom: -50 }, BAND, 50, 2000, 0],
  ['near the end of the page stops at the maximum', { top: 900, bottom: 950 }, BAND, 500, 600, 600],
  ['taller than the band starts at its top', { top: 400, bottom: 500 }, { top: 100, bottom: 150 }, 500, 2000, 800],
  ['with a crossed band starts at its top', { top: 400, bottom: 450 }, { top: 500, bottom: 300 }, 500, 2000, 400],
  ['taller than the band stops at the maximum', { top: 900, bottom: 1000 }, { top: 100, bottom: 150 }, 500, 600, 600],
])('a row %s', (_, row, band, y, maxY, offset) => {
  expect(revealOffset({ row, band, y, maxY })).toBe(offset)
})
