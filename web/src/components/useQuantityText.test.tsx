import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { QuantityFloor } from '../domain/stepQuantity'
import type { Unit } from '../domain/units'
import { useQuantityText } from './useQuantityText'

interface Props {
  unit: Unit | null
  text: string
  checked: boolean
  floor: QuantityFloor
  fixed: boolean
  keepText?: boolean
  onTextChange: (text: string, checked: boolean) => void
}

function setup(over: Partial<Props> = {}) {
  const onTextChange = vi.fn()
  const initial: Props = {
    unit: 'unit',
    text: '',
    checked: false,
    floor: 'positive',
    fixed: false,
    onTextChange,
    ...over,
  }
  const hook = renderHook((props: Props) => useQuantityText(props), { initialProps: initial })
  return { ...hook, onTextChange, initial }
}

describe('parse and refusal', () => {
  test('parses the text in the unit and refuses only once checked', () => {
    const typed = setup({ text: '1,5' })
    expect(typed.result.current.parse).toEqual({ kind: 'too_many_decimals', decimals: 0 })
    expect(typed.result.current.refusal).toBeNull()
    expect(typed.result.current.ariaInvalid).toBeUndefined()
    expect(typed.result.current.ariaDescribedBy).toBeUndefined()

    typed.rerender({ ...typed.initial, text: '1,5', checked: true })
    expect(typed.result.current.refusal).toBe('Units take whole numbers only.')
    expect(typed.result.current.ariaInvalid).toBe(true)
  })

  test('aria-describedby is the refusal id only with a refusal', () => {
    const { result, rerender, initial } = setup({ text: '1,5', checked: true })
    expect(result.current.ariaDescribedBy).toBe(result.current.refusalId)
    rerender({ ...initial, text: '2', checked: true })
    expect(result.current.refusal).toBeNull()
    expect(result.current.ariaDescribedBy).toBeUndefined()
  })

  test('a fixed field shows no refusal', () => {
    const { result } = setup({ text: '1,5', checked: true, fixed: true })
    expect(result.current.refusal).toBeNull()
    expect(result.current.ariaInvalid).toBeUndefined()
  })

  test('keepText still shows the refusal of a checked text', () => {
    const { result } = setup({ text: '1,5', checked: true, keepText: true })
    expect(result.current.refusal).toBe('Units take whole numbers only.')
    expect(result.current.ariaInvalid).toBe(true)
  })

  test('the input mode follows the unit', () => {
    expect(setup({ unit: 'unit' }).result.current.inputMode).toBe('numeric')
    expect(setup({ unit: 'gram' }).result.current.inputMode).toBe('decimal')
  })

  test('read() is the latest snapshot', () => {
    const { result, rerender, initial } = setup({ text: '1' })
    rerender({ ...initial, text: '7', checked: true })
    expect(result.current.read()).toMatchObject({ text: '7', checked: true, unit: 'unit', fixed: false })
  })
})

describe('a null unit', () => {
  test('assumes nothing: no parse, refusal or input mode, and the blur writes nothing', () => {
    const { result, onTextChange } = setup({ unit: null, text: '1,5', checked: true })
    expect(result.current.parse).toBeNull()
    expect(result.current.refusal).toBeNull()
    expect(result.current.inputMode).toBeUndefined()
    expect(result.current.ariaInvalid).toBeUndefined()
    expect(result.current.ariaDescribedBy).toBeUndefined()
    act(() => {
      result.current.onBlur()
    })
    expect(onTextChange).not.toHaveBeenCalled()
  })
})

describe('the blur', () => {
  test("turns '12,50' into '12,5' and checks the field", () => {
    const { result, onTextChange } = setup({ unit: 'gram', text: '12,50' })
    act(() => {
      result.current.onBlur()
    })
    expect(onTextChange).toHaveBeenCalledTimes(1)
    expect(onTextChange).toHaveBeenCalledWith('12,5', true)
  })

  test('keeps a refused text as typed and checks it', () => {
    const { result, onTextChange } = setup({ unit: 'unit', text: '1,5' })
    act(() => {
      result.current.onBlur()
    })
    expect(onTextChange).toHaveBeenCalledWith('1,5', true)
  })

  test('writes nothing when the text is unchanged and already checked', () => {
    const { result, onTextChange } = setup({ unit: 'gram', text: '12,5', checked: true })
    act(() => {
      result.current.onBlur()
    })
    expect(onTextChange).not.toHaveBeenCalled()
  })

  test('writes nothing when fixed or keepText', () => {
    for (const over of [{ fixed: true }, { keepText: true }]) {
      const { result, onTextChange } = setup({ unit: 'gram', text: '12,50', ...over })
      act(() => {
        result.current.onBlur()
      })
      expect(onTextChange).not.toHaveBeenCalled()
    }
  })

  test('reads the latest text, not the one of the render the blur came from', () => {
    const { result, rerender, initial, onTextChange } = setup({ unit: 'gram', text: '1' })
    const onBlur = result.current.onBlur
    rerender({ ...initial, text: '3,50' })
    act(() => {
      onBlur()
    })
    expect(onTextChange).toHaveBeenCalledWith('3,5', true)
  })
})

describe('unmounting while a blur is held', () => {
  beforeEach(() => {
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', () => undefined)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('flushes once, with the reformatted latest text', () => {
    const { result, rerender, unmount, initial, onTextChange } = setup({ unit: 'gram', text: '1' })
    act(() => {
      document.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    })
    act(() => {
      result.current.onBlur()
    })
    rerender({ ...initial, text: '12,50' })
    expect(onTextChange).not.toHaveBeenCalled()
    unmount()
    expect(onTextChange).toHaveBeenCalledTimes(1)
    expect(onTextChange).toHaveBeenCalledWith('12,5', true)
  })
})
