/**
 * `canShare` and `shareText` at their own seam (plan, "Share"): the only functions
 * allowed to name `navigator.share`. A share function in a secure context is the only
 * way sharing is offered; a seller's cancel (`AbortError`) is not a failure; and no
 * outcome carries the text out of the module. The error of a failed share goes only to
 * the Front report, which never sends its message.
 */

import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest'
import { keys } from './api/keys'
import { queryClient } from './queryClient'
import { canShare, shareText } from './share'

// The stack of an error thrown under test names files that are not the app's, so it would be
// ignored as foreign (see `errorReports/report.test.ts`).
const stackTraceLimit = Error.stackTraceLimit
Error.stackTraceLimit = 0
afterAll(() => {
  Error.stackTraceLimit = stackTraceLimit
})

function stubSecureContext(value: boolean): void {
  Object.defineProperty(window, 'isSecureContext', { value, configurable: true })
}

function stubShare(share: unknown): void {
  Object.defineProperty(navigator, 'share', { value: share, configurable: true })
}

const reportFetch = vi.fn<typeof fetch>()

// The sender knows there is a Session by `me` in the app's own cache.
beforeEach(() => {
  queryClient.setQueryData(keys.me(), { email: 'ana@x.com' })
  reportFetch.mockReset().mockResolvedValue(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', reportFetch)
})

afterEach(() => {
  Reflect.deleteProperty(window, 'isSecureContext')
  Reflect.deleteProperty(navigator, 'share')
  queryClient.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('canShare is true in a secure context with a share function', () => {
  stubSecureContext(true)
  stubShare(vi.fn())

  expect(canShare()).toBe(true)
})

test('canShare is false when the browser has no share function', () => {
  stubSecureContext(true)

  expect(canShare()).toBe(false)
})

test('canShare is false over plain http even when a share function exists', () => {
  stubSecureContext(false)
  stubShare(vi.fn())

  expect(canShare()).toBe(false)
})

test('shareText hands the text, only the text, to the share sheet and resolves shared', async () => {
  stubSecureContext(true)
  const share = vi.fn().mockResolvedValue(undefined)
  stubShare(share)

  const outcome = await shareText('**CATÁLOGO**\n• Precio x gramo: $11.000')

  expect(share).toHaveBeenCalledTimes(1)
  expect(share).toHaveBeenCalledWith({ text: '**CATÁLOGO**\n• Precio x gramo: $11.000' })
  expect(outcome).toBe('shared')
})

test('a seller who closes the share sheet resolves cancelled, not failed', async () => {
  stubSecureContext(true)
  stubShare(vi.fn().mockRejectedValue(new DOMException('closed', 'AbortError')))

  expect(await shareText('hola')).toBe('cancelled')
})

test('any other rejection resolves failed', async () => {
  stubSecureContext(true)
  stubShare(vi.fn().mockRejectedValue(new DOMException('no', 'NotAllowedError')))

  expect(await shareText('hola')).toBe('failed')
})

test('a refused second share (InvalidStateError) resolves failed', async () => {
  stubSecureContext(true)
  stubShare(vi.fn().mockRejectedValue(new DOMException('a share is in progress', 'InvalidStateError')))

  expect(await shareText('hola')).toBe('failed')
})

test('a share that never settles leaves shareText pending, with no timer behind it', async () => {
  vi.useFakeTimers()
  try {
    stubSecureContext(true)
    stubShare(() => new Promise(() => {}))
    let settled = false
    void shareText('hola').then(() => {
      settled = true
    })

    await vi.advanceTimersByTimeAsync(10 * 60 * 1000)

    expect(settled).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    vi.useRealTimers()
  }
})

test('a rejection that is not a DOMException resolves failed', async () => {
  stubSecureContext(true)
  stubShare(vi.fn().mockRejectedValue(new Error('boom')))

  expect(await shareText('hola')).toBe('failed')
})

test('a synchronous throw from the share function resolves failed', async () => {
  stubSecureContext(true)
  stubShare(() => {
    throw new TypeError('bad data')
  })

  expect(await shareText('hola')).toBe('failed')
})

test('shareText with no share function available resolves failed without throwing', async () => {
  stubSecureContext(true)

  expect(await shareText('hola')).toBe('failed')
})

test('no outcome writes the text or the error to the console', async () => {
  stubSecureContext(true)
  stubShare(vi.fn().mockRejectedValue(new Error('hola secreto')))
  const spies = (['log', 'warn', 'error', 'info', 'debug'] as const).map((method) =>
    vi.spyOn(globalThis.console, method).mockImplementation(() => {}),
  )

  await shareText('hola secreto')

  for (const spy of spies) expect(spy).not.toHaveBeenCalled()
})

test('closing the share sheet sends no report', async () => {
  stubSecureContext(true)
  stubShare(vi.fn().mockRejectedValue(new DOMException('closed', 'AbortError')))

  expect(await shareText('hola')).toBe('cancelled')
  expect(reportFetch).not.toHaveBeenCalled()
})

test('a refused share sends one report, without the shared text', async () => {
  stubSecureContext(true)
  const shared = 'Ana Pérez debe $11.000'
  stubShare(vi.fn().mockRejectedValue(new DOMException(`not allowed to share ${shared}`, 'NotAllowedError')))

  expect(await shareText(shared)).toBe('failed')

  expect(reportFetch.mock.calls.map(([url]) => url)).toEqual(['/error-reports'])
  const body = String(reportFetch.mock.calls[0]?.[1]?.body)
  expect(JSON.parse(body)).toMatchObject({ kind: 'DOMException' })
  expect(body).not.toContain(shared)
})
