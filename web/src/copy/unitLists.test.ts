/**
 * The three lists of Units against each other: the Unit enum of the checked-in OpenAPI snapshot,
 * the `UNITS` Fixed set and the `products:unit.*` words `copy/units.ts` reads. A Unit missing from
 * one, or one list holding a Unit the others do not, fails and names the key and the list.
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, test } from 'vitest'
import { UNITS } from '../components/fixedSets'
import type { Unit } from '../domain/units'
import { unitRefusal } from './readers/unitRefusal'
import { UNIT_KEYS, UNIT_TEXT } from './units'

type ListName = 'openapi' | 'fixedSet' | 'locale'

interface UnitGap {
  readonly unit: string
  readonly missingFrom: ListName
}

/** Every Unit present in some list and absent from another, one gap per Unit and list. */
function unitListGaps(lists: Readonly<Record<ListName, readonly string[]>>): UnitGap[] {
  const names = Object.keys(lists) as ListName[]
  const units = [...new Set(names.flatMap((name) => lists[name]))]
  return units.flatMap((unit) =>
    names.filter((name) => !lists[name].includes(unit)).map((missingFrom) => ({ unit, missingFrom })),
  )
}

const WORDS = ['name', 'plural', 'pluralCapitalized', 'abbr', 'nameLower'] as const

/**
 * Both directions: every Unit entry that lacks (or leaves empty) a word a refusal or a line needs,
 * and every word an entry holds that `WORDS` does not list, which nothing reads.
 */
function unitWordGaps(entries: Readonly<Record<string, Readonly<Record<string, unknown>>>>): string[] {
  return Object.entries(entries).flatMap(([unit, entry]) => [
    ...WORDS.filter((word) => typeof entry[word] !== 'string' || entry[word] === '').map(
      (word) => `Unit "${unit}" is missing its ${word}`,
    ),
    ...Object.keys(entry)
      .filter((word) => !(WORDS as readonly string[]).includes(word))
      .map((word) => `Unit "${unit}" has a word nothing reads: ${word}`),
  ])
}

function describeGaps(gaps: readonly UnitGap[]): string[] {
  return gaps.map((gap) => `Unit "${gap.unit}" is missing from ${gap.missingFrom}`)
}

const ALL = ['unit', 'gram', 'kilogram', 'liter', 'milliliter', 'meter', 'centimeter']

describe('unitListGaps', () => {
  test('lists that agree have no gaps', () => {
    expect(unitListGaps({ openapi: ALL, fixedSet: [...ALL].reverse(), locale: ALL })).toEqual([])
  })

  test.each(['openapi', 'fixedSet', 'locale'] as const)('a Unit missing from %s is named with that list', (list) => {
    const lists = { openapi: ALL, fixedSet: ALL, locale: ALL, [list]: ALL.filter((unit) => unit !== 'liter') }
    expect(describeGaps(unitListGaps(lists))).toEqual([`Unit "liter" is missing from ${list}`])
  })

  test('a Unit only one list holds is missing from the other two', () => {
    const gaps = unitListGaps({ openapi: [...ALL, 'yard'], fixedSet: ALL, locale: ALL })
    expect(describeGaps(gaps)).toEqual(['Unit "yard" is missing from fixedSet', 'Unit "yard" is missing from locale'])
  })
})

describe('unitWordGaps', () => {
  const complete = { name: 'Unit', plural: 'units', pluralCapitalized: 'Units', abbr: 'u', nameLower: 'unit' }

  test('a complete entry has no gaps', () => {
    expect(unitWordGaps({ unit: complete })).toEqual([])
  })

  test.each(WORDS)('an entry without %s is named', (word) => {
    const entry: Record<string, unknown> = { ...complete }
    delete entry[word]
    expect(unitWordGaps({ unit: entry })).toEqual([`Unit "unit" is missing its ${word}`])
  })

  test('an empty word counts as missing', () => {
    expect(unitWordGaps({ gram: { ...complete, abbr: '' } })).toEqual(['Unit "gram" is missing its abbr'])
  })

  test('a word the entry holds and WORDS does not list is named', () => {
    expect(unitWordGaps({ unit: { ...complete, shout: 'UNIT' } })).toEqual([
      'Unit "unit" has a word nothing reads: shout',
    ])
  })
})

describe('the real Unit lists', () => {
  const snapshot = JSON.parse(
    readFileSync(resolve(__dirname, '../../../tests/fixtures/openapi_snapshot.json'), 'utf8'),
  ) as { components: { schemas: Record<string, { enum?: string[] }> } }
  const products = JSON.parse(readFileSync(resolve(__dirname, 'locales/en/products.json'), 'utf8')) as {
    unit: Record<string, Record<string, unknown>>
  }
  const openapi = snapshot.components.schemas['Unit']?.enum ?? []
  const fixedSet = UNITS.map((option) => option.value)

  test('the OpenAPI enum is read', () => {
    expect(openapi.length).toBeGreaterThan(0)
  })

  test('the three lists hold the same Units', () => {
    expect(describeGaps(unitListGaps({ openapi, fixedSet, locale: Object.keys(products.unit) }))).toEqual([])
  })

  test('every Unit has all its words', () => {
    expect(unitWordGaps(products.unit)).toEqual([])
  })

  test('UNIT_TEXT reads exactly the words the locale holds', () => {
    for (const unit of UNIT_KEYS) {
      expect([unit, Object.keys(UNIT_TEXT[unit])]).toEqual([unit, [...WORDS]])
    }
  })

  test('every Unit has a refusal that resolves', () => {
    for (const unit of fixedSet satisfies readonly Unit[]) {
      const refusal = unitRefusal(unit)
      expect([unit, refusal === '', refusal.includes('{{')]).toEqual([unit, false, false])
    }
  })
})
