import { QueryClient } from '@tanstack/react-query'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { debtorsOf } from '../test/debtors'
import { debtorsQuery } from './payments'

const PHONE = '+59899123456'

function debtorWithPhone() {
  const fixture = debtorsOf()
  const [first] = fixture.debtors
  if (first === undefined) throw new Error('The debtors fixture holds no debtor')
  return { ...fixture, debtors: [{ ...first, customer: { ...first.customer, phone: PHONE } }] }
}

function stored(storage: Storage): string {
  const rows: string[] = []
  for (let index = 0; index < storage.length; index += 1) {
    const name = storage.key(index)
    if (name !== null) rows.push(`${name}=${storage.getItem(name) ?? ''}`)
  }
  return rows.join('\n')
}

let consoleCalls: unknown[][]

beforeEach(() => {
  consoleCalls = []
  for (const method of ['error', 'warn', 'log', 'info', 'debug'] as const) {
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      consoleCalls.push(args)
    })
  }
  localStorage.clear()
  sessionStorage.clear()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('a failed debtors read leaves the phone nowhere: not in the console, the error, or storage', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(debtorWithPhone()), { status: 500 })))
  const queryClient = new QueryClient()

  const error = await queryClient.fetchQuery({ ...debtorsQuery, retry: false }).then(
    () => null,
    (caught: unknown) => caught,
  )

  expect(error).toBeInstanceOf(Error)
  expect(String(error)).not.toContain(PHONE)
  expect(error instanceof Error ? error.message : '').not.toContain(PHONE)
  expect(JSON.stringify(consoleCalls)).not.toContain(PHONE)
  expect(stored(localStorage)).not.toContain(PHONE)
  expect(stored(sessionStorage)).not.toContain(PHONE)
})

test('an answered debtors read keeps the phone out of storage and the console', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(debtorWithPhone()), { status: 200 })))
  const queryClient = new QueryClient()

  const answer = await queryClient.fetchQuery(debtorsQuery)

  expect(answer.debtors[0]?.customer.phone).toBe(PHONE)
  expect(stored(localStorage)).not.toContain(PHONE)
  expect(stored(sessionStorage)).not.toContain(PHONE)
  expect(JSON.stringify(consoleCalls)).not.toContain(PHONE)
})
