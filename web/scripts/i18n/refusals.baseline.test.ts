/**
 * English refusals are unchanged: the real mapping walked against the real baseline and `en`
 * (stays in the gate), and the walk shown failing on each broken input.
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { LIMITED_COPY } from '../../src/copy/photoRefusals.ts'
import { parseBaseline } from './baseline.ts'
import { loadMappingFiles } from './baselineKeys.ts'
import { loadBundle } from './loadBundle.ts'
import { refusalWalkProblems } from './refusalsWalk.ts'

const committed = parseBaseline(readFileSync(join(import.meta.dirname, '../../src/copy/en.baseline.json'), 'utf8'))
const en = loadBundle('en')
const refusals = loadMappingFiles().find((file) => file.file === 'refusals.json')?.mappings ?? {}

const entry = (source: string, text: string) => ({ source, args: null, text })
const fixtureEn = { refusals: { alpha: 'Alpha text', beta: 'Beta text' } }
const fixtureBaseline = [entry('refusals.ts:A', 'Alpha text'), entry('refusals.ts:B', 'Beta text')]
const fixtureMap = { 'refusals.ts:A': { key: 'refusals:alpha' }, 'refusals.ts:B': { key: 'refusals:beta' } }

describe('the real refusals mapping', () => {
  test('maps every refusals.ts source, uses every leaf and renders each byte-equal in en', () => {
    expect(Object.keys(refusals).length).toBeGreaterThan(100)
    const bornAsKeys = new Set(LIMITED_COPY.flatMap((copy) => ('key' in copy ? [copy.key] : [])))

    expect(refusalWalkProblems(committed, refusals, en, bornAsKeys)).toEqual([])
  })
})

describe('the walk on fixtures', () => {
  test('accepts a complete mapping', () => {
    expect(refusalWalkProblems(fixtureBaseline, fixtureMap, fixtureEn)).toEqual([])
  })

  test('rejects a source left unmapped', () => {
    const { 'refusals.ts:B': _left, ...rest } = fixtureMap

    expect(refusalWalkProblems(fixtureBaseline, rest, fixtureEn)).toEqual([
      'refusals.ts:B: not mapped',
      'refusals:beta: no source uses it',
    ])
  })

  test('accepts a leaf registered as born as a key', () => {
    const born = { refusals: { ...fixtureEn.refusals, gamma: 'Gamma text' } }

    expect(refusalWalkProblems(fixtureBaseline, fixtureMap, born, new Set(['refusals:gamma']))).toEqual([])
  })

  test('rejects a leaf neither mapped nor born as a key, beside a registered one', () => {
    const born = { refusals: { ...fixtureEn.refusals, gamma: 'Gamma text', delta: 'Delta text' } }

    expect(refusalWalkProblems(fixtureBaseline, fixtureMap, born, new Set(['refusals:gamma']))).toEqual([
      'refusals:delta: no source uses it',
    ])
  })

  test('rejects a leaf no source uses', () => {
    const extra = { refusals: { ...fixtureEn.refusals, gamma: 'Gamma text' } }

    expect(refusalWalkProblems(fixtureBaseline, fixtureMap, extra)).toEqual(['refusals:gamma: no source uses it'])
  })

  test('leaves a group out, and still reports an unmapped text beside it', () => {
    const grouped = { refusals: { ...fixtureEn.refusals, group: { delta: 'Delta text' }, gamma: 'Gamma text' } }

    expect(refusalWalkProblems(fixtureBaseline, fixtureMap, grouped)).toEqual(['refusals:gamma: no source uses it'])
  })

  test.each([
    ['a number', 7],
    ['null', null],
  ])('still reports an unmapped entry that is %s', (_name, value) => {
    const extra = { refusals: { ...fixtureEn.refusals, gamma: value } }

    expect(refusalWalkProblems(fixtureBaseline, fixtureMap, extra)).toEqual(['refusals:gamma: no source uses it'])
  })

  test('rejects a text that is not byte-equal, naming the source and not the text', () => {
    const changed = { refusals: { alpha: 'Alpha text ', beta: 'Beta text' } }
    const problems = refusalWalkProblems(fixtureBaseline, fixtureMap, changed)

    expect(problems).toEqual(['refusals.ts:A: not byte-equal to its baseline text'])
  })

  test('rejects a source mapped by rows, and counts the keys of its items as used', () => {
    const rows = { ...fixtureMap, 'refusals.ts:B': { rows: [{ key: 'refusals:beta' }] } }

    expect(refusalWalkProblems(fixtureBaseline, rows, fixtureEn)).toEqual(['refusals.ts:B: mapped by rows, which the walk does not prove'])
  })

  test('rejects a key the bundle lacks', () => {
    const lacking = { ...fixtureMap, 'refusals.ts:B': { key: 'refusals:missing' } }

    expect(refusalWalkProblems(fixtureBaseline, lacking, fixtureEn)).toContain('refusals.ts:B: refusals:missing cannot be resolved')
  })
})
