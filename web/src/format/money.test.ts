import { describe, expect, test } from 'vitest'
import {
  formatGrams,
  formatQuantity,
  moneyFormatter,
} from './money'
import vectors from './money.vectors.json'

interface Vector {
  amount: string
  decimals: number
  symbol: string
  spaced: string
  attached: string | null
  signed: string
}

describe('moneyFormatter over money.vectors.json', () => {
  const rows: Vector[] = vectors
  const id = (row: Vector): string => `${row.symbol} ${row.amount} at ${row.decimals}`

  test.each(rows)('$symbol $amount at $decimals decimals writes the spaced and the signed form', (row) => {
    const money = moneyFormatter({ symbol: row.symbol, decimals: row.decimals })
    expect(money.magnitude(row.amount), id(row)).toBe(row.spaced)
    expect(money.signed(row.amount), id(row)).toBe(row.signed)
    if (!row.amount.startsWith('-')) expect(money.money(row.amount), id(row)).toBe(row.spaced)
  })

  test.each(rows.filter((row) => row.attached !== null))(
    '$symbol $amount at $decimals decimals writes the attached form',
    (row) => {
      expect(moneyFormatter({ symbol: row.symbol, decimals: row.decimals }).attached(row.amount)).toBe(row.attached)
    },
  )

  test('a JSON number gives the same text as its decimal string', () => {
    const money = moneyFormatter({ symbol: '$', decimals: 2 })
    expect(money.money(1.005)).toBe('$ 1,01')
    expect(money.money(11000.5)).toBe('$ 11.000,50')
    expect(money.money(1e21)).toBe('$ 1.000.000.000.000.000.000.000,00')
    expect(money.money(0.0000001)).toBe('$ 0,00')
  })

  test('a "$" business with 0 decimals reads $ 11.000 byte for byte as before the format was the business\'s', () => {
    const money = moneyFormatter({ symbol: '$', decimals: 0 })
    const expected: [number, string][] = [
      [0, '$ 0'],
      [1, '$ 1'],
      [500, '$ 500'],
      [999999, '$ 999.999'],
      [11000, '$ 11.000'],
      [1234567, '$ 1.234.567'],
      [10999.6, '$ 11.000'],
      [11000.5, '$ 11.001'],
    ]
    for (const [pesos, text] of expected) expect(money.money(pesos)).toBe(text)
    expect(money.signed(-4500)).toBe('\u2212$ 4.500')
    expect(money.magnitude(-2000)).toBe('$ 2.000')
  })

  test('a negative figure that rounds to zero shows no minus sign', () => {
    const money = moneyFormatter({ symbol: 'US$', decimals: 0 })
    expect(money.money(-0.4)).toBe('US$ 0')
    expect(money.signed(-0.4)).toBe('US$ 0')
  })

  test('a symbol with regular-expression characters is kept together literally', () => {
    const money = moneyFormatter({ symbol: 'R$', decimals: 2 })
    expect(money.keepTogether('Pay R$ 5,00 or $ 5 now')).toBe('Pay R$\u00a05,00 or $ 5 now')
    expect(moneyFormatter({ symbol: '$', decimals: 0 }).keepTogether('A $ 5 and a $ x')).toBe('A $\u00a05 and a $ x')
    expect(moneyFormatter({ symbol: '$&', decimals: 0 }).keepTogether('a $& 5')).toBe('a $&\u00a05')
  })

  test('a negative amount is kept together with its symbol, a bare minus is not', () => {
    const money = moneyFormatter({ symbol: '$', decimals: 0 })
    expect(money.keepTogether(money.money(-537500))).toBe('$ -537.500')
    expect(money.keepTogether('A $ -x and a $ - 5')).toBe('A $ -x and a $ - 5')
  })

  test('something that is not an amount is refused', () => {
    expect(() => moneyFormatter({ symbol: '$', decimals: 0 }).money('abc')).toThrow('Not an amount: abc')
  })
})

const zeroDecimals = moneyFormatter({ symbol: '$', decimals: 0 })

