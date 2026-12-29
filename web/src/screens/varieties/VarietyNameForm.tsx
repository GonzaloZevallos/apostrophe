/**
 * `VarietyNameForm`: the "New product" form (`POST /api/products`): the name and the Unit the
 * Product is sold by, which starts on "Unit" (`docs/product/product-unit.md`). Its only host is
 * `VarietyNew`. It knows nothing of the router: its host decides what follows a save
 * (`onSaved`, with the new variety's id and name) and learns whether something was typed or
 * picked (`onDirtyChange`). A refusal shows under the name and keeps both. In a sheet (`sheet`) the connection notice and the save are the pinned
 * actions, the form's last child; elsewhere they render as they always did.
 */

import { type FormEvent, Fragment, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError, NetworkError, UNKNOWN_CODE, post } from '../../api/client'
import { invalidateResource } from '../../api/keys'
import { kindOf, resolveOverride } from '../../api/refusals'
import { ERROR_GENERICO_MENSAJE } from '../../components/ErrorGenerico'
import SinConexion from '../../components/SinConexion'
import Boton from '../../components/Boton'
import { SheetActions } from '../../components/Sheet'
import { UNITS } from '../../components/fixedSets'
import SegmentedChoice from '../../components/SegmentedChoice'
import type { Unit } from '../../domain/units'
import { GENERIC_REFUSAL_MESSAGE, type Variety } from '../Variedades'
import { VARIETY_NAME_HELP, VARIETIES_TEXT } from '../../copy/varieties'
import { SAVE_OVERRIDES } from './varietyForms'
import { COMMON_TEXT } from '../../copy/common'
import { useTranslation } from 'react-i18next'
import { messageText } from '../../i18n/refusalKeys'
import { reportUnexpected } from '../../errorReports/report'

export interface VarietyNameFormProps {
  onSaved: (saved: Pick<Variety, 'id' | 'name'>) => void
  onDirtyChange: (dirty: boolean) => void
  /** True when a `Sheet` draws the form: its connection notice and main action are the pinned actions. */
  sheet?: boolean
}

export default function VarietyNameForm({ onSaved, onDirtyChange, sheet = false }: VarietyNameFormProps) {
  const Actions = sheet ? SheetActions : Fragment
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [unit, setUnit] = useState<Unit>('unit')
  const [error, setError] = useState<string | null>(null)
  const [offline, setOffline] = useState(false)
  const [sending, setSending] = useState(false)

  const dirty = name !== '' || unit !== 'unit'
  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError(null)
    setOffline(false)
    setSending(true)
    try {
      const saved = await post<Variety>('/api/products', { name, unit })
      invalidateResource(queryClient, 'varieties')
      onSaved({ id: saved.id, name: saved.name })
    } catch (caught) {
      reportUnexpected(caught)
      if (caught instanceof ApiError) {
        const message = resolveOverride(SAVE_OVERRIDES, caught.code)
        if (message !== undefined) setError(messageText(t, message))
        else if (caught.code !== UNKNOWN_CODE && kindOf(caught.code) === 'refusal') setError(GENERIC_REFUSAL_MESSAGE)
        else setError(ERROR_GENERICO_MENSAJE)
      } else if (caught instanceof NetworkError) {
        setOffline(true)
      } else {
        setError(ERROR_GENERICO_MENSAJE)
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <form className="formulario" onSubmit={onSubmit}>
      <label className="campo">
        <span className="campo__rotulo">{COMMON_TEXT.name}</span>
        <input
          className="campo__input"
          type="text"
          placeholder={VARIETIES_TEXT.nombreDeLaVariedad}
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />
        <span className="campo__ayuda" data-copy="help">{VARIETY_NAME_HELP}</span>
        {error !== null && (
          <span className="campo__error" role="alert">
            {error}
          </span>
        )}
      </label>
      <div className="campo">
        <span className="campo__rotulo">{t('products:edit.soldBy')}</span>
        <div className="unidades-venta">
          <SegmentedChoice options={UNITS} value={unit} onChange={setUnit} ariaLabel={t('products:edit.soldBy')} />
        </div>
      </div>
      <Actions>
        {offline && <SinConexion />}
        <Boton textOnly="submit" type="submit" disabled={sending}>
          {VARIETIES_TEXT.agregaLaVariedad}
        </Boton>
      </Actions>
    </form>
  )
}
