import type { TFunction } from 'i18next'
import { afterEach, describe, expect, test, vi } from 'vitest'
import {
  chipDate,
  formatDate,
  formatDateLine,
  formatDateLong,
  formatDateShort,
  formatMonthLong,
  formatTodayLong,
  formatWeekdayDay,
  isAfterToday,
  isIsoDate,
  maxSaleDate,
  monthRange,
  parseMonth,
  relativeDay,
  shiftMonth,
  sinceWhen,
  todayRange,
  weekRange,
} from './dates'
import { testT } from '../i18n/testing'

describe('formatDate', () => {
  test('drops the year when it matches today\'s', () => {
    expect(formatDate('2026-10-02', '2026-10-02')).toBe('02/10')
  })

  test('keeps the year when it differs from today\'s', () => {
    expect(formatDate('2025-12-14', '2026-10-02')).toBe('14/12/2025')
  })

  test('rejects a string that is not an API date', () => {
    expect(() => formatDate('02/10/2026', '2026-10-02')).toThrow()
  })
})

describe('chipDate', () => {
  test('reads "Hoy dd/mm" for today', () => {
    expect(chipDate('2026-10-15', '2026-10-15', testT)).toBe('Today 15/10')
  })

  test('reads "dd/mm" for another day of this year, without "Today"', () => {
    expect(chipDate('2026-10-02', '2026-10-15', testT)).toBe('02/10')
  })

  test('a day of another year carries it, and the same month and day is not today', () => {
    expect(chipDate('2025-10-15', '2026-10-15', testT)).toBe('15/10/2025')
  })

  test('words today with the `t` it is given, and leaves another day to the digits', () => {
    const marker = ((key: string) => `<${key}>`) as unknown as TFunction
    expect(chipDate('2026-10-15', '2026-10-15', marker)).toBe('<common:todayWith>')
    expect(chipDate('2026-10-02', '2026-10-15', marker)).toBe('02/10')
  })

  test('rejects a string that is not an API date', () => {
    expect(() => chipDate('15/10/2026', '2026-10-15', testT)).toThrow()
  })
})

describe('formatDateShort', () => {
  test('always drops the year, with no "today" to compare against', () => {
    expect(formatDateShort('2026-10-09')).toBe('09/10')
  })

  test('rejects a string that is not an API date', () => {
    expect(() => formatDateShort('2026-10-09T00:00:00Z')).toThrow()
  })
})

describe('formatDateLong', () => {
  test('always carries the year', () => {
    expect(formatDateLong('2026-09-12')).toBe('12/09/2026')
  })
})

describe('sinceWhen', () => {
  test('wraps formatDate for a price\'s "Rige desde"', () => {
    expect(sinceWhen('2026-09-12', '2026-10-02')).toBe('desde el 12/09')
  })
})

describe('formatMonthLong', () => {
  test('names the month in English, with its year', () => {
    expect(formatMonthLong('2026-10')).toBe('October 2026')
  })

  test('rejects a string that is not an API month', () => {
    expect(() => formatMonthLong('2026-13')).toThrow()
  })
})

describe('shiftMonth', () => {
  test('moves forward within the same year', () => {
    expect(shiftMonth('2026-10', 1)).toBe('2026-11')
  })

  test('moves backward across a year boundary', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
  })
})

describe('todayRange', () => {
  test('is today to today, for "Today"', () => {
    expect(todayRange('2026-10-03')).toEqual({ start: '2026-10-03', end: '2026-10-03' })
  })
})

describe('weekRange', () => {
  test('a Sunday closes the week begun on the Monday before it, across a month', () => {
    // 2026-10-04 is a Sunday; its week starts Monday 2026-09-28.
    expect(weekRange('2026-10-04')).toEqual({ start: '2026-09-28', end: '2026-10-04' })
  })

  test('a Monday opens the week it is in', () => {
    // 2026-10-05 is a Monday.
    expect(weekRange('2026-10-05')).toEqual({ start: '2026-10-05', end: '2026-10-11' })
  })

  test('a week can cross a year boundary', () => {
    // 2026-12-28 is a Monday; its Sunday is 2027-01-03.
    expect(weekRange('2026-12-28')).toEqual({ start: '2026-12-28', end: '2027-01-03' })
  })

  test('a midweek day falls between its Monday and Sunday', () => {
    // 2026-10-03 is a Saturday, in the week of 2026-09-28 to 2026-10-04.
    expect(weekRange('2026-10-03')).toEqual({ start: '2026-09-28', end: '2026-10-04' })
  })
})

