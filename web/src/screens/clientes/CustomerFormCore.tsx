/**
 * The Customer form without a screen around it: the sheet, the fields, the save and the refusals
 * it maps, for the route screens (`ClienteForm`) and any sheet that hosts the form under its own
 * leave guard. It mounts no leave guard, no confirmation, no navigation, no flash and no toast:
 * what happens after a save, a gone record or a close is the caller's (`onSaved`, `onGone`,
 * `onClose`), and the caller reads `state.dirty` from `useCustomerFormState` to guard leaving.
 * It imports nothing from `ClienteForm`.
 *
 * A refusal maps to its field; a phone or name refusal never repeats what was typed (the field
 * keeps it and shows the fixed message next to it). The form never rewrites `''` to `null`:
 * that is the domain's job alone.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError, NetworkError, UNKNOWN_CODE } from '../../api/client'
import {
  type Customer,
  type CustomerIn,
  type CustomerPatchIn,
  editCustomer,
  registerCustomer,
} from '../../api/customers'
import { invalidateResource } from '../../api/keys'
import { useIsVipCustomers, usePricingSettingsPending } from '../../api/pricingSettings'
import { isGone, resolveOverride, type RefusalCode } from '../../api/refusals'
import { reportUnexpected } from '../../errorReports/report'
import { ERROR_GENERICO_MENSAJE } from '../../components/ErrorGenerico'
import Boton from '../../components/Boton'
import { LoadingWhile } from '../../components/Loading'
import Sheet, { SheetActions } from '../../components/Sheet'
import SinConexion from '../../components/SinConexion'
import { COMMON_TEXT } from '../../copy/common'
import { CUSTOMERS_TEXT } from '../../copy/customers'
import { GENERIC_REFUSAL_MESSAGE } from '../../copy/settings'
import CustomerFields from './CustomerFields'
import CustomerTypeField from './CustomerTypeField'
import type { CustomerFormState } from './useCustomerFormState'

export const NAME_REQUIRED = CUSTOMERS_TEXT.giveItAName
export const PHONE_INVALID = CUSTOMERS_TEXT.notAPhone
export const PHONE_NEEDS_COUNTRY_CODE = CUSTOMERS_TEXT.needsCountryCode
export const PHONE_TAKEN = CUSTOMERS_TEXT.phoneTaken
export const GENERIC_REFUSAL = GENERIC_REFUSAL_MESSAGE

const TYPE_NOT_FOUND = 'customer_type.not_found'

type Field = 'name' | 'phone' | 'form'

/** What one save sends: a new customer always carries its phone and country; an edit carries them only when the phone changed. */
type SaveBody = { kind: 'new'; body: CustomerIn } | { kind: 'edit'; body: CustomerPatchIn }

const FIELD_OVERRIDES: Partial<Record<RefusalCode, { field: Field; message: string }>> = {
  'customer.name_missing': { field: 'name', message: NAME_REQUIRED },
  'customer.name_too_long': { field: 'name', message: COMMON_TEXT.nameTooLong },
  'customer.phone_invalid': { field: 'phone', message: PHONE_INVALID },
  'customer.phone_needs_country_code': { field: 'phone', message: PHONE_NEEDS_COUNTRY_CODE },
  'customer.phone_taken': { field: 'phone', message: PHONE_TAKEN },
}

export interface CustomerFormCoreProps {
  mode: 'nuevo' | 'editar'
  customerId: string
  state: CustomerFormState
  /** The save went through (the customers list is already refreshed). */
  onSaved: (customer: Customer) => void
  /** An edit landed on a record that is gone (the customers list is already refreshed). */
  onGone: () => void
  onClose: () => void
  /** Called with true before the request goes and with false when it settles, whatever the outcome. */
  onSavingChange?: (saving: boolean) => void
  aside?: ReactNode
  computer: boolean
  /** The frame `Sheet` takes: the host's class on a computer, and whether that frame is a modal dialog. */
  computerClass: string
  computerDialog: boolean
}

