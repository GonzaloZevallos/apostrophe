import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { queryClient } from '../queryClient'
import { installAppStacks } from '../test/appStacks'
import { getBusinessLogo, putBusinessLogo } from './businessLogo'
import { listCustomers } from './customers'
import errorReports from './errorReports.json'
import { listCategories } from './expenses'
import { ApiError, NetworkError, UNKNOWN_CODE, UnparseableAnswer, UnreadableAnswer, del, get, getBlob, patch, post, put, putBody } from './client'
import { FRONT_HEADER } from './frontHeader'
import { keys } from './keys'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** A response whose body arrives in part and then loses the connection. */
function cutResponse(status: number): Response {
  let sent = false
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent) return controller.error(new TypeError('network error'))
      sent = true
      controller.enqueue(new TextEncoder().encode('{"code":'))
    },
  })
  return new Response(body, { status })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('get', () => {
  test('returns the parsed body of an ok response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { name: 'La Esquina' }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(get('/business')).resolves.toEqual({ name: 'La Esquina' })
    expect(fetchMock).toHaveBeenCalledWith(
      '/business',
      expect.objectContaining({ method: 'GET', credentials: 'include' }),
    )
  })

  test('turns a refused response into an ApiError carrying its code', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(404, { detail: 'gone', code: 'customer.not_found' }))
    vi.stubGlobal('fetch', fetchMock)

    const error = await get('/customers/1').catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 404, code: 'customer.not_found' })
  })

  test('turns a dropped connection into a NetworkError, never an ApiError', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    vi.stubGlobal('fetch', fetchMock)

    const error = await get('/business').catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(NetworkError)
  })

  test('an accepted body cut off midway is a NetworkError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(cutResponse(200)))

    const error = await get('/business').catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(NetworkError)
    expect(error).toMatchObject({ message: 'network error' })
  })

  test.each([500, 401])('a refused %i whose body is cut off midway is a NetworkError', async (status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(cutResponse(status)))

    const error = await get('/business').catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(NetworkError)
    expect(error).toMatchObject({ message: 'network error' })
  })

  test('a 200 that is not JSON is an UnparseableAnswer, an UnreadableAnswer and no NetworkError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>secret', { status: 200 })))

    const error = await get('/business').catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(UnparseableAnswer)
    expect(error).toBeInstanceOf(UnreadableAnswer)
    expect(error).not.toBeInstanceOf(NetworkError)
    expect(error).toMatchObject({ message: 'quantity.unreadable' })
  })

  test('a 401 whose body is null is an ApiError without a code', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(401, null)))

    const error = await get('/business').catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 401, code: UNKNOWN_CODE, fields: {}, message: 'request refused: unknown' })
  })

  test('an unrecognised refusal body still becomes an ApiError, not a crash', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('not json', { status: 500 }))
    vi.stubGlobal('fetch', fetchMock)

    const error = await get('/business').catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 500, code: 'unknown', message: 'request refused: unknown' })
  })
})

describe('post, patch and del', () => {
  test('post sends a JSON body and credentials', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(201, { ok: true }))
    vi.stubGlobal('fetch', fetchMock)

    await post('/customers', { name: 'Ana' })

    expect(fetchMock).toHaveBeenCalledWith(
      '/customers',
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ name: 'Ana' }),
      }),
    )
  })

  test('patch sends its body with the PATCH method', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { ok: true }))
    vi.stubGlobal('fetch', fetchMock)

    await patch('/business', { name: 'Flores SRL' })

    expect(fetchMock).toHaveBeenCalledWith(
      '/business',
      expect.objectContaining({ method: 'PATCH' }),
    )
  })

  test('del returns nothing for a 204', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(del('/api/products/1/prices/2')).resolves.toBeUndefined()
  })
})