describe('monthRange', () => {
  test('a 31-day month', () => {
    expect(monthRange('2026-10-02')).toEqual({ start: '2026-10-01', end: '2026-10-31' })
  })

  test('a 30-day month', () => {
    expect(monthRange('2026-04-15')).toEqual({ start: '2026-04-01', end: '2026-04-30' })
  })

  test('February in a leap year', () => {
    expect(monthRange('2024-02-29')).toEqual({ start: '2024-02-01', end: '2024-02-29' })
  })

  test('February in a non-leap year', () => {
    expect(monthRange('2025-02-14')).toEqual({ start: '2025-02-01', end: '2025-02-28' })
  })

  test('also serves as Fechas\' opening range: the current month\'s first and last day', () => {
    expect(monthRange('2026-01-20')).toEqual({ start: '2026-01-01', end: '2026-01-31' })
  })
})

describe('maxSaleDate', () => {
  test('a sale cannot be dated later than today', () => {
    expect(maxSaleDate('2026-10-03')).toBe('2026-10-03')
  })
})

describe('parseMonth', () => {
  const TODAY = '2026-10-02'

  test.each([
    ['absent', '', '2026-10'],
    ['empty', 'month=', '2026-10'],
    ['garbage', 'month=garbage', '2026-10'],
    ['month 13', 'month=2026-13', '2026-10'],
    ['month 00', 'month=2026-00', '2026-10'],
    ['one-digit month', 'month=2026-1', '2026-10'],
    ['a full date', 'month=2026-10-01', '2026-10'],
    ['a valid past month', 'month=2026-01', '2026-01'],
    ['a valid future month', 'month=2027-03', '2027-03'],
    ['two values: the first valid one', 'month=2026-03&month=2026-04', '2026-03'],
    ['two values: the first is garbage, the second valid', 'month=x&month=2026-04', '2026-04'],
    ['other parameters are ignored', 'q=1&month=2025-12', '2025-12'],
  ])('%s', (_name, search, expected) => {
    expect(parseMonth(new URLSearchParams(search), TODAY)).toBe(expected)
  })
})

describe('formatTodayLong', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test.each([
    ['es', '2026-10-29', 'Jueves 29 de octubre'],
    ['es', '2026-09-30', 'Miércoles 30 de septiembre'],
    ['es-AR', '2026-10-03', 'Sábado 3 de octubre'],
    ['en', '2026-10-29', 'Thursday, October 29'],
    ['en', '2026-09-30', 'Wednesday, September 30'],
  ])('%s reads %s as "%s"', (language, iso, expected) => {
    expect(formatTodayLong(iso, language)).toBe(expected)
  })

  test.each([
    ['2028-02-29', 'Tuesday, February 29'],
    ['2026-12-31', 'Thursday, December 31'],
    ['2026-01-01', 'Thursday, January 1'],
  ])('%s reads %s, with no year', (iso, expected) => {
    expect(formatTodayLong(iso, 'en')).toBe(expected)
  })

  test.each(['Pacific/Kiritimati', 'Pacific/Pago_Pago'])('reads the same under the process time zone %s', (zone) => {
    vi.stubEnv('TZ', zone)
    expect(formatTodayLong('2026-10-29', 'en')).toBe('Thursday, October 29')
    expect(formatTodayLong('2026-10-29', 'es')).toBe('Jueves 29 de octubre')
  })

  test.each(['en-xa', 'en-XA', 'en_US', ''])('the unusable tag "%s" gives the English form', (tag) => {
    expect(formatTodayLong('2026-10-29', tag)).toBe('Thursday, October 29')
  })

  test('rejects a string that is not an API date', () => {
    expect(() => formatTodayLong('29/10/2026', 'en')).toThrow('not an API date: 29/10/2026')
  })
})

describe('isIsoDate', () => {
  test.each(['', '2026-13-01', '2026-00-10', '2026-02-29', '2026-02-30', '2026-04-31', '0000-01-01', '2026-1-05', '26-01-05', ' 2026-01-05', '2026-01-05 '])(
    'refuses %j',
    (text) => {
      expect(isIsoDate(text)).toBe(false)
    },
  )

  test.each(['2024-02-29', '0001-01-01', '2026-02-28', '2026-12-31', '2000-02-29'])('accepts %j', (text) => {
    expect(isIsoDate(text)).toBe(true)
  })
})

describe('isAfterToday', () => {
  test.each([
    ['today', '2026-11-25', false],
    ['yesterday', '2026-11-24', false],
    ['tomorrow', '2026-11-26', true],
    ['next year', '2027-01-01', true],
    ['an earlier month', '2026-10-31', false],
  ])('%s is %s against 2026-11-25', (_name, iso, expected) => {
    expect(isAfterToday(iso, '2026-11-25')).toBe(expected)
  })
})

