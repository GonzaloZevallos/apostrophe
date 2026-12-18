/** `soldText`: the one builder of a Sold text, in the English copy of the unit abbreviations. */

import { describe, expect, test } from 'vitest'
import type { Sold } from '../domain/sold'
import { gramsToHundredths, type Hundredths } from '../domain/stockUnit'
import { toAnalysisView } from '../api/analysis'
import {
  analysisEmptyNoUnits,
  analysisEmptyOneUnit,
  analysisEmptySeveralUnits,
  analysisMixed,
  panelEmptyNoUnits,
  panelEmptyOneUnit,
  panelEmptySeveralUnits,
  panelMixed,
} from '../api/fixtures/unitVariants'
import { toPanelView } from '../api/panel'
import { formatGrams } from '../format/money'
import { soldZero } from '../copy/common'
import { rowQuantityText, SOLD_SEPARATOR, soldText } from './soldQuantity'

const NBSP = '\u00a0'
const at = (text: string): Hundredths => gramsToHundredths(text)
const soldOf = (byUnit: Sold['byUnit'], productUnits: Sold['productUnits']): Sold => ({ byUnit, productUnits })

describe('soldText', () => {
  test('mixed Units keep the list order and join into "1,5 kg · 3 u"', () => {
    const list = [
      { unit: 'kilogram', quantity: at('1,5') },
      { unit: 'unit', quantity: at('3') },
    ] as const
    expect(soldText(soldOf(list, ['kilogram', 'unit']))).toEqual(['1,5 kg', '3 u'])
    expect(soldText(soldOf(list, ['kilogram', 'unit'])).join(SOLD_SEPARATOR)).toBe('1,5 kg · 3 u')
  })

  test('the order received is the order written, never sorted', () => {
    const list = [
      { unit: 'unit', quantity: at('3') },
      { unit: 'kilogram', quantity: at('1,5') },
    ] as const
    expect(soldText(soldOf(list, ['unit', 'kilogram']))).toEqual(['3 u', '1,5 kg'])
  })

  test('a single gram gives "12 g"', () => {
    expect(soldText(soldOf([{ unit: 'gram', quantity: 1200 as Hundredths }], ['gram']))).toEqual(['12 g'])
  })

  test('a zero entry in a non-empty list is kept', () => {
    const list = [
      { unit: 'gram', quantity: at('0') },
      { unit: 'unit', quantity: at('3') },
    ] as const
    expect(soldText(soldOf(list, ['gram', 'unit']))).toEqual(['0 g', '3 u'])
  })

  test('an empty period with one Unit is its zero in that Unit', () => {
    expect(soldText(soldOf([], ['gram']))).toEqual(['0 g'])
  })

  test('an empty period with several Units is one zero per Unit, in the order received', () => {
    expect(soldText(soldOf([], ['kilogram', 'unit']))).toEqual(['0 kg', '0 u'])
  })

  test('an empty period with no Unit has no amount at all', () => {
    expect(soldText(soldOf([], []))).toEqual([])
  })

  test.each(['0', '0,01', '12', '3,5', '1250', '1250,5'])('an all-gram figure %s is byte-identical to formatGrams', (typed) => {
    const grams = Number(typed.replace(',', '.'))
    expect(soldText(soldOf([{ unit: 'gram', quantity: at(typed) }], ['gram']))).toEqual([formatGrams(grams)])
  })

  test.each(['gram', 'kilogram', 'unit'] as const)('no non-breaking space in %s', (unit) => {
    const [text = ''] = soldText(soldOf([{ unit, quantity: at('1234,5') }], [unit]))
    expect(text).not.toContain(NBSP)
    expect(soldText(soldOf([], [unit])).join('')).not.toContain(NBSP)
  })
})

const panelSold = (answer: Parameters<typeof toPanelView>[0]): Sold => toPanelView(structuredClone(answer)).periods.week.sold
const analysisSold = (answer: Parameters<typeof toAnalysisView>[0]): Sold => toAnalysisView(structuredClone(answer)).month.sold

describe('the zero of an empty period', () => {
  test.each([
    ['panelEmptyOneUnit', panelSold(panelEmptyOneUnit), ['0 g']],
    ['panelEmptySeveralUnits', panelSold(panelEmptySeveralUnits), ['0 g', '0 kg']],
    ['panelEmptyNoUnits', panelSold(panelEmptyNoUnits), []],
  ])('the default mode reads %s as Home does', (_name, sold, expected) => {
    expect(soldText(sold)).toEqual(expected)
    expect(soldText(sold, 'perUnit')).toEqual(expected)
  })

  test.each([
    ['analysisEmptyOneUnit', analysisSold(analysisEmptyOneUnit), ['0 g']],
    ['analysisEmptySeveralUnits', analysisSold(analysisEmptySeveralUnits), ['0']],
    ['analysisEmptyNoUnits', analysisSold(analysisEmptyNoUnits), ['0']],
  ])("'collapsed' reads %s as one amount", (_name, sold, expected) => {
    expect(soldText(sold, 'collapsed')).toEqual(expected)
  })

  test('the collapsed zero is the soldZero copy, never a Unit of its own', () => {
    expect(soldText(analysisSold(analysisEmptySeveralUnits), 'collapsed')).toEqual([soldZero()])
  })

  test.each([
    ['panelMixed', panelSold(panelMixed)],
    ['analysisMixed', analysisSold(analysisMixed)],
  ])('a mixed list reads the same in both modes: %s', (_name, sold) => {
    expect(soldText(sold)).toEqual(['3 u', '1,5 kg'])
    expect(soldText(sold, 'collapsed')).toEqual(['3 u', '1,5 kg'])
  })
})

describe('rowQuantityText', () => {
  test('writes a row quantity in its own Unit with a plain space', () => {
    expect(rowQuantityText(at('1,25'), 'kilogram')).toBe('1,25 kg')
    expect(rowQuantityText(at('5'), 'unit')).toBe('5 u')
  })

  test.each([
    ['kilogram', '0 kg'],
    ['unit', '0 u'],
    ['gram', '0 g'],
  ] as const)('a zero in %s reads %s', (unit, text) => {
    expect(rowQuantityText(at('0'), unit)).toBe(text)
  })

  test.each(['0', '0,01', '12', '3,5', '999', '1000', '1250', '1250,5', '1234567'])('a gram figure %s is byte-identical to formatGrams', (typed) => {
    expect(rowQuantityText(at(typed), 'gram')).toBe(formatGrams(Number(typed.replace(',', '.'))))
  })

  test.each(['gram', 'kilogram', 'unit'] as const)('no non-breaking space in %s', (unit) => {
    expect(rowQuantityText(at('1234,5'), unit)).not.toContain(NBSP)
  })
})
