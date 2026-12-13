/**
 * The state of the Customer form, apart from what the form does with it: the three values, the
 * Phone country field, the refusals of the last save, and what is derived from them while
 * rendering. `dirty` and `phoneChanged` are read against a baseline held in this hook's state,
 * never pushed through a callback, so the screen that owns the leave guard reads them from here
 * and this hook stays guard-free. The baseline is seeded once from `initial`: the prop is ignored
 * after mount, and only `reset` moves the baseline.
 *
 * `reset` and the phone field's `reseed` change identity on every render: a caller must not put
 * them, unwrapped, in an effect's dependency array.
 */

import { useState } from 'react'
import { usePhoneCountryField, type PhoneCountryField } from './usePhoneCountryField'

export type CustomerFormInitial = { name: string; phone: string; typeId: string }

export interface CustomerFormState {
  name: string
  setName: (name: string) => void
  phone: string
  setPhone: (phone: string) => void
  typeId: string
  setTypeId: (typeId: string) => void
  country: PhoneCountryField
  nameError: string | null
  setNameError: (message: string | null) => void
  phoneError: string | null
  setPhoneError: (message: string | null) => void
  phoneInvalid: boolean
  setPhoneInvalid: (invalid: boolean) => void
  typeError: string | null
  setTypeError: (message: string | null) => void
  formError: string | null
  setFormError: (message: string | null) => void
  offline: boolean
  setOffline: (offline: boolean) => void
  clearRefusals: () => void
  /** Start over from these values: they become the baseline, the refusals clear, the phone country is seeded again. */
  reset: (next: CustomerFormInitial) => void
  /** Any value differs from the prefill. */
  dirty: boolean
  /** The phone differs from the prefill: an edit sends it (and its country) only then. */
  phoneChanged: boolean
}

export function useCustomerFormState(initial: CustomerFormInitial): CustomerFormState {
  const [baseline, setBaseline] = useState(initial)
  const [name, setName] = useState(initial.name)
  const [phone, setPhone] = useState(initial.phone)
  const country = usePhoneCountryField(initial.phone === '' ? null : initial.phone)
  const [typeId, setTypeId] = useState(initial.typeId)
  const [nameError, setNameError] = useState<string | null>(null)
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const [phoneInvalid, setPhoneInvalid] = useState(false)
  const [typeError, setTypeError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [offline, setOffline] = useState(false)

  function clearRefusals(): void {
    setNameError(null)
    setPhoneError(null)
    setPhoneInvalid(false)
    setTypeError(null)
    setFormError(null)
    setOffline(false)
  }

  function reset(next: CustomerFormInitial): void {
    setBaseline(next)
    setName(next.name)
    setPhone(next.phone)
    setTypeId(next.typeId)
    clearRefusals()
    country.reseed(next.phone)
  }

  const phoneChanged = phone !== baseline.phone
  const dirty = name !== baseline.name || phoneChanged || typeId !== baseline.typeId

  return {
    name,
    setName,
    phone,
    setPhone,
    typeId,
    setTypeId,
    country,
    nameError,
    setNameError,
    phoneError,
    setPhoneError,
    phoneInvalid,
    setPhoneInvalid,
    typeError,
    setTypeError,
    formError,
    setFormError,
    offline,
    setOffline,
    clearRefusals,
    reset,
    dirty,
    phoneChanged,
  }
}
