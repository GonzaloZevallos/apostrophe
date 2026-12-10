/**
 * `useCustomerFormState` at its hook seam: the form's values, and what is derived from
 * them while rendering against the prefill (`dirty`, `phoneChanged`).
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { countryChoice } from '../../phone/types'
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

const NEXT = { name: 'Lucia', phone: '+59899123456', typeId: '5' }

function editedForm() {
  const hook = renderHook(
    ({ initial }) => useCustomerFormState(initial),
    { wrapper, initialProps: { initial: PREFILL } },
  )
  act(() => {
    hook.result.current.setName('Otro')
    hook.result.current.setPhone('+5491100000000')
    hook.result.current.setTypeId('')
    hook.result.current.setNameError('n')
    hook.result.current.setPhoneError('p')
    hook.result.current.setPhoneInvalid(true)
    hook.result.current.setTypeError('t')
    hook.result.current.setFormError('f')
    hook.result.current.setOffline(true)
  })
  return hook
}

test('reset takes the new values, clears every refusal and the offline flag, and is clean', () => {
  const { result } = editedForm()

  act(() => result.current.reset(NEXT))

  expect(result.current.name).toBe('Lucia')
  expect(result.current.phone).toBe('+59899123456')
  expect(result.current.typeId).toBe('5')
  expect(result.current.nameError).toBeNull()
  expect(result.current.phoneError).toBeNull()
  expect(result.current.phoneInvalid).toBe(false)
  expect(result.current.typeError).toBeNull()
  expect(result.current.formError).toBeNull()
  expect(result.current.offline).toBe(false)
  expect(result.current.dirty).toBe(false)
  expect(result.current.phoneChanged).toBe(false)
})

test('after a reset the phone is compared with the new baseline', () => {
  const { result } = editedForm()
  act(() => result.current.reset(NEXT))

  act(() => result.current.setPhone(PREFILL.phone))
  expect(result.current.phoneChanged).toBe(true)
  expect(result.current.dirty).toBe(true)

  act(() => result.current.setPhone(NEXT.phone))
  expect(result.current.phoneChanged).toBe(false)
  expect(result.current.dirty).toBe(false)
})

test('reset with a "+" phone locks its country, and with a blank phone detects one', async () => {
  const { result } = editedForm()
  await waitFor(() => expect(result.current.country.ready).toBe(true))

  act(() => result.current.reset(NEXT))
  expect(result.current.country.choice).toEqual(countryChoice('UY'))
  expect(result.current.country.locked).toBe(true)

  act(() => result.current.reset({ ...NEXT, phone: '' }))
  await waitFor(() => expect(result.current.country.ready).toBe(true))
  expect(result.current.country.choice).toEqual(countryChoice('AR'))
  expect(result.current.country.locked).toBe(false)
})

test('a country picked by hand does not survive a reset', async () => {
  const { result } = renderHook(() => useCustomerFormState({ name: '', phone: '', typeId: '' }), { wrapper })
  await waitFor(() => expect(result.current.country.ready).toBe(true))
  act(() => result.current.country.pick(countryChoice('CL')))

  act(() => result.current.reset({ name: '', phone: '099 123 456', typeId: '' }))

  expect(result.current.country.choice).toEqual(countryChoice('AR'))
})

test('two resets in a row give the same state as one', () => {
  const once = editedForm()
  const twice = editedForm()

  act(() => once.result.current.reset(NEXT))
  act(() => {
    twice.result.current.reset(NEXT)
    twice.result.current.reset(NEXT)
  })

  const pick = ({ name, phone, typeId, dirty, phoneChanged, offline, formError, country }: typeof once.result.current) => ({
    name,
    phone,
    typeId,
    dirty,
    phoneChanged,
    offline,
    formError,
    choice: country.choice,
    locked: country.locked,
  })
  expect(pick(twice.result.current)).toEqual(pick(once.result.current))
})

test('a different initial prop without a reset changes nothing', () => {
  const { result, rerender } = editedForm()
  const before = {
    name: result.current.name,
    phone: result.current.phone,
    typeId: result.current.typeId,
    dirty: result.current.dirty,
    phoneChanged: result.current.phoneChanged,
  }

  rerender({ initial: NEXT })

  expect(result.current).toMatchObject(before)
  act(() => {
    result.current.setName(PREFILL.name)
    result.current.setPhone(PREFILL.phone)
    result.current.setTypeId(PREFILL.typeId)
  })
  expect(result.current.dirty).toBe(false)
  expect(result.current.phoneChanged).toBe(false)
})
