/**
 * The Stock entry's quantity state (GH-1647 part A), through `renderHook`: the text, whether it was
 * checked, and the server refusal kept with the Unit and floor it was raised under.
 */

import { act, renderHook } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { GENERIC_REFUSAL_MESSAGE } from '../copy/settings'
import type { QuantityFloor } from '../domain/stepQuantity'
import type { QuantityUnit } from './stockEntryChoice'
import { useStockEntryQuantity } from './useStockEntryQuantity'

interface Props {
  quantityUnit: QuantityUnit
  floor: QuantityFloor
  initialQuantity?: number
}

const KILOGRAM: QuantityUnit = { kind: 'ready', unit: 'kilogram' }
const LITER: QuantityUnit = { kind: 'ready', unit: 'liter' }
const CODE = 'quantity.too_many_decimals'
const KILOGRAM_WORDS = 'Kilos allow up to 2 decimals.'
const NON_READY: QuantityUnit[] = [{ kind: 'loading' }, { kind: 'none' }, { kind: 'notFound' }, { kind: 'failed' }]

function setup(initial: Props = { quantityUnit: KILOGRAM, floor: 'positive', initialQuantity: 1.25 }) {
  return renderHook((props: Props) => useStockEntryQuantity(props), { initialProps: initial })
}

describe('the generic refusal', () => {
  test.each(NON_READY)('for $kind it shows nothing until markChecked, then the generic refusal', (quantityUnit) => {
    const { result } = setup({ quantityUnit, floor: 'positive', initialQuantity: 1.25 })
    expect(result.current.refusal).toBeNull()
    act(() => {
      result.current.markChecked()
    })
    expect(result.current.refusal).toBe(GENERIC_REFUSAL_MESSAGE)
  })

  test('a ready Unit with valid text shows nothing, checked or not', () => {
    const { result } = setup()
    act(() => {
      result.current.markChecked()
    })
    expect(result.current.refusal).toBeNull()
  })

  test('a rerender to ready with valid text clears the generic refusal', () => {
    const { result, rerender } = setup({ quantityUnit: { kind: 'loading' }, floor: 'positive', initialQuantity: 1.25 })
    act(() => {
      result.current.markChecked()
    })
    expect(result.current.refusal).toBe(GENERIC_REFUSAL_MESSAGE)
    rerender({ quantityUnit: KILOGRAM, floor: 'positive', initialQuantity: 1.25 })
    expect(result.current.refusal).toBeNull()
  })
})

describe('what the hook derives through the core', () => {
  test('it is seeded, clean, and reads the wire value and the cost from the text', () => {
    const { result } = setup()
    expect(result.current.text).toBe('1,25')
    expect(result.current.checked).toBe(false)
    expect(result.current.dirty).toBe(false)
    expect(result.current.wire).toBe('1.25')
    expect(result.current.costHundredths).toBe(125)
    expect(result.current.refusalBeforeSave).toBeNull()
  })

  test('a text change is dirty and a refused one has no wire value', () => {
    const { result } = setup()
    act(() => {
      result.current.setText('1,255', false)
    })
    expect(result.current.dirty).toBe(true)
    expect(result.current.wire).toBeNull()
    expect(result.current.refusalBeforeSave).toBe(KILOGRAM_WORDS)
    act(() => {
      result.current.setText('1,25', true)
    })
    expect(result.current.dirty).toBe(false)
    expect(result.current.checked).toBe(true)
  })

  test('with no ready Unit there is no wire value, no cost and the generic check before saving', () => {
    const { result } = setup({ quantityUnit: { kind: 'loading' }, floor: 'positive', initialQuantity: 1.25 })
    expect(result.current.wire).toBeNull()
    expect(result.current.costHundredths).toBeNull()
    expect(result.current.refusalBeforeSave).toBe(GENERIC_REFUSAL_MESSAGE)
  })

  test('no initial quantity seeds an empty text', () => {
    const { result } = setup({ quantityUnit: KILOGRAM, floor: 'positive' })
    expect(result.current.text).toBe('')
    expect(result.current.dirty).toBe(false)
  })
})

