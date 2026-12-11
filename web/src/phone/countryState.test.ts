import { describe, expect, it } from 'vitest'
import {
  choiceId,
  choiceOfId,
  countryReducer,
  INITIAL_COUNTRY_STATE,
  OTHER_ID,
  toRequestCountry,
  type CountryAction,
  type CountryState,
} from './countryState.ts'
import { SERVED } from './served.fixture.ts'
import { countryChoice, NO_CHOICE, OTHER_CHOICE } from './types.ts'

function run(...actions: CountryAction[]): CountryState {
  return actions.reduce(countryReducer, INITIAL_COUNTRY_STATE)
}
const typed = (text: string): CountryAction => ({ type: 'typed', text, listed: SERVED })
const resolved = (detected: string | null): CountryAction => ({ type: 'listResolved', detected, listed: SERVED })

describe('the Phone country reducer', () => {
  it('follows the "+" while typing and keeps the country when the "+" is deleted', () => {
    const state = run(resolved('AR'), typed('+598 99'), typed('598 99'))

    expect(state.choice).toEqual(countryChoice('UY'))
    expect(countryReducer(state, { type: 'picked', choice: countryChoice('AR') }).choice).toEqual(countryChoice('AR'))
  })

  it('ignores a pick while the text has a "+"', () => {
    const state = run(typed('+598 99'))

    expect(countryReducer(state, { type: 'picked', choice: countryChoice('AR') })).toBe(state)
  })

  it('fills the choice with the detected country once, when nothing was picked', () => {
    expect(run(resolved('UY')).choice).toEqual(countryChoice('UY'))
    expect(run(resolved(null)).choice).toEqual(OTHER_CHOICE)
  })

  it('does nothing when detection arrives late over a typed "+"', () => {
    const state = run(typed('+598 99'), resolved('AR'))

    expect(state.choice).toEqual(countryChoice('UY'))
    expect(state.detectionDone).toBe(true)
  })

  it('does not overwrite a pick, nor detect again after a list reload', () => {
    const picked = run({ type: 'picked', choice: countryChoice('CL') }, resolved('UY'))
    expect(picked.choice).toEqual(countryChoice('CL'))

    const reloaded = run(resolved('UY'), { type: 'picked', choice: OTHER_CHOICE }, resolved('AR'))
    expect(reloaded.choice).toEqual(OTHER_CHOICE)
  })

  it('reads a "+" typed before the list arrived once it does', () => {
    const early = countryReducer(INITIAL_COUNTRY_STATE, { type: 'typed', text: '+598 99', listed: [] })
    expect(early.choice).toEqual(OTHER_CHOICE)

    expect(countryReducer(early, resolved('AR')).choice).toEqual(countryChoice('UY'))
  })

  it('seeds a stored number on its own country, and one without a "+" as a new customer', () => {
    const stored = run({ type: 'seeded', text: '+59899123456' }, resolved('AR'))
    expect(stored).toMatchObject({ text: '+59899123456', choice: countryChoice('UY'), detectionDone: true })

    const unlisted = run({ type: 'seeded', text: '+4915112345678' }, resolved('AR'))
    expect(unlisted.choice).toEqual(OTHER_CHOICE)

    const none = run({ type: 'seeded', text: '' }, resolved('UY'))
    expect(none.choice).toEqual(countryChoice('UY'))
  })

  it('seeds with no choice and detection pending, whatever came before', () => {
    const before = run(resolved('UY'), { type: 'picked', choice: countryChoice('CL') })

    expect(countryReducer(before, { type: 'seeded', text: '099 123 456' })).toEqual({
      text: '099 123 456',
      choice: NO_CHOICE,
      detectionDone: false,
    })
  })

  it('drops a country picked by hand when seeded again, and detects again', () => {
    const state = run(
      resolved('UY'),
      { type: 'picked', choice: countryChoice('CL') },
      { type: 'seeded', text: '099 123 456' },
      resolved('AR'),
    )

    expect(state.choice).toEqual(countryChoice('AR'))
  })
})

describe('the request country', () => {
  it('sends the shown code, and null only for Other (or nothing chosen)', () => {
    expect(toRequestCountry(countryChoice('UY'))).toBe('UY')
    expect(toRequestCountry(OTHER_CHOICE)).toBeNull()
    expect(toRequestCountry(NO_CHOICE)).toBeNull()
  })

  it('maps a choice to the Selector id and back, Other being "other"', () => {
    expect(OTHER_ID).toBe('other')
    expect(choiceId(OTHER_CHOICE)).toBe('other')
    expect(choiceId(NO_CHOICE)).toBeNull()
    expect(choiceId(countryChoice('UY'))).toBe('UY')
    expect(choiceOfId('other')).toEqual(OTHER_CHOICE)
    expect(choiceOfId('UY')).toEqual(countryChoice('UY'))
  })
})

describe('the country the form opened on (seededRequest)', () => {
  const seededAr = (text: string): CountryAction => ({ type: 'seeded', text, choice: countryChoice('AR') })

  it('stays undefined until the list resolves, and after a seed', () => {
    expect(INITIAL_COUNTRY_STATE.seededRequest).toBeUndefined()
    expect(run(seededAr('11 5555-0101')).seededRequest).toBeUndefined()
    expect(run(resolved('UY'), { type: 'seeded', text: '' }).seededRequest).toBeUndefined()
  })

  it('(a) a national seed keeps its country over a detected one and captures it', () => {
    const state = run(seededAr('11 5555-0101'), resolved('UY'))

    expect(state.choice).toEqual(countryChoice('AR'))
    expect(state.seededRequest).toBe('AR')
  })

  it('(b) a "+" number without the mobile nine captures its country', () => {
    expect(run({ type: 'seeded', text: '+541155550101' }, resolved('UY')).seededRequest).toBe('AR')
  })

  it('(c) an unlisted "+" number captures null, not undefined', () => {
    const state = run({ type: 'seeded', text: '+4915112345678' }, resolved('UY'))

    expect(state.seededRequest).toBeNull()
  })

  it('captures the detected country for a blank seed, and Other as null', () => {
    expect(run({ type: 'seeded', text: '' }, resolved('UY')).seededRequest).toBe('UY')
    expect(run({ type: 'seeded', text: '' }, resolved(null)).seededRequest).toBeNull()
  })

  it('captures the "+" typed before the list, read against the list', () => {
    expect(run(typed('+598 99 123 456'), resolved('AR')).seededRequest).toBe('UY')
  })

  it('never recomputes it: typing, picking or a second resolve leave it', () => {
    const state = run(seededAr('11 5555-0101'), resolved('UY'))

    expect(countryReducer(state, typed('11 5555-0101'))).toEqual(state)
    expect(countryReducer(state, typed('11 5555-0101')).seededRequest).toBe('AR')
    expect(countryReducer(state, { type: 'picked', choice: countryChoice('UY') }).seededRequest).toBe('AR')
    expect(countryReducer(state, resolved('CL')).seededRequest).toBe('AR')
  })
})
