/** `unitOf`, the sentence builders and `warningFor`/`detailFor` on a row's Unit. */

import { describe, expect, test } from 'vitest'
import { UNIT_DECIMALS, type Unit } from '../domain/units'
import { detailFor, HOME_SOLD_OUT_WORDING, unitOf, warnBelowSentence, warnMeBelowSentence, warningFor } from './detail'

const NBSP = ' '

const UNIT_KEYS = Object.keys(UNIT_DECIMALS) as Unit[]

describe('unitOf', () => {
  test.each(UNIT_KEYS)('reads %s', (unit) => {
    expect(unitOf({ unit })).toBe(unit)
  })
  test.each([undefined, '', 'grams', null, 3])('is null for %s', (unit) => {
    expect(unitOf({ unit })).toBeNull()
  })
  test('is null for a row with no unit key', () => {
    expect(unitOf({})).toBeNull()
  })
})

describe('warnBelowSentence and warnMeBelowSentence', () => {
  test('write the figure in the Unit', () => {
    expect(warnBelowSentence(20, 'gram')).toBe(`You are warned below 20${NBSP}g`)
    expect(warnBelowSentence(1.5, 'kilogram')).toBe(`You are warned below 1,5${NBSP}kg`)
    expect(warnMeBelowSentence(12, 'unit')).toBe(`Warn me below 12${NBSP}u`)
  })
  test('are null for no Unit or a figure that cannot be read', () => {
    expect(warnBelowSentence(20, null)).toBeNull()
    expect(warnBelowSentence(null, 'gram')).toBeNull()
    expect(warnBelowSentence(0.001, 'gram')).toBeNull()
    expect(warnMeBelowSentence(20, null)).toBeNull()
    expect(warnMeBelowSentence(Number.NaN, 'gram')).toBeNull()
  })
})

describe('detailFor on a low row', () => {
  const low = { status: 'low', sold_out_since: null, threshold: 1.5 } as const
  test('writes the threshold in the row Unit', () => {
    expect(detailFor({ ...low, unit: 'kilogram' }, '2026-10-02', HOME_SOLD_OUT_WORDING)).toBe(`You are warned below 1,5${NBSP}kg`)
  })
  test('with no readable Unit falls back to the unit-free sentence, never grams', () => {
    expect(detailFor(low, '2026-10-02', HOME_SOLD_OUT_WORDING)).toBe('You are warned below the threshold')
  })
})

describe('warningFor', () => {
  const row = { status: 'low', sold_out_since: null, threshold: 3, quantity: 0.5 } as const
  test('writes both lines in the row Unit', () => {
    expect(warningFor({ ...row, unit: 'kilogram' })).toEqual({ kind: 'text', text: `Warning: 0,5${NBSP}kg left` })
    expect(warningFor({ ...row, status: 'ok', unit: 'unit' })).toEqual({ kind: 'text', text: `Warn me below 3${NBSP}u` })
  })
  test('is null when the Unit cannot be read, and the off key needs none', () => {
    expect(warningFor(row)).toBeNull()
    expect(warningFor({ ...row, threshold: null })).toEqual({ kind: 'key', key: 'common:warningOff' })
  })
})
