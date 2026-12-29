import { describe, expect, test } from 'vitest'
import { testT } from '../i18n/testing'

const WEEKDAY_KEYS = [
  'inicio:weekday.monday',
  'inicio:weekday.tuesday',
  'inicio:weekday.wednesday',
  'inicio:weekday.thursday',
  'inicio:weekday.friday',
  'inicio:weekday.saturday',
  'inicio:weekday.sunday',
] as const

const MONTH_KEYS = [
  'inicio:month.january',
  'inicio:month.february',
  'inicio:month.march',
  'inicio:month.april',
  'inicio:month.may',
  'inicio:month.june',
  'inicio:month.july',
  'inicio:month.august',
  'inicio:month.september',
  'inicio:month.october',
  'inicio:month.november',
  'inicio:month.december',
] as const

describe('the date line words', () => {
  test('the weekdays run from Monday to Sunday', () => {
    expect(WEEKDAY_KEYS.map((key) => testT(key))).toEqual(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
  })

  test('the months run from January to December', () => {
    expect(MONTH_KEYS.map((key) => testT(key))).toEqual([
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ])
  })
})
