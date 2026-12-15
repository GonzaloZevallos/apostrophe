/**
 * stepQuantity: the one-unit step of a quantity field over what `parseQuantityInput` read, under a
 * floor. Every quantity here is made through the parser; none is written as a bare number.
 */

import { expect, test } from 'vitest'
import { parseQuantityInput, quantityToWire } from '../format/quantity'
import { stepQuantity, type QuantityFloor } from './stepQuantity'
import { gramsToHundredths, ONE_UNIT } from './stockUnit'

const NO_STEP = { up: null, down: null, canStepUp: false, canStepDown: false }

/** The step of typed `text` in kilograms (two decimals) under `floor`. */
function stepOf(text: string, floor: QuantityFloor) {
  return stepQuantity(parseQuantityInput(text, 'kilogram'), floor)
}

test('one step is one whole unit, 100 hundredths, for any Unit', () => {
  expect(ONE_UNIT).toBe(100)
  expect(stepQuantity(parseQuantityInput('3', 'unit'), 'zero')).toMatchObject({ up: 400, down: 200 })
  expect(stepQuantity(parseQuantityInput('3', 'centimeter'), 'zero')).toMatchObject({ up: 400, down: 200 })
})

test('+ from 1,25 gives 2,25 and − gives 0,25: the decimals are kept', () => {
  expect(stepOf('1,25', 'zero')).toEqual({ up: 225, down: 25, canStepUp: true, canStepDown: true })
})

test('an empty field steps as 0: + gives 1', () => {
  expect(stepOf('', 'zero')).toEqual({ up: 100, down: null, canStepUp: true, canStepDown: false })
  expect(stepOf('', 'none')).toEqual({ up: 100, down: -100, canStepUp: true, canStepDown: true })
})

test('a typed zero steps from 0 too', () => {
  expect(stepOf('0', 'zero')).toMatchObject({ up: 100, canStepUp: true, canStepDown: false })
  expect(stepOf('-0,00', 'none')).toMatchObject({ up: 100, down: -100 })
})

test('1 − 1 is 0, and the step lands on it', () => {
  expect(stepOf('1', 'zero')).toMatchObject({ down: 0, canStepDown: true })
})

test('under floor zero, 0,5 has − disabled: it is never clamped to 0', () => {
  expect(stepOf('0,5', 'zero')).toEqual({ up: 150, down: null, canStepUp: true, canStepDown: false })
})

test('under floor none, 0,5 − 1 is −0,5 and a step crosses 0', () => {
  expect(stepOf('0,5', 'none')).toMatchObject({ down: -50, canStepDown: true })
  expect(stepOf('-0,5', 'none')).toMatchObject({ up: 50, canStepUp: true })
  expect(stepOf('-1', 'none')).toMatchObject({ up: 0 })
})

test('a negative under floor zero gives no step at all', () => {
  expect(stepOf('-2', 'zero')).toEqual(NO_STEP)
})

test.each(['abc', '1.2.3'])('invalid text %j gives no step, under either floor', (text) => {
  expect(stepOf(text, 'zero')).toEqual(NO_STEP)
  expect(stepOf(text, 'none')).toEqual(NO_STEP)
})

test('too many decimals gives no step: the typed text is never rounded to step', () => {
  expect(stepQuantity(parseQuantityInput('2,5', 'unit'), 'zero')).toEqual(NO_STEP)
  expect(stepQuantity(parseQuantityInput('1,255', 'gram'), 'none')).toEqual(NO_STEP)
})

test('from 9999999999999, + is disabled: one more unit would be 14 whole digits', () => {
  expect(stepOf('9999999999999', 'zero')).toMatchObject({ up: null, canStepUp: false, canStepDown: true })
})

test('from 999999999999, + is allowed and gives 1000000000000', () => {
  const step = stepOf('999999999999', 'zero')
  expect(step.canStepUp).toBe(true)
  expect(quantityToWire(step.up ?? gramsToHundredths('0'))).toBe('1000000000000')
})

test('a too_large parse gives no step, under every floor', () => {
  for (const floor of ['zero', 'none', 'positive'] as const) {
    expect(stepQuantity({ kind: 'too_large' }, floor)).toEqual(NO_STEP)
  }
})

