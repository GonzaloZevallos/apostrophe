import { act, render, renderHook, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useDeferredBlur } from './useDeferredBlur'

let frames: Map<number, FrameRequestCallback>
let nextFrame: number

function flushFrames() {
  const pending = [...frames.values()]
  frames.clear()
  for (const run of pending) run(0)
}

function fire(type: 'pointerdown' | 'pointerup' | 'pointercancel' | 'click') {
  document.dispatchEvent(new Event(type, { bubbles: true }))
}

beforeEach(() => {
  frames = new Map()
  nextFrame = 1
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => {
    const id = nextFrame++
    frames.set(id, run)
    return id
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frames.delete(id)
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

test('a blur with no pointer down applies at once', () => {
  const callback = vi.fn()
  const { result } = renderHook(() => useDeferredBlur(callback))
  result.current()
  expect(callback).toHaveBeenCalledTimes(1)
})

test('a blur while a pointer is down waits for pointerup, then one frame', () => {
  const callback = vi.fn()
  const { result } = renderHook(() => useDeferredBlur(callback))
  fire('pointerdown')
  result.current()
  expect(callback).not.toHaveBeenCalled()
  fire('pointerup')
  expect(callback).not.toHaveBeenCalled()
  flushFrames()
  expect(callback).toHaveBeenCalledTimes(1)
})

test('a later click after the release does not call it again', () => {
  const callback = vi.fn()
  const { result } = renderHook(() => useDeferredBlur(callback))
  fire('pointerdown')
  result.current()
  fire('pointerup')
  fire('click')
  flushFrames()
  expect(callback).toHaveBeenCalledTimes(1)
})

test('a held blur is released by a click when no pointerup comes', () => {
  const callback = vi.fn()
  const { result } = renderHook(() => useDeferredBlur(callback))
  fire('pointerdown')
  result.current()
  fire('click')
  expect(callback).not.toHaveBeenCalled()
  flushFrames()
  expect(callback).toHaveBeenCalledTimes(1)
})

test('a held blur is released by pointercancel', () => {
  const callback = vi.fn()
  const { result } = renderHook(() => useDeferredBlur(callback))
  fire('pointerdown')
  result.current()
  fire('pointercancel')
  flushFrames()
  expect(callback).toHaveBeenCalledTimes(1)
})

test('after the release the next blur applies at once', () => {
  const callback = vi.fn()
  const { result } = renderHook(() => useDeferredBlur(callback))
  fire('pointerdown')
  result.current()
  fire('pointerup')
  flushFrames()
  result.current()
  expect(callback).toHaveBeenCalledTimes(2)
})

test('two blurs while held call the callback once', () => {
  const callback = vi.fn()
  const { result } = renderHook(() => useDeferredBlur(callback))
  fire('pointerdown')
  result.current()
  result.current()
  fire('pointerup')
  flushFrames()
  expect(callback).toHaveBeenCalledTimes(1)
})

test('a callback changed while held is the one called', () => {
  const first = vi.fn()
  const second = vi.fn()
  const { result, rerender } = renderHook(({ callback }) => useDeferredBlur(callback), {
    initialProps: { callback: first },
  })
  fire('pointerdown')
  result.current()
  rerender({ callback: second })
  fire('pointerup')
  flushFrames()
  expect(first).not.toHaveBeenCalled()
  expect(second).toHaveBeenCalledTimes(1)
})

test('unmounting while held calls the callback once, now, and never again', () => {
  const callback = vi.fn()
  const { result, unmount } = renderHook(() => useDeferredBlur(callback))
  fire('pointerdown')
  result.current()
  expect(callback).not.toHaveBeenCalled()
  unmount()
  expect(callback).toHaveBeenCalledTimes(1)
  fire('pointerup')
  fire('click')
  fire('pointercancel')
  flushFrames()
  expect(callback).toHaveBeenCalledTimes(1)
})

test('unmounting after the release but before the frame calls it once, and the frame adds nothing', () => {
  const callback = vi.fn()
  const { result, unmount } = renderHook(() => useDeferredBlur(callback))
  fire('pointerdown')
  result.current()
  fire('pointerup')
  expect(callback).not.toHaveBeenCalled()
  unmount()
  expect(callback).toHaveBeenCalledTimes(1)
  flushFrames()
  expect(callback).toHaveBeenCalledTimes(1)
})

test('the flush on unmount runs the latest callback', () => {
  const first = vi.fn()
  const second = vi.fn()
  const { result, rerender, unmount } = renderHook(({ callback }) => useDeferredBlur(callback), {
    initialProps: { callback: first },
  })
  fire('pointerdown')
  result.current()
  rerender({ callback: second })
  unmount()
  expect(first).not.toHaveBeenCalled()
  expect(second).toHaveBeenCalledTimes(1)
})

test('unmounting with nothing held, or after the held blur ran, calls nothing', () => {
  const callback = vi.fn()
  const idle = renderHook(() => useDeferredBlur(callback))
  idle.unmount()
  expect(callback).not.toHaveBeenCalled()
  const released = renderHook(() => useDeferredBlur(callback))
  fire('pointerdown')
  released.result.current()
  fire('pointerup')
  flushFrames()
  expect(callback).toHaveBeenCalledTimes(1)
  released.unmount()
  expect(callback).toHaveBeenCalledTimes(1)
})

test('an owner and its child unmounting together flush once and nothing throws', () => {
  const callback = vi.fn()
  function Child() {
    const onBlur = useDeferredBlur(callback)
    return <input aria-label="child" onBlur={onBlur} />
  }
  function Owner() {
    return (
      <div>
        <Child />
      </div>
    )
  }
  const { unmount } = render(<Owner />)
  fire('pointerdown')
  act(() => {
    screen.getByLabelText('child').focus()
  })
  act(() => {
    screen.getByLabelText('child').blur()
  })
  expect(callback).not.toHaveBeenCalled()
  expect(() => {
    unmount()
  }).not.toThrow()
  expect(callback).toHaveBeenCalledTimes(1)
  flushFrames()
  fire('pointerup')
  expect(callback).toHaveBeenCalledTimes(1)
})
