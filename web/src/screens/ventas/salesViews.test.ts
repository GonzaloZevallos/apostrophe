import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { rangeFor, SALES_VIEW_KINDS } from './salesViews'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2031-05-17T12:00:00Z'))
})
afterEach(() => vi.useRealTimers())

const r = (from: string, to: string) => ({ date_from: from, date_to: to })

describe('rangeFor', () => {
  test('the kinds are the five views, in order', () => {
    expect(SALES_VIEW_KINDS).toEqual(['today', 'week', 'month', 'dates', 'unpaid'])
  })

  test.each([
    // [label, today, week, month]
    ['a Monday', '2026-12-07', r('2026-12-07', '2026-12-13'), r('2026-12-01', '2026-12-31')],
    ['a Sunday', '2026-12-13', r('2026-12-07', '2026-12-13'), r('2026-12-01', '2026-12-31')],
    ['2026-12-31', '2026-12-31', r('2026-12-28', '2027-01-03'), r('2026-12-01', '2026-12-31')],
    ['2027-01-01', '2027-01-01', r('2026-12-28', '2027-01-03'), r('2027-01-01', '2027-01-31')],
    ['a leap February end', '2028-02-29', r('2028-02-28', '2028-03-05'), r('2028-02-01', '2028-02-29')],
    ['a 30-day month end', '2026-04-30', r('2026-04-27', '2026-05-03'), r('2026-04-01', '2026-04-30')],
  ])('on %s', (_name, today, week, month) => {
    expect(rangeFor('today', today, null)).toEqual(r(today, today))
    expect(rangeFor('week', today, null)).toEqual(week)
    expect(rangeFor('month', today, null)).toEqual(month)
    expect(rangeFor('unpaid', today, null)).toEqual(r(today, today))
  })

  test('dates is the range given, or the month before one is given', () => {
    expect(rangeFor('dates', '2026-12-09', { start: '2026-11-03', end: '2026-11-09' })).toEqual(r('2026-11-03', '2026-11-09'))
    expect(rangeFor('dates', '2026-12-09', null)).toEqual(r('2026-12-01', '2026-12-31'))
  })

  test('a range given never follows a later today', () => {
    const kept = { start: '2026-11-03', end: '2026-11-09' }
    expect(rangeFor('dates', '2027-03-01', kept)).toEqual(r('2026-11-03', '2026-11-09'))
  })
})
