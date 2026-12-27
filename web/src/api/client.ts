/**
 * The one door to the backend (plan, invariants): every screen reaches it through the
 * functions here, never through `fetch` or `XMLHttpRequest` directly. The one other caller of
 * `fetch` is `errorReports/report.ts`, which sends a Front report and reads nothing back. The
 * front never reads a response's `detail` (plan, "Refusals"): only its `code`, carried by
 * `ApiError`.
 */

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

/** The front's own header, the same name and value as `app/front_header.py`: a request
 * that carries it came from the app. */
export const FRONT_HEADER = { 'X-Apostrophe-Front': '1' } as const

/** The `ApiError` a refused answer's parsed body stands for. A body that is not an object
 * (`null` included) carries no code. */
function refusal(status: number, body: unknown): ApiError {
  const parsed: ErrorBody = typeof body === 'object' && body !== null ? body : {}
  const code = typeof parsed.code === 'string' ? parsed.code : UNKNOWN_CODE
  return new ApiError(status, code, {
    ...(typeof parsed.count === 'number' ? { count: parsed.count } : {}),
    ...(typeof parsed.field === 'string' ? { field: parsed.field } : {}),
  })
}

/** Calls `fetch` for every path here, adding `FRONT_HEADER` to anything but a GET: a thrown
 * `fetch` is a `NetworkError`, a response that is not ok an `ApiError` built from its JSON
 * `code`/`count`/`field`, or a `NetworkError` when that body is cut off. */
async function request(
  path: string,
  init: RequestInit & { method: string; headers: Record<string, string> },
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
    throw refusal(response.status, await readJson(response, () => refusal(response.status, {})))
  }
  return response
}

async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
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
  })
  if (response.status === 204) return undefined as T
  return (await readJson(response, () => new UnparseableAnswer())) as T
}

/** A binary read: the answer is an image, never JSON. `no-store` so a re-read after a
 * change never shows the old bytes. `text/html` is never accepted (docs/adr/0024). */
export async function getBlob(path: string): Promise<Blob> {
  const response = await request(path, {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
    headers: { Accept: 'image/png, image/jpeg, application/json' },
  })
  try {
    return await response.blob()
  } catch {
    throw new NetworkError()
  }
}

/** A raw upload: `body` goes to `fetch` as it is, never stringified, with the caller's
 * `Content-Type`. */
export async function putBody(path: string, body: Blob, contentType: string): Promise<void> {
  await request(path, {
    method: 'PUT',
    credentials: 'include',
    headers: { Accept: 'application/json', 'Content-Type': contentType },
    body,
  })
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