describe('formatWeekdayDay', () => {
  test.each([
    ['en', '2026-11-23', 'Monday 23'],
    ['en', '2026-11-29', 'Sunday 29'],
    ['en', '2026-12-01', 'Tuesday 1'],
    ['es', '2026-11-23', 'Lunes 23'],
    ['es', '2026-12-01', 'Martes 1'],
    ['en-XA', '2026-11-23', 'Monday 23'],
    ['', '2026-11-23', 'Monday 23'],
  ])('%s reads %s as "%s"', (language, iso, expected) => {
    expect(formatWeekdayDay(iso, language)).toBe(expected)
  })

  test('rejects a string that is not an API date', () => {
    expect(() => formatWeekdayDay('23/11/2026', 'en')).toThrow('not an API date: 23/11/2026')
  })

  test('shares no cached formatter with the long form of the same language', () => {
    expect(formatTodayLong('2026-11-23', 'en')).toBe('Monday, November 23')
    expect(formatWeekdayDay('2026-11-23', 'en')).toBe('Monday 23')
    expect(formatTodayLong('2026-11-23', 'en')).toBe('Monday, November 23')
  })
})

describe('relativeDay', () => {
  const TODAY = '2026-11-26'

  test.each([
    ['2026-11-23', { kind: 'weekday', weekday: 0, date: '23/11' }],
    ['2026-11-29', { kind: 'weekday', weekday: 6, date: '29/11' }],
    [TODAY, { kind: 'today' }],
    ['2026-11-25', { kind: 'weekday', weekday: 2, date: '25/11' }],
    ['2026-11-28', { kind: 'weekday', weekday: 5, date: '28/11' }],
    ['2025-11-24', { kind: 'weekday', weekday: 0, date: '24/11' }],
  ])('%s reads %j, under any process time zone', (spentOn, expected) => {
    for (const zone of ['America/Argentina/Buenos_Aires', 'Pacific/Auckland']) {
      vi.stubEnv('TZ', zone)
      expect(relativeDay(spentOn, TODAY)).toEqual(expected)
    }
  })

  test('rejects a string that is not an API date', () => {
    expect(() => relativeDay('23/11/2026', TODAY)).toThrow('not an API date: 23/11/2026')
  })
})

describe('formatDateLine', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test.each([
    ['2026-11-23', 'Monday 23 November'],
    ['2026-11-24', 'Tuesday 24 November'],
    ['2026-11-25', 'Wednesday 25 November'],
    ['2026-11-26', 'Thursday 26 November'],
    ['2026-11-27', 'Friday 27 November'],
    ['2026-11-28', 'Saturday 28 November'],
    ['2026-11-29', 'Sunday 29 November'],
  ])('names the weekday of %s', (iso, line) => {
    expect(formatDateLine(iso, testT)).toBe(line)
  })

  test.each([
    ['2026-01-01', 'Thursday 1 January'],
    ['2026-02-01', 'Sunday 1 February'],
    ['2026-03-01', 'Sunday 1 March'],
    ['2026-04-01', 'Wednesday 1 April'],
    ['2026-05-01', 'Friday 1 May'],
    ['2026-06-01', 'Monday 1 June'],
    ['2026-07-01', 'Wednesday 1 July'],
    ['2026-08-01', 'Saturday 1 August'],
    ['2026-09-01', 'Tuesday 1 September'],
    ['2026-10-01', 'Thursday 1 October'],
    ['2026-11-01', 'Sunday 1 November'],
    ['2026-12-01', 'Tuesday 1 December'],
  ])('names the month of %s', (iso, line) => {
    expect(formatDateLine(iso, testT)).toBe(line)
  })

  test('writes a single-digit day with no leading zero and a double-digit day as it is', () => {
    expect(formatDateLine('2026-10-09', testT)).toBe('Friday 9 October')
    expect(formatDateLine('2026-10-29', testT)).toBe('Thursday 29 October')
  })

  test.each([
    ['2026-12-31', 'Thursday 31 December'],
    ['2027-01-01', 'Friday 1 January'],
    ['2028-02-29', 'Tuesday 29 February'],
  ])('crosses the year and the leap day: %s', (iso, line) => {
    expect(formatDateLine(iso, testT)).toBe(line)
  })

  test('takes the weekday and month words from the `t` it is given', () => {
    const marker = ((key: string) => `<${key}>`) as unknown as TFunction
    expect(formatDateLine('2026-10-29', marker)).toBe('<inicio:weekday.thursday> 29 <inicio:month.october>')
  })

  test.each(['Pacific/Kiritimati', 'Pacific/Pago_Pago'])('does not move with the device zone (%s)', (zone) => {
    vi.stubEnv('TZ', zone)
    expect(formatDateLine('2026-10-29', testT)).toBe('Thursday 29 October')
    expect(formatDateLine('2026-11-23', testT)).toBe('Monday 23 November')
  })

  test.each(['2026-13-01', '2026-00-10', '2026-02-30', '2026-10-00', '29/10/2026', '', '2026-10-9'])('throws for %j', (iso) => {
    expect(() => formatDateLine(iso, testT)).toThrow()
  })
})
