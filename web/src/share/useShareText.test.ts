/**
 * `useShareText` at its hook seam, driven with plain text and no bill. The real `canShare` and
 * `copyText` run; only `navigator.share`, the secure-context flag and `document.execCommand` are
 * stubbed where the browser owns them. Asserted through what the browser APIs were called with,
 * `onCopied` and the returned values.
 */

import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useShareText } from './useShareText'

const TEXT = 'Venta #12\nTotal $1.500'

function stubSecureContext(value: boolean): void {
  Object.defineProperty(window, 'isSecureContext', { value, configurable: true })
}

function stubShare(share: unknown): void {
  Object.defineProperty(navigator, 'share', { value: share, configurable: true })
}

function stubExecCommand(result: boolean): ReturnType<typeof vi.fn> {
  const execCommand = vi.fn().mockReturnValue(result)
  Object.defineProperty(document, 'execCommand', { value: execCommand, configurable: true })
  return execCommand
}

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined
  let reject: (reason: unknown) => void = () => undefined
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

function setup(onCopied: () => void = () => undefined) {
  return renderHook(() => useShareText({ onCopied }))
}

function pageVisibleAgain(): void {
  document.dispatchEvent(new Event('visibilitychange'))
}

beforeEach(() => {
  stubSecureContext(true)
})

afterEach(() => {
  Reflect.deleteProperty(window, 'isSecureContext')
  Reflect.deleteProperty(navigator, 'share')
  Reflect.deleteProperty(navigator, 'clipboard')
  Reflect.deleteProperty(document, 'execCommand')
  vi.restoreAllMocks()
})

test('with navigator.share defined, share(text) hands the text to the share sheet and copies nothing', async () => {
  const share = vi.fn().mockResolvedValue(undefined)
  stubShare(share)
  const execCommand = stubExecCommand(true)
  const onCopied = vi.fn()
  const { result } = setup(onCopied)
  expect(result.current.sharing).toBe(true)

  await act(async () => {
    result.current.share(TEXT)
  })

  expect(share).toHaveBeenCalledWith({ text: TEXT })
  expect(execCommand).not.toHaveBeenCalled()
  expect(onCopied).not.toHaveBeenCalled()
  expect(result.current.failure).toBeNull()
})

test('with navigator.share undefined, share(text) copies through execCommand and calls onCopied', async () => {
  const execCommand = stubExecCommand(true)
  const onCopied = vi.fn()
  const { result } = setup(onCopied)
  expect(result.current.sharing).toBe(false)

  await act(async () => {
    result.current.share(TEXT)
  })

  expect(execCommand).toHaveBeenCalledWith('copy')
  expect(onCopied).toHaveBeenCalledTimes(1)
  expect(result.current.failure).toBeNull()
})

test('a rejecting share is a failure, sharing turns false and later taps copy', async () => {
  const share = vi.fn().mockRejectedValue(new Error('boom'))
  stubShare(share)
  const execCommand = stubExecCommand(true)
  const onCopied = vi.fn()
  const { result } = setup(onCopied)

  await act(async () => {
    result.current.share(TEXT)
  })
  expect(result.current.failure).toEqual({ kind: 'share' })
  expect(result.current.sharing).toBe(false)

  await act(async () => {
    result.current.share(TEXT)
  })
  expect(share).toHaveBeenCalledTimes(1)
  expect(execCommand).toHaveBeenCalledTimes(1)
  expect(onCopied).toHaveBeenCalledTimes(1)
  expect(result.current.failure).toBeNull()
})

test('a dismissed share sheet shows nothing and sharing stays true', async () => {
  stubShare(vi.fn().mockRejectedValue(new DOMException('closed', 'AbortError')))
  const { result } = setup()

  await act(async () => {
    result.current.share(TEXT)
  })

  expect(result.current.failure).toBeNull()
  expect(result.current.sharing).toBe(true)
})