describe('a "$" business with 0 decimals: money', () => {
  test('whole pesos with a dot as the thousands separator', () => {
    expect(zeroDecimals.money(11000)).toBe('$ 11.000')
  })

  test('rounds to the nearest peso', () => {
    expect(zeroDecimals.money(10999.6)).toBe('$ 11.000')
  })

  test('a small amount carries no thousands dot', () => {
    expect(zeroDecimals.money(500)).toBe('$ 500')
  })

  test('a seven-figure amount gets two dots', () => {
    expect(zeroDecimals.money(1234567)).toBe('$ 1.234.567')
  })

  test('zero', () => {
    expect(zeroDecimals.money(0)).toBe('$ 0')
  })

  test('a JSON number that is not whole is shown at the display decimals, half away from zero', () => {
    expect(zeroDecimals.money(11000.5)).toBe('$ 11.001')
    expect(zeroDecimals.money(11000.49)).toBe('$ 11.000')
    expect(zeroDecimals.money(0.25)).toBe('$ 0')
    expect(zeroDecimals.money(-0.25)).toBe('$ 0')
  })

  test('a whole amount reads the same as before', () => {
    expect(zeroDecimals.money(1)).toBe('$ 1')
    expect(zeroDecimals.money(999999)).toBe('$ 999.999')
  })
})

describe('the signed and magnitude forms with a figure that is not whole', () => {
  test('a negative half rounds away from zero', () => {
    expect(zeroDecimals.signed(-4500.5)).toBe('−$ 4.501')
    expect(zeroDecimals.magnitude(-2000.5)).toBe('$ 2.001')
  })

  test('a negative figure that rounds to zero shows no minus sign', () => {
    expect(zeroDecimals.signed(-0.4)).toBe('$ 0')
  })
})

describe('a "$" business with 0 decimals: magnitude', () => {
  test('a credit (negative) balance shows as its magnitude, with no minus sign', () => {
    expect(zeroDecimals.magnitude(-2000)).toBe('$ 2.000')
  })

  test('a positive balance formats the same as money', () => {
    expect(zeroDecimals.magnitude(15000)).toBe('$ 15.000')
  })
})

describe('a "$" business with 0 decimals: signed', () => {
  test('a negative amount gives U+2212 and its magnitude', () => {
    expect(zeroDecimals.signed(-4500)).toBe('−$ 4.500')
  })

  test('zero carries no sign', () => {
    expect(zeroDecimals.signed(0)).toBe('$ 0')
  })

  test('a positive amount formats the same as money', () => {
    expect(zeroDecimals.signed(4500)).toBe('$ 4.500')
  })

  test('a negative single peso still carries the sign', () => {
    expect(zeroDecimals.signed(-1)).toBe('−$ 1')
  })
})

describe('formatGrams', () => {
  test('a whole amount carries no decimals', () => {
    expect(formatGrams(10)).toBe('10 g')
  })

  test('up to two decimals with a comma', () => {
    expect(formatGrams(3.5)).toBe('3,5 g')
  })

  test('a decimal string from the API is read the same way', () => {
    expect(formatGrams('18.50')).toBe('18,5 g')
  })
})

describe('formatQuantity', () => {
  test.each([
    [1, '0,01'],
    [10, '0,1'],
    [105, '1,05'],
    [350, '3,5'],
    [100000, '1.000'],
    [0, '0'],
    [123456789, '1.234.567,89'],
  ])('%i hundredths read %s', (hundredths, expected) => {
    expect(formatQuantity(hundredths)).toBe(expected)
  })
})

describe('fromMinor', () => {
  test.each([
    [850025, 2, '8500.25'],
    [5, 2, '0.05'],
    [0, 2, '0.00'],
    [850025, 0, '850025'],
    [850025, 1, '85002.5'],
  ])('%i minor units at %i decimals is %j', (minor, decimals, expected) => {
    expect(moneyFormatter({ symbol: 'US$', decimals }).fromMinor(minor)).toBe(expected)
  })

  test('its decimals are the formatter\'s own, and the result feeds money()', () => {
    const money = moneyFormatter({ symbol: 'US$', decimals: 2 })
    expect(money.money(money.fromMinor(850025))).toBe('US$ 8.500,25')
  })

  test.each([-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1])('refuses the minor value %s, naming the rule', (minor) => {
    expect(() => moneyFormatter({ symbol: '$', decimals: 2 }).fromMinor(minor)).toThrow(
      new RangeError('Minor units must be a safe integer of 0 or more'),
    )
  })

  test.each([-1, 3, 1.5])('refuses %s decimals, naming the rule', (decimals) => {
    expect(() => moneyFormatter({ symbol: '$', decimals }).fromMinor(5)).toThrow(
      new RangeError('Decimals must be a whole number from 0 to 2'),
    )
  })
})
