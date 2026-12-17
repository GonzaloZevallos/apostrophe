/** `archiveDetail` and `bulkLineText`: every branch, on the real English copy. */

import { describe, expect, test } from 'vitest'
import { moneyFormatter } from '../../format/money'
import type { PriceRow } from './PriceRows'
import { archiveDetail, bulkLineText } from './productQuantityLines'

const money = moneyFormatter({ symbol: '$', decimals: 2 })
const TAIL = 'they stop showing on Home and in the lists, but the stock is kept.'
const NBSP = ' '

describe('archiveDetail', () => {
  test('no stock row, a quantity that is not a number, or 0 gives the generic sentence', () => {
    const generic = `If you archive it, ${TAIL}`
    expect(archiveDetail(null)).toBe(generic)
    expect(archiveDetail({ quantity: '2', unit: 'kilogram' })).toBe(generic)
    expect(archiveDetail({ quantity: null, unit: 'kilogram' })).toBe(generic)
    expect(archiveDetail({ quantity: Number.NaN, unit: 'kilogram' })).toBe(generic)
    expect(archiveDetail({ quantity: 0, unit: 'kilogram' })).toBe(generic)
    expect(archiveDetail({ quantity: 0, unit: 'bogus' })).toBe(generic)
  })

  test('a positive quantity is written in the Unit of the row', () => {
    expect(archiveDetail({ quantity: 2, unit: 'kilogram' })).toBe(`You have 2${NBSP}kg left. If you archive it, ${TAIL}`)
    expect(archiveDetail({ quantity: 5, unit: 'unit' })).toBe(`You have 5${NBSP}u left. If you archive it, ${TAIL}`)
    expect(archiveDetail({ quantity: 1250, unit: 'gram' })).toBe(`You have 1.250${NBSP}g left. If you archive it, ${TAIL}`)
  })

  test('a negative quantity is a shortfall written positive in the Unit of the row', () => {
    expect(archiveDetail({ quantity: -1.5, unit: 'kilogram' })).toBe(`It has a shortfall of 1,5${NBSP}kg. If you archive it, ${TAIL}`)
    expect(archiveDetail({ quantity: -3, unit: 'unit' })).toBe(`It has a shortfall of 3${NBSP}u. If you archive it, ${TAIL}`)
    expect(archiveDetail({ quantity: -500, unit: 'gram' })).toBe(`It has a shortfall of 500${NBSP}g. If you archive it, ${TAIL}`)
  })

  test('a positive quantity in an unknown Unit says it has stock, with no figure and no abbreviation', () => {
    for (const unit of ['pound', null, undefined, 3]) {
      expect(archiveDetail({ quantity: 2, unit })).toBe(`It still has stock. If you archive it, ${TAIL}`)
    }
  })

  test('a negative quantity in an unknown Unit says it has a shortfall, with no figure and no abbreviation', () => {
    for (const unit of ['pound', null, undefined, 3]) {
      expect(archiveDetail({ quantity: -2, unit })).toBe(`It has a shortfall. If you archive it, ${TAIL}`)
    }
  })

  test('a figure off the hundredths grid in a known Unit counts as unreadable', () => {
    expect(archiveDetail({ quantity: 1.234, unit: 'kilogram' })).toBe(`It still has stock. If you archive it, ${TAIL}`)
    expect(archiveDetail({ quantity: -1.234, unit: 'kilogram' })).toBe(`It has a shortfall. If you archive it, ${TAIL}`)
  })
})

function rowOf(over: Partial<PriceRow> = {}): PriceRow {
  return { id: 1, effective_from: '2026-09-25', list_price: 10, bulk_price: 8, bulk_minimum: 1.5, vip_price: null, ...over }
}

const PRICE = money.keepTogether(money.money(8))

describe('bulkLineText', () => {
  test('no Bulk price gives no line', () => {
    expect(bulkLineText(rowOf({ bulk_price: null }), 'kilogram', money)).toBeNull()
  })

  test('no Bulk minimum gives no line, even with a known Unit', () => {
    expect(bulkLineText(rowOf({ bulk_minimum: null }), 'kilogram', money)).toBeNull()
    expect(bulkLineText(rowOf({ bulk_minimum: null }), 'bogus', money)).toBeNull()
  })

  test('a known Unit and a readable minimum read From <figure> · <price>', () => {
    expect(bulkLineText(rowOf({ bulk_minimum: 1.5 }), 'kilogram', money)).toBe(`From 1,5${NBSP}kg · ${PRICE}`)
    expect(bulkLineText(rowOf({ bulk_minimum: 6 }), 'unit', money)).toBe(`From 6${NBSP}u · ${PRICE}`)
    expect(bulkLineText(rowOf({ bulk_minimum: 1250 }), 'gram', money)).toBe(`From 1.250${NBSP}g · ${PRICE}`)
  })

  test('an unknown Unit gives Bulk price: <price>, never the minimum or a gram', () => {
    for (const unit of ['pound', null, undefined, 3]) {
      const line = bulkLineText(rowOf({ bulk_minimum: 1250 }), unit, money)
      expect(line).toBe(`Bulk price: ${PRICE}`)
      expect(line).not.toContain('1')
      expect(line).not.toMatch(/\bg\b/)
    }
  })

  test('an unreadable minimum in a known Unit gives Bulk price: <price>', () => {
    expect(bulkLineText(rowOf({ bulk_minimum: 1.234 }), 'kilogram', money)).toBe(`Bulk price: ${PRICE}`)
    expect(bulkLineText(rowOf({ bulk_minimum: Number.NaN }), 'gram', money)).toBe(`Bulk price: ${PRICE}`)
  })
})
