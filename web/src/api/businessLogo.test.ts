import { afterAll, afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { queryClient } from '../queryClient'
import { ApiError, NetworkError } from './client'
import { deleteBusinessLogo, getBusinessLogo, putBusinessLogo } from './businessLogo'
import { keys } from './keys'

// The stack of an error thrown under test names files that are not the app's, so it would be
// ignored as foreign (see `errorReports/report.test.ts`).
const stackTraceLimit = Error.stackTraceLimit
Error.stackTraceLimit = 0
afterAll(() => {
  Error.stackTraceLimit = stackTraceLimit
})

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

// The sender knows there is a Session by `me` in the app's own cache.
beforeEach(() => {
  queryClient.setQueryData(keys.me(), { email: 'ana@x.com' })
})

afterEach(() => {
  vi.unstubAllGlobals()
  queryClient.clear()
})

/** Stubs `fetch`: the logo's call gets `answer`, a Front report gets its 204. */
function stubLogoFetch(answer: Response | undefined): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string) => (path === '/error-reports' ? new Response(null, { status: 204 }) : answer)),
  )
}

/** The kinds of the reports sent so far. */
function reportedKinds(): unknown[] {
  return vi
    .mocked(fetch)
    .mock.calls.filter(([path]) => path === '/error-reports')
    .map(([, init]) => (JSON.parse(String(init?.body)) as { kind: unknown }).kind)
}

describe('getBusinessLogo', () => {
  test('a 200 gives the image as a Blob', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(new Blob(['png']), { status: 200, headers: { 'Content-Type': 'image/png' } }))
    vi.stubGlobal('fetch', fetchMock)

    const blob = await getBusinessLogo()

    expect(blob).toBeInstanceOf(Blob)
    expect(fetchMock).toHaveBeenCalledWith('/api/business/logo', expect.objectContaining({ method: 'GET' }))
  })

  test('a 404 is no logo, not an error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(404, { code: 'business_logo.not_found' })))

    await expect(getBusinessLogo()).resolves.toBeNull()
  })

  test('a 500 rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('boom', { status: 500 })))

    await expect(getBusinessLogo()).rejects.toMatchObject({ status: 500 })
  })

  test('a rejected fetch rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    await expect(getBusinessLogo()).rejects.toBeInstanceOf(NetworkError)
  })

  test('an unexpected error sends one report and still rejects', async () => {
    stubLogoFetch(undefined)

    await expect(getBusinessLogo()).rejects.toBeInstanceOf(TypeError)
    expect(reportedKinds()).toEqual(['TypeError'])
  })

  // The one report is the client's own, for a code the front has no words for.
  test('a 404 adds no report to the one the client sends', async () => {
    stubLogoFetch(jsonResponse(404, { code: 'business_logo.not_found' }))

    await expect(getBusinessLogo()).resolves.toBeNull()
    expect(reportedKinds()).toEqual(['UnknownRefusal'])
  })
})

describe('putBusinessLogo', () => {
  test('sends the File itself, untouched, as application/octet-stream', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)
    const file = new File(['bytes'], 'mine.png', { type: 'image/png' })

    await expect(putBusinessLogo(file)).resolves.toBeUndefined()

    const [path, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(path).toBe('/api/business/logo')
    expect(init.method).toBe('PUT')
    expect(init.body).toBe(file)
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/octet-stream' })
  })

  test.each([
    [413, 'business_logo.too_big'],
    [415, 'business_logo.wrong_type'],
  ])('a %i refusal rejects with its code %s', async (status, code) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(status, { code })))

    const error = await putBusinessLogo(new File(['x'], 'a.png')).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status, code })
  })

  test('a 404 rejects: an upload that found nothing is a failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(404, { code: 'business_logo.not_found' })))

    await expect(putBusinessLogo(new File(['x'], 'a.png'))).rejects.toMatchObject({ status: 404 })
  })
})

describe('deleteBusinessLogo', () => {
  test('a 204 resolves', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(deleteBusinessLogo()).resolves.toBeUndefined()
    expect(fetchMock).toHaveBeenCalledWith('/api/business/logo', expect.objectContaining({ method: 'DELETE' }))
  })

  test('a 404 resolves: there is no logo, so it is removed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(404, { code: 'business_logo.not_found' })))

    await expect(deleteBusinessLogo()).resolves.toBeUndefined()
  })

  test('a 500 rejects', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('boom', { status: 500 })))

    await expect(deleteBusinessLogo()).rejects.toMatchObject({ status: 500 })
  })

  test('an unexpected error sends one report and still rejects', async () => {
    stubLogoFetch(undefined)

    await expect(deleteBusinessLogo()).rejects.toBeInstanceOf(TypeError)
    expect(reportedKinds()).toEqual(['TypeError'])
  })

  // The one report is the client's own, for a code the front has no words for.
  test('a 404 adds no report to the one the client sends', async () => {
    stubLogoFetch(jsonResponse(404, { code: 'business_logo.not_found' }))

    await expect(deleteBusinessLogo()).resolves.toBeUndefined()
    expect(reportedKinds()).toEqual(['UnknownRefusal'])
  })
})
