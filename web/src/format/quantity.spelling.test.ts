/**
 * The rows of `tests/fixtures/quantity_spelling.json` are what the backend's Catalog `_quantity`
 * writes (pytest reads the same file): `formatQuantity` must spell each one the same, the
 * non-breaking space read as a plain space.
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, test } from 'vitest'
import { hundredthsOfWire } from '../domain/stockUnit'
import type { Unit } from '../domain/units'
import { formatQuantity } from './quantity'

interface SpellingRow {
  readonly hundredths: number
  readonly unit: Unit
  readonly text: string
}

const table = JSON.parse(
  readFileSync(resolve(__dirname, '../../../tests/fixtures/quantity_spelling.json'), 'utf8'),
) as { rows: readonly SpellingRow[] }

describe('formatQuantity spells the shared rows as the Catalog does', () => {
  test.each(table.rows)('$text', (row) => {
    const hundredths = hundredthsOfWire(row.hundredths / 100)
    if (hundredths === null) throw new Error(`${row.text} is not a readable quantity`)
    expect(formatQuantity(hundredths, row.unit).replace(/\u00a0/g, ' ')).toBe(row.text)
  })
})