test.each(['999999999999', '999999999999,99', '9999999999998,5', '9999999999999', '9999999999999,5'])(
  '+ from %j is disabled exactly when the value it would give is refused by the parser',
  (text) => {
    const parsed = parseQuantityInput(text, 'kilogram')
    expect(parsed.kind).toBe('value')
    if (parsed.kind !== 'value') return
    const step = stepQuantity(parsed, 'zero')
    if (step.up !== null) {
      expect(parseQuantityInput(quantityToWire(step.up), 'kilogram').kind).toBe('value')
    } else {
      expect(parseQuantityInput(String((parsed.value + ONE_UNIT) / 100), 'kilogram')).toEqual({ kind: 'too_large' })
    }
  },
)

test('a step never leaves the safe range: + from the largest accepted quantity is disabled, − stays safe', () => {
  const step = stepQuantity({ kind: 'value', value: gramsToHundredths('90071992547409,91') }, 'zero')
  expect(step).toMatchObject({ up: null, canStepUp: false, canStepDown: true })
  expect(step.down).toBe(Number.MAX_SAFE_INTEGER - ONE_UNIT)
})

test('the smallest safe quantity under floor none cannot step down', () => {
  const step = stepQuantity({ kind: 'value', value: gramsToHundredths('-90071992547409,91') }, 'none')
  expect(step).toMatchObject({ down: null, canStepDown: false, canStepUp: true })
})

test('every step across a sweep of five units is a safe integer and floor zero never goes below 0', () => {
  for (let hundredths = -500; hundredths <= 500; hundredths += 1) {
    const digits = String(Math.abs(hundredths)).padStart(3, '0')
    const text = `${hundredths < 0 ? '-' : ''}${digits.slice(0, -2)},${digits.slice(-2)}`
    for (const floor of ['zero', 'none'] as const) {
      const step = stepQuantity(parseQuantityInput(text, 'gram'), floor)
      for (const next of [step.up, step.down]) {
        if (next === null) continue
        expect(Number.isSafeInteger(next)).toBe(true)
        if (floor === 'zero') expect(next).toBeGreaterThanOrEqual(0)
      }
      expect(step.canStepUp).toBe(step.up !== null)
      expect(step.canStepDown).toBe(step.down !== null)
    }
  }
})

test("under floor positive, − is disabled at 1 in unit and at 0,5 in kilogram", () => {
  expect(stepQuantity(parseQuantityInput('1', 'unit'), 'positive')).toEqual({
    up: 200,
    down: null,
    canStepUp: true,
    canStepDown: false,
  })
  expect(stepOf('0,5', 'positive')).toEqual({ up: 150, down: null, canStepUp: true, canStepDown: false })
})

test('under floor positive, 1,25 steps to 2,25 and 0,25', () => {
  expect(stepOf('1,25', 'positive')).toEqual({ up: 225, down: 25, canStepUp: true, canStepDown: true })
})

test('under floor positive, an empty field and a typed zero step up to 1 and cannot step down', () => {
  for (const text of ['', '0', '-0,00']) {
    expect(stepOf(text, 'positive')).toEqual({ up: 100, down: null, canStepUp: true, canStepDown: false })
  }
})

test('under floor positive, a negative, invalid or too-many-decimals text gives no step', () => {
  expect(stepOf('-2', 'positive')).toEqual(NO_STEP)
  expect(stepOf('abc', 'positive')).toEqual(NO_STEP)
  expect(stepOf('1.2.3', 'positive')).toEqual(NO_STEP)
  expect(stepQuantity(parseQuantityInput('2,5', 'unit'), 'positive')).toEqual(NO_STEP)
})

test('under floor positive, no step result is ever 0 or less and each differs by exactly one unit', () => {
  for (let hundredths = -300; hundredths <= 300; hundredths += 1) {
    const digits = String(Math.abs(hundredths)).padStart(3, '0')
    const text = `${hundredths < 0 ? '-' : ''}${digits.slice(0, -2)},${digits.slice(-2)}`
    const step = stepOf(text, 'positive')
    for (const [next, sign] of [
      [step.up, 1],
      [step.down, -1],
    ] as const) {
      if (next === null) continue
      expect(next, text).toBeGreaterThan(0)
      expect(next - hundredths, text).toBe(sign * ONE_UNIT)
    }
  }
})
