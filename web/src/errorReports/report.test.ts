import { CancelledError } from '@tanstack/react-query'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, NetworkError, UnreadableAnswer } from '../api/client'
import { FRONT_HEADER } from '../api/frontHeader'
import errorReports from '../api/errorReports.json'
import { keys } from '../api/keys'
import { queryClient } from '../queryClient'
import { CUSTOMER, CUSTOMER_PAYMENT, HOME, pathTo } from '../routes'
import { reportAnswer, reportUnexpected } from './report'

const fetched = vi.fn<typeof fetch>()

// An error made here has a stack of this file's addresses, which are not the app's origin, so it
// would be ignored as foreign. Each test that needs a stack writes its own.
const stackTraceLimit = Error.stackTraceLimit
Error.stackTraceLimit = 0
afterAll(() => {
  Error.stackTraceLimit = stackTraceLimit
})

beforeEach(() => {
  fetched.mockReset().mockResolvedValue(new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', fetched)
  queryClient.setQueryData(keys.me(), { email: 'ana@x.com' })
})

afterEach(() => {
  vi.unstubAllGlobals()
  queryClient.clear()
  window.history.replaceState(null, '', HOME)
})

/** The bodies of the reports sent so far. */
const bodies = (): Record<string, unknown>[] => fetched.mock.calls.map(([, init]) => JSON.parse(String(init?.body)))

/** `error` with a Chrome stack naming the files `addresses` under the app's origin. */
function thrownAt<E extends Error>(error: E, ...addresses: string[]): E {
  const lines = addresses.map((address) => `    at render (${window.location.origin}${address})`)
  error.stack = [`${error.name}: ${error.message}`, ...lines].join('\n')
  return error
}

describe('reportUnexpected', () => {
  it('sends one report with the fields of the contract’s example', () => {
    window.history.replaceState(null, '', pathTo(CUSTOMER_PAYMENT, { id: 7 }))

    reportUnexpected(thrownAt(new TypeError('boom'), '/assets/index-Bx1_a9.js:12:41'))

    expect(fetched).toHaveBeenCalledExactlyOnceWith('/error-reports', {
      method: 'POST',
      headers: { ...FRONT_HEADER, Accept: 'application/json', 'Content-Type': 'application/json' },
      credentials: 'include',
      keepalive: true,
      body: expect.any(String),
    })
    const [body = {}] = bodies()
    expect(Object.keys(body).sort()).toEqual(Object.keys(errorReports.example).sort())
    expect(body).toEqual({
      kind: 'TypeError',
      route: CUSTOMER_PAYMENT,
      release: __APP_RELEASE__,
      frames: [{ chunk: 'index-Bx1_a9.js', line: 12, column: 40 }],
    })
  })

  it.each<[string, unknown]>([
    ['UnreadableAnswer', new UnreadableAnswer()],
    ['DOMException', new DOMException('no', 'NotFoundError')],
    ['AggregateError', new AggregateError([])],
    ['EvalError', new EvalError()],
    ['RangeError', new RangeError()],
    ['ReferenceError', new ReferenceError()],
    ['SyntaxError', new SyntaxError()],
    ['TypeError', new TypeError()],
    ['URIError', new URIError()],
    ['Error', new Error()],
    ['Error', new (class AnaPerez extends Error {})()],
    ['RangeError', Object.assign(new RangeError(), { name: 'Ana Perez' })],
    ['OtherThrown', 'Ana Perez'],
    ['OtherThrown', { name: 'TypeError' }],
    ['OtherThrown', undefined],
    ['OtherThrown', null],
    ['OtherThrown', 0],
  ])('gives the kind %s, one of the contract’s, by what was thrown', (kind, caught) => {
    reportUnexpected(caught)

    expect(errorReports.kinds).toContain(kind)
    expect(bodies()).toEqual([expect.objectContaining({ kind })])
  })

  it('sends nothing of the message, the page address or the stack addresses', () => {
    const marked = 'marked-ana-perez'
    window.history.replaceState(null, '', `${pathTo(CUSTOMER_PAYMENT, { id: marked })}?q=${marked}#${marked}`)
    const error = thrownAt(
      new Error(`${marked}\n    at ${window.location.origin}/assets/${marked}.js:1:1`),
      `/assets/index.js?token=${marked}#${marked}:2:3`,
      `${pathTo(CUSTOMER, { id: marked })}:4:5`,
    )
    error.name = marked

    reportUnexpected(error)

    expect(bodies()).toEqual([
      { kind: 'Error', route: CUSTOMER_PAYMENT, release: __APP_RELEASE__, frames: [{ chunk: 'index.js', line: 2, column: 2 }] },
    ])
    expect(String(fetched.mock.calls[0]?.[1]?.body)).not.toContain(marked)
  })

  it('sends an empty route for an address that is no screen', () => {
    window.history.replaceState(null, '', '/marked-ana-perez/7')

    reportUnexpected(new Error())

    expect(bodies()).toEqual([expect.objectContaining({ route: '', frames: [] })])
  })

  it.each<[string, unknown]>([
    ['an ApiError', new ApiError(500, 'unknown')],
    ['a NetworkError', new NetworkError()],
    ['a cancellation', new DOMException('cancelled', 'AbortError')],
    ['a cancellation by TanStack Query', new CancelledError()],
    [
      'a stack with no frame of the app',
      Object.assign(new Error('x'), { stack: 'Error: x\n    at run (chrome-extension://abc/content.js:1:1)' }),
    ],
  ])('sends nothing for %s', (_, caught) => {
    reportUnexpected(caught)

    expect(fetched).not.toHaveBeenCalled()
  })

  it('sends one report for one object, however many times it is given', () => {
    const error = new Error()

    reportUnexpected(error)
    reportUnexpected(error)

    expect(fetched).toHaveBeenCalledOnce()
  })

  it('sends nothing without a Session', () => {
    queryClient.clear()

    reportUnexpected(new Error())

    expect(fetched).not.toHaveBeenCalled()
  })

  it.each<[string, () => Promise<Response>]>([
    ['is refused', () => Promise.reject(new TypeError('Failed to fetch'))],
    [
      'throws at once',
      () => {
        throw new TypeError('Failed to fetch')
      },
    ],
    ['is answered 500', () => Promise.resolve(new Response('{}', { status: 500 }))],
  ])('neither throws nor sends a second report when the request %s', async (_, answer) => {
    fetched.mockImplementation(answer)
    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)

    expect(() => reportUnexpected(new Error())).not.toThrow()
    await new Promise((resolve) => setTimeout(resolve, 0))

    process.off('unhandledRejection', unhandled)
    expect(unhandled).not.toHaveBeenCalled()
    expect(fetched).toHaveBeenCalledOnce()
  })

  it('never throws, even when the error throws as it is read', () => {
    const refuse = () => {
      throw new Error('unreadable')
    }
    const hostile = Object.defineProperties(new TypeError(), {
      stack: { get: refuse },
      message: { get: refuse },
      toString: { value: refuse },
    })

    expect(() => reportUnexpected(hostile)).not.toThrow()
    expect(bodies()).toEqual([expect.objectContaining({ kind: 'TypeError', frames: [] })])
  })

  it('never throws, even when what was thrown cannot be asked what it is', () => {
    const { proxy, revoke } = Proxy.revocable({}, {})
    revoke()

    expect(() => reportUnexpected(proxy)).not.toThrow()
    expect(fetched).not.toHaveBeenCalled()
  })
})

