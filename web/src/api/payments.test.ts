import { QueryClient, QueryObserver } from '@tanstack/react-query'
import { waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { debtorsOf } from '../test/debtors'
import { debtorsReadAskedForLines } from '../test/debtorsRead'
import { keys } from './keys'
import { debtorsQuery, getDebtors } from './payments'

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

test('the debtors query asks for the lines and keys under withLines: true', async () => {
  const fetchMock = vi.fn().mockResolvedValue(jsonResponse(debtorsOf()))
  vi.stubGlobal('fetch', fetchMock)
  const queryClient = new QueryClient()
  const observer = new QueryObserver(queryClient, debtorsQuery)
  const unsubscribe = observer.subscribe(() => {})

  await waitFor(() => expect(fetchMock).toHaveBeenCalled())

  const urls = fetchMock.mock.calls.map((call) => String(call[0]))
  expect(urls.length).toBeGreaterThan(0)
  expect(urls.every(debtorsReadAskedForLines)).toBe(true)
  expect(queryClient.getQueryState(keys.debtors({ withLines: true }))).toBeDefined()
  unsubscribe()
})

test('the lines check refuses a debtors read without with_lines', () => {
  expect(debtorsReadAskedForLines('/payments/debtors')).toBe(false)
  expect(debtorsReadAskedForLines('/payments/debtors?with_lines=false')).toBe(false)
  expect(debtorsReadAskedForLines('/payments/debtors?with_lines=true')).toBe(true)
})

test('getDebtors() with no argument requests the bare path', async () => {
  const fetchMock = vi.fn().mockResolvedValue(jsonResponse(debtorsOf()))
  vi.stubGlobal('fetch', fetchMock)

  await getDebtors()

  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(fetchMock.mock.calls[0]?.[0]).toBe('/payments/debtors')
})
