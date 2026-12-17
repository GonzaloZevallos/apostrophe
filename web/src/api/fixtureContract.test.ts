/**
 * The front fixtures of `GET /analysis` and `GET /panel` against the server's own contract: the
 * 200 response schema in the OpenAPI snapshot (`tests/fixtures/openapi_snapshot.json`) is the
 * truth, so a fixture that drifts is fixed here (GH-1483). On every object the fixture's keys equal
 * the schema's full set of `properties` (whether a property is required is ignored), and every
 * value of an enum field, a Unit included, is one of the enum's members. There is no exception list.
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, test } from 'vitest'
import analysisFixture from './fixtures/analysis.json'
import analysisEmptyFixture from './fixtures/analysis-empty.json'
import panelFixture from './fixtures/panel.json'
import { analysisEmptyOneUnit, analysisEmptySeveralUnits, analysisMixed, panelMixed } from './fixtures/unitVariants'

interface Schema {
  $ref?: string
  anyOf?: Schema[]
  enum?: unknown[]
  items?: Schema
  properties?: Record<string, Schema>
}

interface Snapshot {
  paths: Record<string, { get: { responses: Record<string, { content: Record<string, { schema: Schema }> }> } }>
  components: { schemas: Record<string, Schema> }
}

const snapshot = JSON.parse(
  readFileSync(resolve(__dirname, '../../../tests/fixtures/openapi_snapshot.json'), 'utf8'),
) as Snapshot

function resolveRef(schema: Schema): Schema {
  if (schema.$ref === undefined) return schema
  const name = schema.$ref.split('/').pop() ?? ''
  const found = snapshot.components.schemas[name]
  if (found === undefined) throw new Error(`${schema.$ref} is not in the OpenAPI snapshot`)
  return found
}

function responseSchema(path: string): Schema {
  const found = snapshot.paths[path]?.get.responses['200']?.content['application/json']?.schema
  if (found === undefined) throw new Error(`${path} has no 200 response schema in the snapshot`)
  return found
}

/** Every way `value` drifts from `schema`, as readable paths; `[]` when it matches key for key. */
function drift(value: unknown, schema: Schema, path: string): string[] {
  const resolved = resolveRef(schema)
  if (resolved.anyOf !== undefined) {
    if (value === null) return []
    return resolved.anyOf.flatMap((branch) => drift(value, branch, path))
  }
  if (resolved.enum !== undefined) {
    return resolved.enum.includes(value) ? [] : [`${path}: ${String(value)} is not in the enum`]
  }
  if (resolved.items !== undefined) {
    const items = resolved.items
    if (!Array.isArray(value)) return [`${path}: not a list`]
    return value.flatMap((item, i) => drift(item, items, `${path}[${i}]`))
  }
  if (resolved.properties !== undefined) {
    if (typeof value !== 'object' || value === null) return [`${path}: not an object`]
    const properties = resolved.properties
    const keys = Object.keys(value).sort()
    const expected = Object.keys(properties).sort()
    if (keys.join() !== expected.join()) {
      return [`${path}: keys ${keys.join(',')} differ from ${expected.join(',')}`]
    }
    return Object.entries(properties).flatMap(([key, property]) =>
      drift((value as Record<string, unknown>)[key], property, `${path}.${key}`),
    )
  }
  return []
}

const FIXTURES: readonly (readonly [string, string, unknown])[] = [
  ['analysis.json', '/analysis', analysisFixture],
  ['analysis-empty.json', '/analysis', analysisEmptyFixture],
  ['panel.json', '/panel', panelFixture],
  ['panelMixed', '/panel', panelMixed],
  ['analysisMixed', '/analysis', analysisMixed],
  ['analysisEmptyOneUnit', '/analysis', analysisEmptyOneUnit],
  ['analysisEmptySeveralUnits', '/analysis', analysisEmptySeveralUnits],
]

describe('every fixture matches the 200 response schema of its route, key for key', () => {
  test.each(FIXTURES)('%s', (_name, path, fixture) => {
    expect(drift(fixture, responseSchema(path), '$')).toEqual([])
  })
})

describe('the check itself refuses a drifted fixture', () => {
  test('an unknown Unit in a reason entry', () => {
    const clone = structuredClone(panelFixture)
    const entry = clone.periods.week.withdrawals[0]?.pending_quantity_by_unit[0]
    if (entry === undefined) throw new Error('fixture has no reason entry')
    entry.unit = 'furlong'
    expect(drift(clone, responseSchema('/panel'), '$')).toEqual([
      '$.periods.week.withdrawals[0].pending_quantity_by_unit[0].unit: furlong is not in the enum',
    ])
  })

  test('a wrong key in a reason line', () => {
    const clone = structuredClone(analysisFixture)
    const line = clone.month.withdrawals[0]
    if (line === undefined) throw new Error('fixture has no reason line')
    Reflect.set(line, 'pending_quantity', 1)
    Reflect.deleteProperty(line, 'pending_quantity_by_unit')
    expect(drift(clone, responseSchema('/analysis'), '$')).toEqual([
      expect.stringContaining('$.month.withdrawals[0]: keys'),
    ])
  })

  test('a wrong key on month_profit', () => {
    const clone = structuredClone(panelFixture)
    const profit = clone.today.month_profit
    Reflect.set(profit, 'pending_quantity', 1)
    Reflect.deleteProperty(profit, 'pending_quantity_by_unit')
    expect(drift(clone, responseSchema('/panel'), '$')).toEqual([
      expect.stringContaining('$.today.month_profit: keys'),
    ])
  })
})