describe('the server refusal', () => {
  test('it shows the field’s own words, never an API detail', () => {
    const { result } = setup()
    act(() => {
      result.current.setServerRefusal(CODE)
    })
    expect(result.current.refusal).toBe(KILOGRAM_WORDS)
  })

  test('a code that is not a quantity code shows nothing', () => {
    const { result } = setup()
    act(() => {
      result.current.setServerRefusal('stock.other')
    })
    expect(result.current.refusal).toBeNull()
  })

  test('a setText with the same text keeps it, a different text drops it for good', () => {
    const { result } = setup()
    act(() => {
      result.current.setServerRefusal(CODE)
    })
    act(() => {
      result.current.setText('1,25', true)
    })
    expect(result.current.refusal).toBe(KILOGRAM_WORDS)
    act(() => {
      result.current.setText('other', false)
    })
    expect(result.current.refusal).toBeNull()
    act(() => {
      result.current.setText('1,25', false)
    })
    expect(result.current.refusal).toBeNull()
  })

  test('clearServerRefusal drops it', () => {
    const { result } = setup()
    act(() => {
      result.current.setServerRefusal(CODE)
    })
    act(() => {
      result.current.clearServerRefusal()
    })
    expect(result.current.refusal).toBeNull()
  })

  test('a new object for the same Unit keeps it', () => {
    const { result, rerender } = setup()
    act(() => {
      result.current.setServerRefusal(CODE)
    })
    rerender({ quantityUnit: { kind: 'ready', unit: 'kilogram' }, floor: 'positive', initialQuantity: 1.25 })
    expect(result.current.refusal).toBe(KILOGRAM_WORDS)
  })

  test('a change of Unit drops it for good, so coming back to the first Unit shows nothing', () => {
    const { result, rerender } = setup()
    act(() => {
      result.current.setServerRefusal(CODE)
    })
    rerender({ quantityUnit: LITER, floor: 'positive', initialQuantity: 1.25 })
    expect(result.current.refusal).toBeNull()
    rerender({ quantityUnit: KILOGRAM, floor: 'positive', initialQuantity: 1.25 })
    expect(result.current.refusal).toBeNull()
  })

  test('a change of floor drops it for good', () => {
    const { result, rerender } = setup()
    act(() => {
      result.current.setServerRefusal(CODE)
    })
    rerender({ quantityUnit: KILOGRAM, floor: 'none', initialQuantity: 1.25 })
    expect(result.current.refusal).toBeNull()
    rerender({ quantityUnit: KILOGRAM, floor: 'positive', initialQuantity: 1.25 })
    expect(result.current.refusal).toBeNull()
  })

  test('going through loading and back to the same Unit drops it for good', () => {
    const { result, rerender } = setup()
    act(() => {
      result.current.setServerRefusal(CODE)
    })
    rerender({ quantityUnit: { kind: 'loading' }, floor: 'positive', initialQuantity: 1.25 })
    rerender({ quantityUnit: KILOGRAM, floor: 'positive', initialQuantity: 1.25 })
    expect(result.current.refusal).toBeNull()
  })

  test('a setServerRefusal captured before a setText shows nothing; one from the current render shows it', () => {
    const { result } = setup()
    const stale = result.current.setServerRefusal
    act(() => {
      result.current.setText('1,5', false)
    })
    act(() => {
      stale(CODE)
    })
    expect(result.current.refusal).toBeNull()
    act(() => {
      result.current.setServerRefusal(CODE)
    })
    expect(result.current.refusal).toBe(KILOGRAM_WORDS)
  })

  test('a setServerRefusal captured before a floor change shows nothing', () => {
    const { result, rerender } = setup()
    const stale = result.current.setServerRefusal
    rerender({ quantityUnit: KILOGRAM, floor: 'none', initialQuantity: 1.25 })
    act(() => {
      stale(CODE)
    })
    expect(result.current.refusal).toBeNull()
    act(() => {
      result.current.setServerRefusal(CODE)
    })
    expect(result.current.refusal).toBe(KILOGRAM_WORDS)
  })
})
