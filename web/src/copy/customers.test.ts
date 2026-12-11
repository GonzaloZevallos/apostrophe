/** The card's age line and the day-count rule it shares with the debtor row's age. */

import { describe, expect, test } from 'vitest'
import { CUSTOMERS_TEXT, dayCountForm } from './customers'

describe('dayCountForm', () => {
  test('is today at 0, one at 1 and many from 2', () => {
    expect(dayCountForm(0)).toBe('same-day')
    expect(dayCountForm(1)).toBe('one-day')
    expect(dayCountForm(2)).toBe('n-days')
    expect(dayCountForm(40)).toBe('n-days')
  })
})

describe('CUSTOMERS_TEXT.oldestDebt', () => {
  test('reads Today at 0 days, 1 day at 1 and N days after', () => {
    expect(CUSTOMERS_TEXT.oldestDebt('14/09', 0)).toBe('Oldest debt 14/09 · Today')
    expect(CUSTOMERS_TEXT.oldestDebt('14/09', 1)).toBe('Oldest debt 14/09 · 1 day')
    expect(CUSTOMERS_TEXT.oldestDebt('14/09', 12)).toBe('Oldest debt 14/09 · 12 days')
  })
})

describe('CUSTOMERS_TEXT.debtorAge (unchanged by the shared rule)', () => {
  test('keeps its wording at 0, 1 and N days', () => {
    expect(CUSTOMERS_TEXT.debtorAge(0)).toBe('Today')
    expect(CUSTOMERS_TEXT.debtorAge(1)).toBe('1 day ago')
    expect(CUSTOMERS_TEXT.debtorAge(5)).toBe('5 days ago')
  })
})