export default function CustomerFormCore({
  mode,
  customerId,
  state,
  onSaved,
  onGone,
  onClose,
  onSavingChange,
  aside,
  computer,
  computerClass,
  computerDialog,
}: CustomerFormCoreProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const vipCustomers = useIsVipCustomers()
  const pricingPending = usePricingSettingsPending()
  const { name, phone, typeId, country } = state

  // A plain `useMutation`, so a 401 reaches the shared `MutationCache`'s
  // `onError` (`queryClient.ts`) and triggers the session boundary — clearing
  // the cache and navigating to Entrar — before this component's own `catch`
  // ever sees it. Saving directly with `await registerCustomer(...)` would
  // bypass that cache entirely (open review finding).
  const save = useMutation({
    mutationFn: (save: SaveBody) =>
      save.kind === 'new' ? registerCustomer(save.body) : editCustomer(customerId, save.body),
  })

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    state.clearRefusals()
    onSavingChange?.(true)
    try {
      // The type travels only while Customer types is on: with it off the server ignores it.
      const typeFields = vipCustomers ? { customer_type_id: typeId === '' ? null : Number(typeId) } : {}
      const phoneFields = { phone, phone_country: country.requestCountry }
      const saved = await save.mutateAsync(
        mode === 'nuevo'
          ? { kind: 'new', body: { name, ...phoneFields, ...typeFields } }
          : { kind: 'edit', body: { name, ...(state.phoneChanged ? phoneFields : {}), ...typeFields } },
      )
      invalidateResource(queryClient, 'customers')
      onSaved(saved)
    } catch (caught) {
      reportUnexpected(caught)
      if (caught instanceof ApiError && caught.status === 401) {
        // The session boundary already cleared the cache and is navigating
        // to Entrar (queryClient.ts's MutationCache.onError); nothing left
        // for this form to show.
        return
      }
      if (caught instanceof ApiError && caught.code === TYPE_NOT_FOUND) {
        // The type was deleted meanwhile: refresh the picker, drop the stale choice and say so.
        invalidateResource(queryClient, 'customerTypes')
        state.setTypeId('')
        state.setTypeError(CUSTOMERS_TEXT.typeNotFound)
        return
      }
      if (caught instanceof ApiError && mode === 'editar' && isGone(caught.code)) {
        invalidateResource(queryClient, 'customers')
        onGone()
        return
      }
      if (caught instanceof ApiError) {
        const override = resolveOverride(FIELD_OVERRIDES, caught.code)
        if (override !== undefined) {
          if (override.field === 'name') state.setNameError(override.message)
          else if (override.field === 'phone') {
            if (caught.code === 'customer.phone_invalid') state.setPhoneInvalid(true)
            else state.setPhoneError(override.message)
          } else state.setFormError(override.message)
        } else if (caught.code !== UNKNOWN_CODE) {
          state.setFormError(GENERIC_REFUSAL)
        } else {
          state.setFormError(ERROR_GENERICO_MENSAJE)
        }
      } else if (caught instanceof NetworkError) {
        state.setOffline(true)
      } else {
        state.setFormError(ERROR_GENERICO_MENSAJE)
      }
    } finally {
      onSavingChange?.(false)
    }
  }

  const title = mode === 'nuevo' ? COMMON_TEXT.newCustomer : COMMON_TEXT.editCustomer

  return (
    <Sheet
      computer={computer}
      computerClass={computerClass}
      computerDialog={computerDialog}
      label={title}
      touched={state.dirty}
      onClose={onClose}
      aside={aside}
    >
      {/* The customer type field is drawn only once the pricing settings say Clientes VIP is on. */}
      <LoadingWhile active={pricingPending} />
      <div className="encabezado-fila">
        <span className="encabezado__titulo">{title}</span>
        <Boton variant="icon" action="close" ariaLabel={COMMON_TEXT.close} onClick={onClose} />
      </div>
      <form className="formulario" onSubmit={onSubmit}>
        <CustomerFields
          value={{ name, phone }}
          onChange={(next) => {
            state.setName(next.name)
            state.setPhone(next.phone)
          }}
          nameError={state.nameError}
          phoneError={state.phoneError}
          phoneInvalid={state.phoneInvalid}
          country={country}
        />
        {vipCustomers && <CustomerTypeField value={typeId} onChange={state.setTypeId} error={state.typeError} />}
        <SheetActions>
          {state.formError !== null && (
            <span className="campo__error" role="alert">
              {state.formError}
            </span>
          )}
          {state.offline && <SinConexion />}
          <Boton textOnly="submit" type="submit" disabled={save.isPending || !country.ready}>
            {t('common:save')}
          </Boton>
        </SheetActions>
      </form>
    </Sheet>
  )
}