describe('reportAnswer', () => {
  const answer = () => new ApiError(500, 'unknown')
  const entry = () => thrownAt(new Error(), '/assets/customers-Bx1.js:3:5')

  it('sends the kind it is given with the frames of the entry, not of the error', () => {
    window.history.replaceState(null, '', pathTo(CUSTOMER_PAYMENT, { id: 7 }))

    reportAnswer(thrownAt(answer(), '/assets/client.js:1:1'), 'ServerErrorNotFromApi', entry())

    expect(errorReports.kinds).toContain('ServerErrorNotFromApi')
    expect(bodies()).toEqual([
      { kind: 'ServerErrorNotFromApi', route: CUSTOMER_PAYMENT, release: __APP_RELEASE__, frames: [{ chunk: 'customers-Bx1.js', line: 3, column: 4 }] },
    ])
  })

  it('sends one report for one error, and none again when the error reaches reportUnexpected', () => {
    const error = new UnreadableAnswer()

    reportAnswer(error, 'UnreadableAnswer', entry())
    reportAnswer(error, 'UnreadableAnswer', entry())
    reportUnexpected(error)

    expect(fetched).toHaveBeenCalledOnce()
  })

  it('sends nothing without a Session', () => {
    queryClient.clear()

    reportAnswer(answer(), 'UnknownRefusal', entry())

    expect(fetched).not.toHaveBeenCalled()
  })

  it('sends nothing when no frame of the entry is the app’s, whatever the error’s stack says', () => {
    const foreign = Object.assign(new Error(), { stack: 'Error\n    at run (chrome-extension://abc/content.js:1:1)' })

    reportAnswer(thrownAt(answer(), '/assets/client.js:1:1'), 'UnknownRefusal', foreign)

    expect(fetched).not.toHaveBeenCalled()
  })

  it('leaves the error’s own stack as it was', () => {
    const error = answer()
    const { stack } = error

    reportAnswer(error, 'UnknownRefusal', entry())

    expect(error.stack).toBe(stack)
  })

  it('never throws, even when the request cannot be made', () => {
    fetched.mockImplementation(() => {
      throw new TypeError('Failed to fetch')
    })

    expect(() => reportAnswer(answer(), 'UnknownRefusal', entry())).not.toThrow()
    expect(fetched).toHaveBeenCalledOnce()
  })
})