test('a failed copy carries the text it tried to copy, and a later copy that works clears it', async () => {
  const execCommand = stubExecCommand(false)
  const onCopied = vi.fn()
  const { result } = setup(onCopied)

  await act(async () => {
    result.current.copy(TEXT)
  })
  expect(result.current.failure).toEqual({ kind: 'copy', text: TEXT })
  expect(onCopied).not.toHaveBeenCalled()

  execCommand.mockReturnValue(true)
  await act(async () => {
    result.current.copy(TEXT)
  })
  expect(result.current.failure).toBeNull()
  expect(onCopied).toHaveBeenCalledTimes(1)
})

test('copy(text) copies even when the device can share', async () => {
  const share = vi.fn()
  stubShare(share)
  const execCommand = stubExecCommand(true)
  const onCopied = vi.fn()
  const { result } = setup(onCopied)
  expect(result.current.sharing).toBe(true)

  await act(async () => {
    result.current.copy(TEXT)
  })

  expect(share).not.toHaveBeenCalled()
  expect(execCommand).toHaveBeenCalledWith('copy')
  expect(onCopied).toHaveBeenCalledTimes(1)
})

test('a share while a share is pending is ignored until the page is visible again', () => {
  const share = vi.fn().mockReturnValue(new Promise(() => undefined))
  stubShare(share)
  const { result } = setup()

  act(() => result.current.share(TEXT))
  act(() => result.current.share(TEXT))
  expect(share).toHaveBeenCalledTimes(1)

  act(pageVisibleAgain)
  act(() => result.current.share(TEXT))
  expect(share).toHaveBeenCalledTimes(2)
})

test('a share while a copy is pending is ignored, and a second copy is ignored too', () => {
  const share = vi.fn()
  stubShare(share)
  const execCommand = stubExecCommand(true)
  // The copy settles on a later tick, so it is still pending when the next taps arrive.
  const { result } = setup()

  act(() => {
    result.current.copy(TEXT)
    result.current.share(TEXT)
    result.current.copy(TEXT)
  })

  expect(share).not.toHaveBeenCalled()
  expect(execCommand).toHaveBeenCalledTimes(1)
})

test('a copy that never settles is released when the page is visible again, and then a tap is accepted', () => {
  const writeText = vi.fn().mockReturnValue(new Promise(() => undefined))
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  const { result } = setup()

  act(() => result.current.copy(TEXT))
  act(() => result.current.copy(TEXT))
  expect(writeText).toHaveBeenCalledTimes(1)

  act(pageVisibleAgain)
  act(() => result.current.copy(TEXT))
  expect(writeText).toHaveBeenCalledTimes(2)

})

test('a copy supersedes a pending share, and that share answering later changes nothing', async () => {
  const answer = deferred<void>()
  stubShare(vi.fn().mockReturnValue(answer.promise))
  const execCommand = stubExecCommand(true)
  const onCopied = vi.fn()
  const { result } = setup(onCopied)

  act(() => result.current.share(TEXT))
  await act(async () => {
    result.current.copy(TEXT)
  })
  expect(execCommand).toHaveBeenCalledTimes(1)
  expect(onCopied).toHaveBeenCalledTimes(1)

  await act(async () => {
    answer.reject(new Error('late'))
    await answer.promise.catch(() => undefined)
  })
  expect(result.current.failure).toBeNull()
  expect(result.current.sharing).toBe(true)
})

test('a stale failure after a newer tap changes nothing', async () => {
  const first = deferred<void>()
  const second = deferred<void>()
  const share = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
  stubShare(share)
  const { result } = setup()

  act(() => result.current.share(TEXT))
  act(pageVisibleAgain)
  act(() => result.current.share(TEXT))
  expect(share).toHaveBeenCalledTimes(2)

  await act(async () => {
    first.reject(new Error('stale'))
    await first.promise.catch(() => undefined)
  })

  expect(result.current.sharing).toBe(true)
  expect(result.current.failure).toBeNull()
})

test('a late failure after unmount changes nothing', async () => {
  const answer = deferred<void>()
  stubShare(vi.fn().mockReturnValue(answer.promise))
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const { result, unmount } = setup()

  act(() => result.current.share(TEXT))
  unmount()
  await act(async () => {
    answer.reject(new Error('late'))
    await answer.promise.catch(() => undefined)
  })

  expect(consoleError).not.toHaveBeenCalled()
})
