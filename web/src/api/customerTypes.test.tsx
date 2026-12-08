import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { useCustomerTypes } from './customerTypes'

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>
}

afterEach(() => {
  vi.unstubAllGlobals()
})

test('a disabled read makes no request and stays idle with no data', async () => {
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)

  const { result } = renderHook(() => useCustomerTypes({ enabled: false }), { wrapper })

  await Promise.resolve()
  expect(fetchMock).not.toHaveBeenCalled()
  expect(result.current.fetchStatus).toBe('idle')
  expect(result.current.data).toBeUndefined()
})

test('by default it fetches /customer-types once', async () => {
  const types = [{ id: 1, name: 'VIP', icon: 'crown', is_vip: true }]
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(types), { status: 200, headers: { 'Content-Type': 'application/json' } }),
  )
  vi.stubGlobal('fetch', fetchMock)

  const { result } = renderHook(() => useCustomerTypes(), { wrapper })

  await waitFor(() => expect(result.current.data).toEqual(types))
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/customer-types')
})
