import { act, renderHook } from '@testing-library/react'
import { expect, test } from 'vitest'
import { lineEditOf } from './saleLines'
import { useSaleDraft } from './useSaleDraft'

const FORMAT = { symbol: '$', decimals: 0 }

test('the draft opens with shipping 0 and an empty note', () => {
  const { result } = renderHook(() => useSaleDraft({ today: '2026-11-19' }))
  expect(result.current.state.shipping).toBe('0')
  expect(result.current.state.note).toBe('')
})

test('the shipping option opens the draft at that text and the note stays empty', () => {
  const { result } = renderHook(() => useSaleDraft({ today: '2026-11-19', shipping: '5' }))
  expect(result.current.state.shipping).toBe('5')
  expect(result.current.state.note).toBe('')
})

test('rerendering with another today keeps openedOn and date, and the dispatchers drive the reducer', () => {
  const { result, rerender } = renderHook((props: { today: string }) => useSaleDraft(props), {
    initialProps: { today: '2026-11-19' },
  })
  act(() => {
    result.current.addProduct(3)
    result.current.setDate('2026-11-01')
  })
  rerender({ today: '2026-11-20' })
  expect(result.current.state.openedOn).toBe('2026-11-19')
  expect(result.current.state.date).toBe('2026-11-01')
  expect(result.current.state.lines).toEqual([
    { productId: 3, quantityText: '1', quantityChecked: false, gift: false, specialPrice: null },
  ])
})

test('setDate reads the Business today at call time: tomorrow is refused, then accepted once today moves, and openedOn stays', () => {
  const { result, rerender } = renderHook((props: { today: string }) => useSaleDraft(props), {
    initialProps: { today: '2026-11-19' },
  })
  act(() => result.current.setDate('2026-11-20'))
  expect(result.current.state.date).toBe('2026-11-19')
  rerender({ today: '2026-11-20' })
  act(() => result.current.setDate('2026-11-20'))
  expect(result.current.state.date).toBe('2026-11-20')
  expect(result.current.state.openedOn).toBe('2026-11-19')
})

test('setDate refuses an impossible or malformed date and keeps the last valid one', () => {
  const { result } = renderHook(() => useSaleDraft({ today: '2026-11-19' }))
  act(() => result.current.setDate('2026-02-30'))
  act(() => result.current.setDate(''))
  expect(result.current.state.date).toBe('2026-11-19')
})

test('editLine takes the edit lineEditOf returned and removeLine takes the line out', () => {
  const { result } = renderHook(() => useSaleDraft({ today: '2026-11-19' }))
  act(() => {
    result.current.addProduct(3)
    result.current.addProduct(4)
  })
  const gift = lineEditOf({ quantityText: '2', gift: true, specialText: '' }, 'kilogram', FORMAT)
  const special = lineEditOf({ quantityText: '1,50', gift: false, specialText: '500' }, 'kilogram', FORMAT)
  if (!gift.ok || !special.ok) throw new Error('expected both edits')
  act(() => {
    result.current.editLine(3, gift.edit)
    result.current.editLine(4, special.edit)
  })
  expect(result.current.state.lines).toEqual([
    { productId: 3, quantityText: '2', quantityChecked: true, gift: true, specialPrice: null },
    { productId: 4, quantityText: '1,50', quantityChecked: true, gift: false, specialPrice: 500 },
  ])
  act(() => result.current.removeLine(3))
  expect(result.current.state.lines.map((line) => line.productId)).toEqual([4])
  act(() => result.current.removeLine(9))
  expect(result.current.state.lines.map((line) => line.productId)).toEqual([4])
})

test('writeQuantity stores the text exactly and attemptSave checks every line', () => {
  const { result } = renderHook(() => useSaleDraft({ today: '2026-11-19' }))
  act(() => {
    result.current.addProduct(3)
    result.current.addProduct(4)
  })
  act(() => result.current.attemptSave())
  expect(result.current.state.lines.map((line) => line.quantityChecked)).toEqual([true, true])
  act(() => result.current.writeQuantity(3, ' 1,50 ', false))
  expect(result.current.state.lines.map((line) => [line.quantityText, line.quantityChecked])).toEqual([
    [' 1,50 ', false],
    ['1', true],
  ])
})

test('writeQuantity passes checked through: true is stored, false clears it', () => {
  const { result } = renderHook(() => useSaleDraft({ today: '2026-11-19' }))
  act(() => result.current.addProduct(3))
  act(() => result.current.writeQuantity(3, '2', true))
  expect(result.current.state.lines[0]).toMatchObject({ quantityText: '2', quantityChecked: true })
  act(() => result.current.writeQuantity(3, '2,', false))
  expect(result.current.state.lines[0]).toMatchObject({ quantityText: '2,', quantityChecked: false })
})

test('the hook offers no step or typed-quantity action: the row steps through writeQuantity', () => {
  const { result } = renderHook(() => useSaleDraft({ today: '2026-11-19' }))
  expect(result.current).not.toHaveProperty('stepUp')
  expect(result.current).not.toHaveProperty('stepDown')
  expect(result.current).not.toHaveProperty('typeQuantity')
  expect(result.current).toHaveProperty('writeQuantity')
})

test('today is exposed, and follows the argument on re-render', () => {
  const { result, rerender } = renderHook((props: { today: string }) => useSaleDraft(props), {
    initialProps: { today: '2026-11-19' },
  })
  expect(result.current.today).toBe('2026-11-19')
  rerender({ today: '2026-11-20' })
  expect(result.current.today).toBe('2026-11-20')
})
