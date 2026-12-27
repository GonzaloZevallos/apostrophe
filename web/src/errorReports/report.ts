/**
 * The one way the front sends a Front report (docs/product/error-records.md): for an error nobody
 * handled, for an unexpected one a screen caught itself, for a bug inside a query or a mutation,
 * and for an answer the client cannot handle. The body is built field by field from closed lists,
 * so no message, name, stack text or real address has a way in. It never throws, never changes
 * the screen, and sends through plain `fetch`, not `client.ts`: a failed report can neither report
 * itself nor send the person to sign in.
 *
 * `api/client.ts` and `queryClient.ts` import this module, which imports both: nothing of theirs
 * is read at module load, only inside functions.
 */

import { CancelledError } from '@tanstack/react-query'
import { ApiError, NetworkError, UnreadableAnswer } from '../api/client.ts'
import { FRONT_HEADER } from '../api/frontHeader.ts'
import { keys } from '../api/keys.ts'
import { queryClient } from '../queryClient.ts'
import { screenAtPath } from '../routes.ts'
import { readStack, type Frame, type StackReading } from './stackFrames.ts'

/** The kinds of an answer the front cannot handle. */
export type AnswerKind = 'UnreadableAnswer' | 'ServerErrorNotFromApi' | 'UnknownRefusal'

/** The kind by the built-in class of what was thrown, most specific first. `error.name` is free
 * text. */
const KINDS: readonly (readonly [abstract new (...args: never[]) => unknown, string])[] = [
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

function kindOf(caught: unknown): string {
  if (caught instanceof UnreadableAnswer) return 'UnreadableAnswer'
  return KINDS.find(([type]) => caught instanceof type)?.[1] ?? 'OtherThrown'
}

/** Errors the product already answers for: a refusal, a lost network, and a cancellation, by the
 * User (`AbortError`) or by the app (react-query's `CancelledError`). A refusal it cannot handle
 * is reported by the client, through `reportAnswer`. */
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

/** The one path out: sends one report for `thrown`, of the kind `kindFound` gives (none when it
 * gives none), with the frames of `source`'s stack. It never throws. */
function reportOnce(thrown: unknown, source: unknown, kindFound: () => string | undefined): void {
  try {
    const kind = kindFound()
    if (kind === undefined) return
    const object = typeof thrown === 'object' || typeof thrown === 'function' ? thrown : null
    if (object !== null && reported.has(object)) return
    // A Session is known by `me` in the cache, which every session boundary clears.
    if (queryClient.getQueryData(keys.me()) === undefined) return
    const { frames, isForeign } = read(source)
    if (isForeign) return
    if (object !== null) reported.add(object)
    send({
      kind,
      route: screenAtPath(window.location.pathname)?.path ?? '',
      release: __APP_RELEASE__,
      frames,
    })
  } catch {
    // Exempt: the reporter's own failure is silent, so that it never causes another report.
  }
}

export function reportUnexpected(caught: unknown): void {
  reportOnce(caught, caught, () => (isExpected(caught) ? undefined : kindOf(caught)))
}

/** For an answer the client cannot handle, `error` being what it throws for it. The frames are
 * `entry`'s, made where the request started, so they name the function that asked. */
export function reportAnswer(error: Error, kind: AnswerKind, entry: Error): void {
  reportOnce(error, entry, () => kind)
}
