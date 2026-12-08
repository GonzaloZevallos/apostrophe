/**
 * The figures of a list of Sales: how many and what they add up to. Pure: it reads only the rows
 * it is given, never a clock, the Payments or a Customer's Balance. Each amount is taken in whole
 * hundredths (`Math.round(x * 100)`) and divided by 100 once at the end, so 0.10 + 0.20 + 0.30
 * is exactly 0.60.
 */

import type { Sale } from '../../api/sales'

export interface SalesSums {
  /** The number of Sales, never of lines. */
  count: number
  /** The sum of `sale.total`, paid or not, Shipping included. */
  total: number
  /** The Sales still owing (`unpaid` or `part_paid`). No screen reads this yet: only its tests do. */
  unpaid: { count: number; stillOwed: number | null }
}

const hundredths = (amount: number): number => Math.round(amount * 100)

export function salesSums(sales: Sale[]): SalesSums {
  let total = 0
  let unpaidCount = 0
  let owed = 0
  let owedKnown = true
  for (const sale of sales) {
    total += hundredths(sale.total)
    if (sale.payment_state !== 'unpaid' && sale.payment_state !== 'part_paid') continue
    unpaidCount += 1
    const stillOwed = sale.still_owed
    // The same rule as `partPaid()` in salePayment.ts: a part-paid row without a positive amount owed cannot be summed.
    if (sale.payment_state === 'part_paid' && (stillOwed === null || !Number.isFinite(stillOwed) || stillOwed <= 0)) {
      owedKnown = false
      continue
    }
    owed += hundredths(stillOwed ?? 0)
  }
  return { count: sales.length, total: total / 100, unpaid: { count: unpaidCount, stillOwed: owedKnown ? owed / 100 : null } }
}
