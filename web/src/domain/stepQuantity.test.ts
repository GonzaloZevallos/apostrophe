/**
 * stepQuantity: the one-unit step of the stock quantity field, per origin. Every quantity here
 * is made through parseQuantityInput; none is written as a bare number.
 */

import { expect, test } from 'vitest'
import { stepQuantity, type StockOrigin } from './stepQuantity'
import { ONE_UNIT, parseQuantityInput, STOCK_UNIT, type Hundredths, type QuantityParse } from './stockUnit'

const ORIGINS: readonly StockOrigin[] = ['purchase', 'harvest', 'opening_stock', 'adjustment']
const NON_ADJUSTMENT = ORIGINS.filter((origin) => origin !== 'adjustment')

/** The parse of typed `text`; a test quantity is always made this way. */
function typed(text: string): QuantityParse {
  return parseQuantityInput(text)
}

/** The quantity of typed `text`, failing the test when it is not one. */
function quantity(text: string): Hundredths {
  const parsed = typed(text)
  if (parsed.kind !== 'value') throw new Error(`not a quantity: ${text}`)
  return parsed.value
}

/** `value` hundredths as typed text, by string arithmetic. */
function textOf(value: number): string {
  const { decimals } = STOCK_UNIT
  const digits = String(Math.abs(value)).padStart(decimals + 1, '0')
  return `${value < 0 ? '-' : ''}${digits.slice(0, -decimals)},${digits.slice(-decimals)}`
}

test('a step is one whole unit: 1,5 steps down to 0,5 and up to 2,5', () => {
  const step = stepQuantity('purchase', typed('1,5'))
  expect(step.down).toBe(quantity('0,5'))
  expect(step.up).toBe(quantity('2,5'))
  expect(step.canStepDown).toBe(true)
  expect(step.canStepUp).toBe(true)
})

test.each(['1', '0,5'])('on a purchase, down is disabled at %s and the value comes back', (text) => {
  const step = stepQuantity('purchase', typed(text))
  expect(step.canStepDown).toBe(false)
  expect(step.down).toBe(quantity(text))
  expect(step.canStepUp).toBe(true)
})

test('on an adjustment, a step that lands on zero skips to the other sign', () => {
  expect(stepQuantity('adjustment', typed('1')).down).toBe(quantity('-1'))
  expect(stepQuantity('adjustment', typed('-1')).up).toBe(quantity('1'))
  expect(stepQuantity('adjustment', typed('0,5')).down).toBe(quantity('-0,5'))
  expect(stepQuantity('adjustment', typed('-0,5')).up).toBe(quantity('0,5'))
  for (const text of ['1', '-1', '0,5', '-0,5']) {
    const step = stepQuantity('adjustment', typed(text))
    expect(step.canStepDown).toBe(true)
    expect(step.canStepUp).toBe(true)
  }
})

test.each(NON_ADJUSTMENT)('on %s, a negative value is invalid: both steps disabled, nothing changes', (origin) => {
  for (const text of ['-1', '-0,5']) {
    const step = stepQuantity(origin, typed(text))
    expect(step.canStepUp).toBe(false)
    expect(step.canStepDown).toBe(false)
  }
})

test('an invalid text comes back unchanged with both steps disabled, on every origin', () => {
  for (const origin of ORIGINS) {
    expect(stepQuantity(origin, typed('abc'))).toEqual({ up: null, down: null, canStepUp: false, canStepDown: false })
  }
})

test.each(ORIGINS)('from empty on %s, up gives one unit', (origin) => {
  const step = stepQuantity(origin, typed(''))
  expect(step.up).toBe(ONE_UNIT)
  expect(step.canStepUp).toBe(true)
})

test('from empty, down gives minus one unit on an adjustment and is disabled elsewhere', () => {
  expect(stepQuantity('adjustment', typed(''))).toMatchObject({ down: -ONE_UNIT, canStepDown: true })
  for (const origin of NON_ADJUSTMENT) {
    expect(stepQuantity(origin, typed(''))).toMatchObject({ down: null, canStepDown: false })
  }
})

test('a sweep of five units either side never returns zero, nor a non-positive value off an adjustment', () => {
  const reach = 5 * ONE_UNIT
  for (let hundredths = -reach; hundredths <= reach; hundredths += 1) {
    const parsed = typed(textOf(hundredths))
    for (const origin of ORIGINS) {
      const step = stepQuantity(origin, parsed)
      for (const next of [step.up, step.down]) {
        if (next === null) continue
        expect(next).not.toBe(0)
        if (origin !== 'adjustment') expect(next).toBeGreaterThan(0)
      }
    }
  }
})

test('the largest safe quantity cannot step up: disabled, value unchanged', () => {
  const largest = typed(textOf(Number.MAX_SAFE_INTEGER))
  const step = stepQuantity('purchase', largest)
  expect(step.canStepUp).toBe(false)
  expect(step.up).toBe(Number.MAX_SAFE_INTEGER)
  expect(step.canStepDown).toBe(true)
})

test('the smallest safe quantity on an adjustment cannot step down: disabled, value unchanged', () => {
  const smallest = typed(textOf(-Number.MAX_SAFE_INTEGER))
  const step = stepQuantity('adjustment', smallest)
  expect(step.canStepDown).toBe(false)
  expect(step.down).toBe(-Number.MAX_SAFE_INTEGER)
  expect(step.canStepUp).toBe(true)
})
