/** `todayPriceRows`: the rows of the "Today's prices" card, asserted on the real English copy. */

import { describe, expect, test } from 'vitest'
import { moneyFormatter } from '../../format/money'
import { testT } from '../../i18n/testing'
import type { Variety } from '../Variedades'
import { todayPriceRows } from './todayPriceRows'

const money = moneyFormatter({ symbol: '$', decimals: 2 })

type Price = NonNullable<Variety['current_price']>

function priceOf(over: Partial<Price> = {}): Price {
  return { id: 1, effective_from: '2026-09-25', list_price: 10, bulk_price: 8, bulk_minimum: 500, vip_price: null, ...over }
}

const LIST = { label: 'Price per gram', value: money.keepTogether(money.money(10)) }
const BULK = { label: 'Bulk price', value: money.keepTogether(money.money(8)) }

describe('todayPriceRows', () => {
  test('Bulk pricing on with a bulk price gives the List row then the Bulk row', () => {
    expect(todayPriceRows(priceOf(), 'gram', true, money, testT)).toEqual([LIST, BULK])
  })

  test('Bulk pricing off gives the List row alone, whatever the saved bulk price', () => {
    expect(todayPriceRows(priceOf(), 'gram', false, money, testT)).toEqual([LIST])
  })

  test('a null bulk price gives the List row alone', () => {
    expect(todayPriceRows(priceOf({ bulk_price: null }), 'gram', true, money, testT)).toEqual([LIST])
  })

  test.each([
    ['unit', 'Price per unit'],
    ['furlong', 'Price'],
  ])('the List row of a Product sold by %s reads %s, and the Bulk row names no Unit', (unit, label) => {
    expect(todayPriceRows(priceOf(), unit, true, money, testT)).toEqual([{ ...LIST, label }, BULK])
  })

  test('no price today gives null', () => {
    expect(todayPriceRows(null, 'gram', true, money, testT)).toBeNull()
  })

  test('the Bulk minimum is in no row', () => {
    const rows = todayPriceRows(priceOf({ bulk_minimum: 500 }), 'gram', true, money, testT) ?? []
    for (const row of rows) {
      expect(row.value).not.toContain('500')
    }
  })
})
