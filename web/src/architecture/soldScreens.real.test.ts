/** The one list of the screens that show a Sold quantity, each read by the `soldScreens` rule. */

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { findSoldScreenBreaks } from './soldScreens'

/** Paths under `src/`. A screen that shows a Sold quantity is added here. */
export const SOLD_SCREENS = [
  'screens/inicio/PeriodFigures.tsx',
  'screens/AnalisisTarjeta.tsx',
  'screens/Analisis.tsx',
  'screens/analisisCards.ts',
  'screens/AnalisisTablas.tsx',
] as const

const SRC = join(import.meta.dirname, '..')

describe('every listed screen writes Sold only through SoldQuantity', () => {
  test('the list starts at Home', () => {
    expect(SOLD_SCREENS[0]).toBe('screens/inicio/PeriodFigures.tsx')
  })

  test.each(SOLD_SCREENS)('%s exists and breaks no rule', (path) => {
    const full = join(SRC, path)
    expect(existsSync(full), `${path} is listed but missing`).toBe(true)
    expect(findSoldScreenBreaks(path, readFileSync(full, 'utf8'))).toEqual([])
  })
})
