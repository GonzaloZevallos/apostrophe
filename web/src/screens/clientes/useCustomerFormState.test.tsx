/**
 * `useCustomerFormState` at its hook seam: the form's values, and what is derived from
 * them while rendering against the prefill (`dirty`, `phoneChanged`).
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { stubFetchWithSettings } from '../stubFetchWithSettings'
import { useCustomerFormState } from './useCustomerFormState'

const PREFILL = { name: 'Nico', phone: '+5491131785094', typeId: '3' }

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {children}
    </QueryClientProvider>
  )
}

beforeEach(() => {
  stubFetchWithSettings()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

test('prefilled values are not dirty and the phone has not changed', () => {
  const { result } = renderHook(() => useCustomerFormState(PREFILL), { wrapper })

  expect(result.current.name).toBe('Nico')
  expect(result.current.phone).toBe('+5491131785094')
  expect(result.current.typeId).toBe('3')
  expect(result.current.dirty).toBe(false)
  expect(result.current.phoneChanged).toBe(false)
})

test('a typed name change is dirty, and undoing it is clean again', () => {
  const { result } = renderHook(() => useCustomerFormState(PREFILL), { wrapper })

  act(() => result.current.setName('Nicolas'))
  expect(result.current.dirty).toBe(true)
  expect(result.current.phoneChanged).toBe(false)

  act(() => result.current.setName('Nico'))
  expect(result.current.dirty).toBe(false)
})

test('a changed type is dirty', () => {
  const { result } = renderHook(() => useCustomerFormState(PREFILL), { wrapper })

  act(() => result.current.setTypeId(''))
  expect(result.current.dirty).toBe(true)
  expect(result.current.phoneChanged).toBe(false)
})

test('phoneChanged is true only when the phone differs from the prefill', () => {
  const { result } = renderHook(() => useCustomerFormState(PREFILL), { wrapper })

  act(() => result.current.setPhone('+5491100000000'))
  expect(result.current.phoneChanged).toBe(true)
  expect(result.current.dirty).toBe(true)

  act(() => result.current.setPhone('+5491131785094'))
  expect(result.current.phoneChanged).toBe(false)
  expect(result.current.dirty).toBe(false)
})

test('a new customer opens empty and clean', () => {
  const { result } = renderHook(() => useCustomerFormState({ name: '', phone: '', typeId: '' }), { wrapper })

  expect(result.current.dirty).toBe(false)
  act(() => result.current.setPhone('1'))
  expect(result.current.dirty).toBe(true)
})

test('clearRefusals empties every refusal', () => {
  const { result } = renderHook(() => useCustomerFormState(PREFILL), { wrapper })

  act(() => {
    result.current.setNameError('n')
    result.current.setPhoneError('p')
    result.current.setPhoneInvalid(true)
    result.current.setTypeError('t')
    result.current.setFormError('f')
    result.current.setOffline(true)
  })
  expect(result.current.formError).toBe('f')

  act(() => result.current.clearRefusals())
  expect(result.current.nameError).toBeNull()
  expect(result.current.phoneError).toBeNull()
  expect(result.current.phoneInvalid).toBe(false)
  expect(result.current.typeError).toBeNull()
  expect(result.current.formError).toBeNull()
  expect(result.current.offline).toBe(false)
})
