/**
 * `salesSums` at its function seam: the count and total of a list of Sales, summed in whole
 * hundredths, and the unpaid figures no screen reads yet.
 */

import { describe, expect, test } from 'vitest'
import type { Sale } from '../../api/sales'
import { saleWith } from './saleWith'
import { salesSums } from './salesSums'

const line = { id: 1 } as unknown as Sale['lines'][number]

function sale(total: number, state: Sale['payment_state'] = 'paid', overrides: Partial<Sale> = {}): Sale {
  return saleWith(state, { total, ...overrides })
}

describe('count and total', () => {
  test('a Sale of three lines counts 1', () => {
    const sums = salesSums([sale(30, 'paid', { lines: [line, line, line] })])
    expect(sums.count).toBe(1)
    expect(sums.total).toBe(30)
  })

  test('an empty list is zero everywhere', () => {
    expect(salesSums([])).toEqual({ count: 0, total: 0, unpaid: { count: 0, stillOwed: 0 } })
  })

  test('0.10 + 0.20 + 0.30 is exactly 0.60', () => {
    expect(salesSums([sale(0.1), sale(0.2), sale(0.3)]).total).toBe(0.6)
  })

  test('a sum at scale 0 stays whole', () => {
    expect(salesSums([sale(1500), sale(2500), sale(1000)]).total).toBe(5000)
  })

  test('Shipping and unpaid Sales are in the total', () => {
    const sums = salesSums([
      sale(100, 'paid', { shipping_charged: 20 }),
      sale(50, 'unpaid'),
      sale(25.5, 'part_paid', { still_owed: 10 }),
      sale(10, null),
    ])
    expect(sums.count).toBe(4)
    expect(sums.total).toBe(185.5)
  })
})

describe('unpaid', () => {
  test('keeps unpaid and part_paid, and leaves out paid and null', () => {
    const sums = salesSums([
      sale(100, 'paid'),
      sale(200, 'unpaid', { still_owed: 200 }),
      sale(300, 'part_paid', { still_owed: 120 }),
      sale(400, null),
    ])
    expect(sums.unpaid.count).toBe(2)
  })

  test('stillOwed sums still_owed over those rows in hundredths', () => {
    const sums = salesSums([sale(1, 'unpaid', { still_owed: 0.1 }), sale(1, 'part_paid', { still_owed: 0.2 }), sale(1, 'unpaid', { still_owed: 0.3 })])
    expect(sums.unpaid.stillOwed).toBe(0.6)
  })

  test('stillOwed is null when a part_paid row has still_owed null', () => {
    const sums = salesSums([sale(100, 'unpaid', { still_owed: 100 }), sale(100, 'part_paid', { still_owed: null })])
    expect(sums.unpaid.stillOwed).toBeNull()
    expect(sums.unpaid.count).toBe(2)
  })

  test('stillOwed is null when a part_paid row has still_owed 0', () => {
    expect(salesSums([sale(100, 'part_paid', { still_owed: 0 })]).unpaid.stillOwed).toBeNull()
  })
})
