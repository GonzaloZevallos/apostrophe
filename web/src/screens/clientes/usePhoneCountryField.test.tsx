/**
 * `usePhoneCountryField` at its hook seam: what `reseed` leaves the Selector showing, against the
 * served list and the device the tests stand in for.
 */

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deviceLanguages, deviceTimeZone } from '../../phone/device'
import { countryChoice, NO_CHOICE, OTHER_CHOICE, type PhoneCountryChoice } from '../../phone/types'
import { PHONE_COUNTRIES, stubFetchWithSettings } from '../stubFetchWithSettings'
import { usePhoneCountryField } from './usePhoneCountryField'

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {children}
    </QueryClientProvider>
  )
}

/** A phone typed with no country picked: the "+" decides, or detection does. */
const plain = (text: string) => ({ text, choice: NO_CHOICE })

async function loadedField(seed: { text: string; choice: PhoneCountryChoice } | null = null) {
  const hook = renderHook(() => usePhoneCountryField(seed), { wrapper })
  await waitFor(() => expect(hook.result.current.ready).toBe(true))
  return hook
}

beforeEach(() => {
  stubFetchWithSettings()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.mocked(deviceLanguages).mockReturnValue(['es-AR'])
  vi.mocked(deviceTimeZone).mockReturnValue('America/Argentina/Buenos_Aires')
})

describe('reseed with the list loaded', () => {
  it('shows the country of a "+" code and locks it', async () => {
    const { result } = await loadedField()

    act(() => result.current.reseed(plain('+598 99 123 456')))

    expect(result.current.choice).toEqual(countryChoice('UY'))
    expect(result.current.locked).toBe(true)
    expect(result.current.ready).toBe(true)
  })

  it.each(['+4915112345678', '+9'])('shows Other, locked, for the off-list or incomplete code %s', async (text) => {
    const { result } = await loadedField()

    act(() => result.current.reseed(plain(text)))

    expect(result.current.choice).toEqual(OTHER_CHOICE)
    expect(result.current.locked).toBe(true)
    expect(result.current.ready).toBe(true)
  })

  it.each(['', '099 123 456'])('shows the Detected country, unlocked, for %j', async (text) => {
    const { result } = await loadedField(plain('+598 99 123 456'))

    act(() => result.current.reseed(plain(text)))

    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(result.current.choice).toEqual(countryChoice('AR'))
    expect(result.current.locked).toBe(false)
    expect(result.current.requestCountry).toBe('AR')
  })

  it('shows Other when the device matches nothing on the list', async () => {
    vi.mocked(deviceLanguages).mockReturnValue(['de-DE'])
    vi.mocked(deviceTimeZone).mockReturnValue('Europe/Berlin')
    const { result } = await loadedField(plain('+598 99 123 456'))

    act(() => result.current.reseed(plain('099 123 456')))

    expect(result.current.choice).toEqual(OTHER_CHOICE)
    expect(result.current.locked).toBe(false)
    expect(result.current.requestCountry).toBeNull()
  })

  it('forgets a country picked by hand', async () => {
    const { result } = await loadedField()
    act(() => result.current.pick(countryChoice('CL')))
    expect(result.current.choice).toEqual(countryChoice('CL'))

    act(() => result.current.reseed(plain('099 123 456')))

    expect(result.current.choice).toEqual(countryChoice('AR'))
  })
})

describe('reseed with the list pending', () => {
  it('waits for the list, then shows the country of the "+" code, locked', async () => {
    let answer: (response: Response) => void = () => undefined
    vi.stubGlobal(
      'fetch',
      () => new Promise<Response>((resolve) => (answer = resolve)),
    )
    const { result } = renderHook(() => usePhoneCountryField(null), { wrapper })

    act(() => result.current.reseed(plain('+598 99 123 456')))
    expect(result.current.ready).toBe(false)

    await act(async () => {
      answer(
        new Response(JSON.stringify(PHONE_COUNTRIES), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
    })

    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(result.current.choice).toEqual(countryChoice('UY'))
    expect(result.current.locked).toBe(true)
  })
})

describe('countryTouched', () => {
  const NATIONAL = { text: '11 5555-0101', choice: countryChoice('AR') }

  it('is false before the list resolves', () => {
    vi.stubGlobal('fetch', () => new Promise<Response>(() => undefined))
    const { result } = renderHook(() => usePhoneCountryField(NATIONAL), { wrapper })

    expect(result.current.ready).toBe(false)
    expect(result.current.countryTouched).toBe(false)
  })

  it('opens on the seeded country, unlocked, over a device that detects Uruguay', async () => {
    vi.mocked(deviceLanguages).mockReturnValue(['es-UY'])
    vi.mocked(deviceTimeZone).mockReturnValue('America/Montevideo')
    const { result } = await loadedField(NATIONAL)

    expect(result.current.choice).toEqual(countryChoice('AR'))
    expect(result.current.locked).toBe(false)
    expect(result.current.requestCountry).toBe('AR')
    expect(result.current.countryTouched).toBe(false)
  })

  it('turns true when another country is picked, and false when the first is restored', async () => {
    const { result } = await loadedField(NATIONAL)

    act(() => result.current.pick(countryChoice('UY')))
    expect(result.current.countryTouched).toBe(true)

    act(() => result.current.pick(countryChoice('AR')))
    expect(result.current.countryTouched).toBe(false)
  })

  it('stays false for an unlisted "+" number, whose seeded country is Other (null)', async () => {
    const { result } = await loadedField(plain('+4915112345678'))

    expect(result.current.choice).toEqual(OTHER_CHOICE)
    expect(result.current.requestCountry).toBeNull()
    expect(result.current.countryTouched).toBe(false)
  })

  it('stays false for a "+" number, locked on its own country', async () => {
    const { result } = await loadedField(plain('+541155550101'))

    expect(result.current.choice).toEqual(countryChoice('AR'))
    expect(result.current.locked).toBe(true)
    expect(result.current.countryTouched).toBe(false)
  })

  it('reseeds with a national seed: its country, unlocked, kept over the detected one', async () => {
    vi.mocked(deviceLanguages).mockReturnValue(['es-UY'])
    vi.mocked(deviceTimeZone).mockReturnValue('America/Montevideo')
    const { result } = await loadedField()
    expect(result.current.choice).toEqual(countryChoice('UY'))

    act(() => result.current.reseed(NATIONAL))
    await waitFor(() => expect(result.current.ready).toBe(true))

    expect(result.current.choice).toEqual(countryChoice('AR'))
    expect(result.current.locked).toBe(false)
    expect(result.current.countryTouched).toBe(false)
  })
})
