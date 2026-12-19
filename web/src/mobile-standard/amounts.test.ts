import { describe, expect, test } from 'vitest'
import { COMMON_TEXT } from '../copy/common'
import { UNIT_KEYS, UNIT_TEXT } from '../copy/units'
import type { Hundredths } from '../domain/stockUnit'
import { formatQuantity } from '../format/quantity'
import { ENGLISH_STATIC } from '../i18n/englishStatic.ts'
import { resolveKey } from '../i18n/resolve.ts'
import { AMOUNT_SOURCES, SOLD_AMOUNT_SOURCES } from './amounts.ts'

const AMOUNT = new RegExp(AMOUNT_SOURCES[0] ?? '')
const NO_BREAK_SPACE = String.fromCharCode(0xa0)
const QUANTITIES = [0, 5, 50, 125, 12500, 125000, 99999999900, -50].map((h) => h as Hundredths)
const SUFFIX = resolveKey(ENGLISH_STATIC, 'common:gramsSold', { grams: '' })

function abbrOf(unit: (typeof UNIT_KEYS)[number]): string {
  return resolveKey(ENGLISH_STATIC, `products:unit.${unit}.abbr`)
}

describe('AMOUNT_SOURCES', () => {
  test('is built from the same texts the copy shows', () => {
    for (const unit of UNIT_KEYS) expect(abbrOf(unit)).toBe(UNIT_TEXT[unit].abbr())
    expect(SUFFIX).toBe(COMMON_TEXT.soldSuffix)
    expect(AMOUNT_SOURCES).toHaveLength(1)
  })

  test('matches every quantity in every Unit as formatQuantity prints it, with the raw no-break space', () => {
    for (const unit of UNIT_KEYS) {
      for (const hundredths of QUANTITIES) {
        // The minus formatQuantity prints is the ASCII hyphen-minus.
        const text = formatQuantity(hundredths, unit)
        expect(text, unit).toContain(NO_BREAK_SPACE)
        expect(AMOUNT.test(text), text).toBe(true)
      }
    }
  })

  test('matches each of them with the sold suffix appended', () => {
    for (const unit of UNIT_KEYS) {
      for (const hundredths of QUANTITIES) {
        const text = `${formatQuantity(hundredths, unit)}${SUFFIX}`
        expect(AMOUNT.test(text), text).toBe(true)
      }
    }
  })

  test('matches a plain space and an ungrouped integer part', () => {
    expect(AMOUNT.test(`1250 ${abbrOf('gram')}`)).toBe(true)
    expect(AMOUNT.test(`1.250${NO_BREAK_SPACE}${abbrOf('kilogram')}`)).toBe(true)
  })

  test('rejects money, a bare count and the suffix alone', () => {
    expect(AMOUNT.test('$ 11.000')).toBe(false)
    expect(AMOUNT.test('12')).toBe(false)
    expect(AMOUNT.test(SUFFIX)).toBe(false)
  })

  test('rejects a wrong separator, a wrong suffix spacing and a trailing character', () => {
    const grams = formatQuantity(125 as Hundredths, 'gram')
    const bare = `1,25 ${abbrOf('gram')}`
    expect(AMOUNT.test(`${bare}  ${SUFFIX.trim()}`)).toBe(false)
    expect(AMOUNT.test(`${bare}${NO_BREAK_SPACE}${SUFFIX.trim()}`)).toBe(false)
    expect(AMOUNT.test(`${grams}x`)).toBe(false)
    expect(AMOUNT.test(`${grams}${SUFFIX}x`)).toBe(false)
    expect(AMOUNT.test(`x${grams}`)).toBe(false)
  })
})

const SOLD_AMOUNT = new RegExp(SOLD_AMOUNT_SOURCES[0] ?? '')

describe('SOLD_AMOUNT_SOURCES', () => {
  test('has one source', () => {
    expect(SOLD_AMOUNT_SOURCES).toHaveLength(1)
  })

  test('matches every quantity in every Unit with the sold suffix appended', () => {
    for (const unit of UNIT_KEYS) {
      for (const hundredths of QUANTITIES) {
        const text = `${formatQuantity(hundredths, unit)}${SUFFIX}`
        expect(SOLD_AMOUNT.test(text), text).toBe(true)
      }
    }
  })

  test('refuses the bare amount and the suffix on its own', () => {
    for (const unit of UNIT_KEYS) {
      const bare = formatQuantity(125 as Hundredths, unit)
      expect(SOLD_AMOUNT.test(bare), bare).toBe(false)
    }
    expect(SOLD_AMOUNT.test(SUFFIX)).toBe(false)
    expect(SOLD_AMOUNT.test(SUFFIX.trim())).toBe(false)
  })

  test('refuses money and a trailing character after the suffix', () => {
    expect(SOLD_AMOUNT.test(`$ 11.000${SUFFIX}`)).toBe(false)
    expect(SOLD_AMOUNT.test(`${formatQuantity(125 as Hundredths, 'gram')}${SUFFIX}x`)).toBe(false)
  })
})
