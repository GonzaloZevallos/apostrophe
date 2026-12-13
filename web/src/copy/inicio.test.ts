import { describe, expect, test } from 'vitest'
import { INICIO_TEXT } from './inicio.ts'

describe('the date line words', () => {
  test('the weekdays run from Monday to Sunday', () => {
    expect(INICIO_TEXT.weekdays).toEqual(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
  })

  test('the months run from January to December', () => {
    expect(INICIO_TEXT.months).toEqual([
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
