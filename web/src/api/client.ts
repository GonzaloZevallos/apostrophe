/**
 * The one door to the backend (plan, invariants): every screen reaches it through the
 * functions here, never through `fetch` or `XMLHttpRequest` directly. The one other caller of
 * `fetch` is `errorReports/report.ts`, which sends a Front report and reads nothing back. The
 * front never reads a response's `detail` (plan, "Refusals"): only its `code`, carried by
 * `ApiError`.
 */

import { reportAnswer, type AnswerKind } from '../errorReports/report.ts'
import { isRefusalCode } from '../i18n/refusalTable.ts'
import { FRONT_HEADER } from './frontHeader.ts'

/** The header by which the API says it already recorded the failure: `marker` in
 * `errorReports.json`. */
const API_FAILURE_MARKER = 'X-Apostrophe-Api-Failure'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  /** The named fields a refusal carries next to its code (ADR-0071), e.g. `count`. */
  readonly fields: Readonly<Record<string, unknown>>
  constructor(status: number, code: string, fields: Readonly<Record<string, unknown>> = {}) {
    super(`request refused: ${code}`)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

/** The network dropped, so the server never answered or its answer was cut off midway:
 * never an `ApiError`, which carries a rule the backend itself refused. */
export class NetworkError extends Error {
  constructor() {
    super('network error')
  }
}

/** A stock answer carried a quantity the front cannot read exactly, or, as an
 * `UnparseableAnswer`, any accepted body was not JSON. The message is a constant: no part of the
 * answer, and so no figure, goes into an error. */
export class UnreadableAnswer extends Error {
  constructor() {
    super('quantity.unreadable')
  }
}

/** An accepted body that arrived whole but is not JSON. */
export class UnparseableAnswer extends UnreadableAnswer {}

/** The one reader of a JSON body. A body that is not JSON arrived whole, and is what
 * `unparseable` makes of it; any other failure is the connection lost midway. */
async function readJson(response: Response, unparseable: () => Error): Promise<unknown> {
  try {
    return await response.json()
  } catch (caught) {
    throw caught instanceof SyntaxError ? unparseable() : new NetworkError()
  }
}

interface ErrorBody {
  code?: unknown
  count?: unknown
  field?: unknown
}

/** `ApiError.code` when the response body carried no recognised `code` field — a
 * 500 above all, never a modelled business refusal. Exported so a screen tells
 * a server error apart by name, not by repeating this literal (open review
 * finding: a renamed sentinel would otherwise silently fall through unnoticed). */
export const UNKNOWN_CODE = 'unknown'

/** What a refused answer is to the Front report when the front cannot handle it. The API records
 * its own failures, a 401 is a session boundary, and a code the front has words for is handled,
 * except `RequestInvalid` on a write: there the front sent something malformed. */
function unhandled(response: Response, method: string, code: string): AnswerKind | undefined {
  const { status } = response
  if (status >= 500 && status < 600) {
    return response.headers.has(API_FAILURE_MARKER) || isRefusalCode(code) ? undefined : 'ServerErrorNotFromApi'
  }
  if (status < 400 || status >= 500 || status === 401) return undefined
  return !isRefusalCode(code) || (code === 'RequestInvalid' && method !== 'GET') ? 'UnknownRefusal' : undefined
}

/** The `ApiError` a refused answer's parsed body stands for, reported when the front cannot
 * handle it. A body that is not an object (`null` included, and one that is not JSON) carries no
 * code. */
function refusal(response: Response, method: string, body: unknown, entry: Error): ApiError {
  const parsed: ErrorBody = typeof body === 'object' && body !== null ? body : {}
  const code = typeof parsed.code === 'string' ? parsed.code : UNKNOWN_CODE
  const error = new ApiError(response.status, code, {
    ...(typeof parsed.count === 'number' ? { count: parsed.count } : {}),
    ...(typeof parsed.field === 'string' ? { field: parsed.field } : {}),
  })
  const kind = unhandled(response, method, code)
  if (kind !== undefined) reportAnswer(error, kind, entry)
  return error
}

/** Calls `fetch` for every path here, adding `FRONT_HEADER` to anything but a GET: a thrown
 * `fetch` is a `NetworkError`, a response that is not ok an `ApiError` built from its JSON
 * `code`/`count`/`field`, or a `NetworkError` when that body is cut off. `entry` is made by the
 * caller before its first `await`, for the frames of a Front report. */
async function request(
  path: string,
  init: RequestInit & { method: string; headers: Record<string, string> },
  entry: Error,
): Promise<Response> {
  const sent =
    init.method === 'GET' ? init : { ...init, headers: { ...init.headers, ...FRONT_HEADER } }
  let response: Response
  try {
    response = await fetch(path, sent)
  } catch {
    throw new NetworkError()
  }
  if (!response.ok) {
    const judged = (body: unknown) => refusal(response, init.method, body, entry)
    throw judged(await readJson(response, () => judged({})))
  }
  return response
}

async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
  const entry = new Error()
  const response = await request(path, {
    method,
    credentials: 'include',
    // Always JSON: the server serves the app shell on a few paths it shares with the
    // API only to a request that accepts text/html (docs/adr/0024).
    headers:
      body === undefined
        ? { Accept: 'application/json' }
        : { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }, entry)
  if (response.status === 204) return undefined as T
  return (await readJson(response, () => {
    const error = new UnparseableAnswer()
    reportAnswer(error, 'UnreadableAnswer', entry)
    return error
  })) as T
}

/** A binary read: the answer is an image, never JSON. `no-store` so a re-read after a
 * change never shows the old bytes. `text/html` is never accepted (docs/adr/0024). */
export async function getBlob(path: string): Promise<Blob> {
  const entry = new Error()
  const response = await request(path, {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
    headers: { Accept: 'image/png, image/jpeg, application/json' },
  }, entry)
  try {
    return await response.blob()
  } catch {
    throw new NetworkError()
  }
}

/** A raw upload: `body` goes to `fetch` as it is, never stringified, with the caller's
 * `Content-Type`. */
export async function putBody(path: string, body: Blob, contentType: string): Promise<void> {
  const entry = new Error()
  await request(path, {
    method: 'PUT',
    credentials: 'include',
    headers: { Accept: 'application/json', 'Content-Type': contentType },
    body,
  }, entry)
}

export function get<T>(path: string): Promise<T> {
  return send<T>('GET', path)
}

export function post<T>(path: string, body?: unknown): Promise<T> {
  return send<T>('POST', path, body ?? {})
}

export function patch<T>(path: string, body: unknown): Promise<T> {
  return send<T>('PATCH', path, body)
}

export function put<T>(path: string, body: unknown): Promise<T> {
  return send<T>('PUT', path, body)
}

export function del<T>(path: string): Promise<T> {
  return send<T>('DELETE', path)
}