describe('the Accept header', () => {
  test.each([
    ['get', () => get('/expenses'), undefined],
    ['post', () => post('/expenses', { amount: 1 }), { 'Content-Type': 'application/json', ...FRONT_HEADER }],
    ['patch', () => patch('/expenses/1', { amount: 1 }), { 'Content-Type': 'application/json', ...FRONT_HEADER }],
    ['del', () => del('/expenses/1'), FRONT_HEADER],
  ])('%s asks for JSON, so the server never mistakes it for a navigation', async (_name, call, extra) => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, {}))
    vi.stubGlobal('fetch', fetchMock)

    await call()

    expect(fetchMock).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ headers: { Accept: 'application/json', ...extra } }),
    )
  })
})

describe("the front's own header", () => {
  function sentHeaders(fetchMock: ReturnType<typeof vi.fn>): Record<string, string> {
    const sent = fetchMock.mock.calls[0]?.[1] as { headers: Record<string, string> }
    return sent.headers
  }

  test.each([
    ['post', () => post('/expenses', { amount: 1 })],
    ['patch', () => patch('/expenses/1', { amount: 1 })],
    ['put', () => put('/expenses/1', { amount: 1 })],
    ['del', () => del('/expenses/1')],
    ['putBody', () => putBody('/api/business/logo', new Blob(['a']), 'application/octet-stream')],
  ])('%s, a write, sends it', async (_name, call) => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, {}))
    vi.stubGlobal('fetch', fetchMock)

    await call()

    expect(sentHeaders(fetchMock)).toMatchObject(FRONT_HEADER)
  })

  test.each([
    ['get', () => get('/expenses')],
    ['getBlob', () => getBlob('/api/business/logo')],
  ])('%s, a read, does not', async (_name, call) => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, {}))
    vi.stubGlobal('fetch', fetchMock)

    await call()

    for (const [name] of Object.entries(FRONT_HEADER)) {
      expect(sentHeaders(fetchMock)).not.toHaveProperty(name)
    }
  })
})

describe('getBlob', () => {
  test('returns the body as a Blob and asks for an image, never the app shell', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(new Blob(['png']), { status: 200, headers: { 'Content-Type': 'image/png' } }))
    vi.stubGlobal('fetch', fetchMock)

    const blob = await getBlob('/api/business/logo')

    expect(blob).toBeInstanceOf(Blob)
    expect(blob.type).toBe('image/png')
    expect(fetchMock).toHaveBeenCalledWith('/api/business/logo', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers: { Accept: 'image/png, image/jpeg, application/json' },
    })
  })

  test('turns a refusal into an ApiError carrying its code', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(404, { code: 'business_logo.not_found' })))

    const error = await getBlob('/api/business/logo').catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 404, code: 'business_logo.not_found' })
  })

  test('turns a dropped connection into a NetworkError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(getBlob('/api/business/logo')).rejects.toBeInstanceOf(NetworkError)
  })

  test('turns an image cut off midway into a NetworkError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(cutResponse(200)))

    const error = await getBlob('/api/business/logo').catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(NetworkError)
    expect(error).toMatchObject({ message: 'network error' })
  })
})

describe('putBody', () => {
  test('sends the very same body object with the given Content-Type', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    const file = new File(['bytes'], 'a.png', { type: 'image/png' })

    await expect(putBody('/api/business/logo', file, 'application/octet-stream')).resolves.toBeUndefined()

    expect(fetchMock).toHaveBeenCalledWith('/api/business/logo', {
      method: 'PUT',
      credentials: 'include',
      headers: { Accept: 'application/json', 'Content-Type': 'application/octet-stream', ...FRONT_HEADER },
      body: file,
    })
    const sent = fetchMock.mock.calls[0]?.[1] as { body: unknown }
    expect(sent.body).toBe(file)
  })

  test('turns a refusal into an ApiError carrying its code', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(413, { code: 'business_logo.too_big' })))

    const error = await putBody('/x', new Blob(['a']), 'application/octet-stream').catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 413, code: 'business_logo.too_big' })
  })

  test('turns a dropped connection into a NetworkError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(putBody('/x', new Blob(['a']), 'application/octet-stream')).rejects.toBeInstanceOf(NetworkError)
  })

  test('an unrecognised refusal body is the unknown code', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('boom', { status: 500 })))

    const error = await putBody('/x', new Blob(['a']), 'application/octet-stream').catch((caught: unknown) => caught)

    expect(error).toMatchObject({ status: 500, code: 'unknown' })
  })
})

