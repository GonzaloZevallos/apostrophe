/**
 * The one way the front reports an unexpected error, whether nobody handled it or a screen
 * caught it itself (docs/product/error-records.md). The body is built field by field from closed
 * lists, so no message, name, stack text or real address has a way in. It never throws, never
 * changes the screen, and sends through plain `fetch`, not `client.ts`: a failed report can
 * neither report itself nor send the person to sign in.
 */

import { CancelledError } from '@tanstack/react-query'
import { ApiError, FRONT_HEADER, NetworkError, UnreadableAnswer } from '../api/client'
import { keys } from '../api/keys'
import { queryClient } from '../queryClient'
import { screenAtPath } from '../routes'
import { readStack, type Frame, type StackReading } from './stackFrames'

/** The kind by the class of what was thrown, most specific first. `error.name` is free text. */
const KINDS: readonly (readonly [abstract new (...args: never[]) => unknown, string])[] = [
  [UnreadableAnswer, 'UnreadableAnswer'],
  [DOMException, 'DOMException'],
  [AggregateError, 'AggregateError'],
  [EvalError, 'EvalError'],
  [RangeError, 'RangeError'],
  [ReferenceError, 'ReferenceError'],
  [SyntaxError, 'SyntaxError'],
  [TypeError, 'TypeError'],
  [URIError, 'URIError'],
  [Error, 'Error'],
]

interface FrontReport {
  kind: string
  route: string
  release: string
  frames: Frame[]
}

const reported = new WeakSet<object>()

/** What `source` gives when it is text; `''` otherwise. */
function text(source: () => unknown): string {
  try {
    const value = source()
    return typeof value === 'string' ? value : ''
  } catch {
    // Exempt: what was thrown may refuse to be read; the report goes without that part.
    return ''
  }
}

function read(caught: unknown): StackReading {
  const error = caught as { stack?: unknown; message?: unknown }
  return readStack({
    stack: text(() => error.stack),
    header: text(() => String(error)),
    message: text(() => error.message),
    origin: window.location.origin,
  })
}

/** Errors the product already answers for: a refusal, a lost network, and a cancellation, by the
 * User (`AbortError`) or by the app (react-query's `CancelledError`). */
function isExpected(caught: unknown): boolean {
  if (caught instanceof ApiError || caught instanceof NetworkError) return true
  if (caught instanceof CancelledError) return true
  return caught instanceof DOMException && caught.name === 'AbortError'
}

function send(report: FrontReport): void {
  try {
    // The answer is never read and nothing is retried. `keepalive`: Reload does not cancel it.
    void fetch('/error-reports', {
      method: 'POST',
      headers: { ...FRONT_HEADER, Accept: 'application/json', 'Content-Type': 'application/json' },
      credentials: 'include',
      keepalive: true,
      body: JSON.stringify(report),
    }).catch(() => undefined)
  } catch {
    // Exempt: a report that cannot be sent is lost, so that it never causes another.
  }
}

export function reportUnexpected(caught: unknown): void {
  try {
    if (isExpected(caught)) return
    const object = typeof caught === 'object' || typeof caught === 'function' ? caught : null
    if (object !== null && reported.has(object)) return
    // A Session is known by `me` in the cache, which every session boundary clears.
    if (queryClient.getQueryData(keys.me()) === undefined) return
    const { frames, isForeign } = read(caught)
    if (isForeign) return
    if (object !== null) reported.add(object)
    send({
      kind: KINDS.find(([type]) => caught instanceof type)?.[1] ?? 'OtherThrown',
      route: screenAtPath(window.location.pathname)?.path ?? '',
      release: __APP_RELEASE__,
      frames,
    })
  } catch {
    // Exempt: the reporter's own failure is silent, so that it never causes another report.
  }
}