describe('the Front report of an answer the front cannot handle', () => {
  const fetched = vi.fn<typeof fetch>()
  let restoreStacks = () => {}

  beforeEach(() => {
    restoreStacks = installAppStacks()
    queryClient.setQueryData(keys.me(), { email: 'ana@x.com' })
    fetched.mockReset()
    vi.stubGlobal('fetch', fetched)
  })

  afterEach(() => {
    restoreStacks()
    queryClient.clear()
  })

  /** Every request but the report's own is answered by `answer`. */
  function answering(answer: () => Response | Promise<Response>) {
    fetched.mockImplementation(async (path) => (path === '/error-reports' ? new Response(null, { status: 204 }) : answer()))
  }

  interface SentReport {
    kind: string
    frames: { chunk: string }[]
  }

  /** The reports sent so far. */
  const reports = (): SentReport[] =>
    fetched.mock.calls.filter(([path]) => path === '/error-reports').map(([, init]) => JSON.parse(String(init?.body)))

  const kinds = () => reports().map(({ kind }) => kind)

  const failureOf = (call: () => Promise<unknown>) => call().catch((caught: unknown) => caught)

  const marked = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { [errorReports.marker]: '1' } })

  const calls: [string, () => Promise<unknown>][] = [
    ['get', () => get('/x')],
    ['post', () => post('/x')],
    ['patch', () => patch('/x', {})],
    ['put', () => put('/x', {})],
    ['del', () => del('/x')],
    ['getBlob', () => getBlob('/x')],
    ['putBody', () => putBody('/x', new Blob(['a']), 'application/octet-stream')],
  ]
  const writes = calls.filter(([name]) => name !== 'get' && name !== 'getBlob')
  const reads = calls.filter(([name]) => name === 'get' || name === 'getBlob')

  test.each(calls.filter(([name]) => name !== 'getBlob' && name !== 'putBody'))(
    'an accepted body %s cannot parse sends one UnreadableAnswer report',
    async (_name, call) => {
      answering(() => new Response('<html>secret', { status: 200 }))

      const error = await failureOf(call)

      expect(error).toBeInstanceOf(UnparseableAnswer)
      expect(kinds()).toEqual(['UnreadableAnswer'])
    },
  )

  test('an accepted body that parses sends none', async () => {
    answering(() => jsonResponse(200, { code: 'whatever' }))

    await get('/x')

    expect(reports()).toEqual([])
  })

  test.each<[string, () => Response, string]>([
    ['a 500 with no marker and no code', () => jsonResponse(500, {}), 'ServerErrorNotFromApi'],
    ['a 502 with no marker and an unknown code', () => jsonResponse(502, { code: 'nope' }), 'ServerErrorNotFromApi'],
    ['a 500 with a body that is not JSON', () => new Response('<html>', { status: 500 }), 'ServerErrorNotFromApi'],
    ['a 503 with a null body', () => jsonResponse(503, null), 'ServerErrorNotFromApi'],
    ['a 404 with no code', () => jsonResponse(404, {}), 'UnknownRefusal'],
    ['a 422 with an unknown code', () => jsonResponse(422, { code: 'toString' }), 'UnknownRefusal'],
    ['a 400 with a body that is not JSON', () => new Response('<html>', { status: 400 }), 'UnknownRefusal'],
  ])('%s sends one report', async (_name, answer, kind) => {
    for (const [, call] of calls) {
      answering(answer)
      fetched.mockClear()

      const error = await failureOf(call)

      expect(error).toBeInstanceOf(ApiError)
      expect(kinds()).toEqual([kind])
    }
  })

  test.each<[string, () => Response]>([
    ['a 500 with the marker', () => marked(500, {})],
    ['a 500 with the marker and a body that is not JSON', () => new Response('<html>', { status: 500, headers: { [errorReports.marker]: '1' } })],
    ['a 503 with a known code', () => jsonResponse(503, { code: 'customer.not_found' })],
    ['a 500 with RequestInvalid', () => jsonResponse(500, { code: 'RequestInvalid' })],
    ['a 404 with a known code', () => jsonResponse(404, { code: 'customer.not_found' })],
    ['a 401 with no code', () => jsonResponse(401, {})],
    ['a 401 with an unknown code', () => jsonResponse(401, { code: 'nope' })],
    ['a 401 with a body that is not JSON', () => new Response('<html>', { status: 401 })],
    ['a 304', () => new Response(null, { status: 304 })],
  ])('%s sends none', async (_name, answer) => {
    for (const [, call] of calls) {
      answering(answer)

      const error = await failureOf(call)

      expect(error).toBeInstanceOf(ApiError)
    }
    expect(reports()).toEqual([])
  })

  test.each(writes)('RequestInvalid on %s, a write, sends one UnknownRefusal report', async (_name, call) => {
    answering(() => jsonResponse(422, { code: 'RequestInvalid' }))

    await failureOf(call)

    expect(kinds()).toEqual(['UnknownRefusal'])
  })

  test.each(reads)('RequestInvalid on %s, a GET, sends none', async (_name, call) => {
    answering(() => jsonResponse(422, { code: 'RequestInvalid' }))

    await failureOf(call)

    expect(reports()).toEqual([])
  })

  test.each<[string, () => Response | Promise<Response>]>([
    ['a connection that never answers', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['a cancellation', () => Promise.reject(new DOMException('cancelled', 'AbortError'))],
    ['an accepted body cut off halfway', () => cutResponse(200)],
    ['a refused body cut off halfway', () => cutResponse(500)],
    ['a refused 404 body cut off halfway', () => cutResponse(404)],
  ])('%s sends none', async (answerName, answer) => {
    for (const [name, call] of calls) {
      // `putBody` reads no accepted body, so none can be cut off under it.
      if (name === 'putBody' && answerName === 'an accepted body cut off halfway') continue
      answering(answer)

      await expect(call()).rejects.toBeInstanceOf(NetworkError)
    }
    expect(reports()).toEqual([])
  })

  test.each<[string, () => Promise<Response>]>([
    ['is refused', () => Promise.reject(new TypeError('Failed to fetch'))],
    [
      'throws at once',
      () => {
        throw new TypeError('Failed to fetch')
      },
    ],
    ['is answered 500', () => Promise.resolve(new Response('<html>', { status: 500 }))],
  ])('the caller gets the same error, and no second report, when the report %s', async (_name, report) => {
    fetched.mockImplementation((path) =>
      path === '/error-reports' ? report() : Promise.resolve(jsonResponse(500, { count: 2, field: 'name' })),
    )

    const error = await failureOf(() => post('/x'))
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 500, code: UNKNOWN_CODE, fields: { count: 2, field: 'name' } })
    expect((error as ApiError).stack).not.toBeUndefined()
    expect(reports()).toHaveLength(1)
  })

  test.each<[string, string, () => Promise<unknown>]>([
    ['send', 'customers', () => listCustomers('')],
    ['send', 'expenses', () => listCategories()],
    ['getBlob', 'businessLogo', () => getBusinessLogo()],
    ['putBody', 'businessLogo', () => putBusinessLogo(new Blob(['a']))],
  ])('through %s, the frames name the caller in %s', async (_through, file, call) => {
    answering(() => jsonResponse(500, {}))

    await failureOf(call)

    const [report] = reports()
    const chunks = report?.frames.map(({ chunk }) => chunk)
    expect(chunks?.[0]).toBe('client.js')
    expect(chunks).toContain(`${file}.js`)
    expect(chunks?.filter((chunk) => ['customers.js', 'expenses.js', 'businessLogo.js'].includes(chunk))).toEqual([`${file}.js`])
  })

  test('the frames of an accepted body that cannot be parsed name the caller too', async () => {
    answering(() => new Response('<html>', { status: 200 }))

    await failureOf(() => listCustomers(''))

    expect(reports()[0]?.frames.map(({ chunk }) => chunk)).toContain('customers.js')
  })
})
