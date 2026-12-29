/**
 * `RenameForm`: the "Edit product" form (`PATCH /api/products/{id}`): the name and the Unit the
 * Product is sold by, under one Save (`docs/product/product-unit.md`). Like `ExpenseForm` it
 * knows nothing of the router: its host supplies the exits (`onDone`, `onCancel`) and learns
 * whether something was changed (`onDirtyChange`), so the host alone decides how leaving
 * works. A refusal shows under its own field and keeps what was typed and picked. The Unit
 * and its lock are read once, when the form opens: a later refetch never swaps the options.
 */

import { type FormEvent, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError, NetworkError, UNKNOWN_CODE, patch } from '../../api/client'
import { invalidateProductUnit, invalidateResource } from '../../api/keys'
import {
  NAME_ARCHIVED_MESSAGE,
  isGone,
  kindOf,
  resolveOverride,
  type RefusalCode,
} from '../../api/refusals'
import type { SuccessToast } from '../../components/AvisoExito'
import { ERROR_GENERICO_MENSAJE } from '../../components/ErrorGenerico'
import SinConexion from '../../components/SinConexion'
import Boton from '../../components/Boton'
import { SheetActions } from '../../components/Sheet'
import { UNITS } from '../../components/fixedSets'
import SegmentedChoice from '../../components/SegmentedChoice'
import type { VarietyDetail } from '../../api/varieties'
import { isUnit, type Unit } from '../../domain/units'
import { UNIT_TEXT } from '../../copy/units'
import { GENERIC_REFUSAL_MESSAGE, type Variety } from '../Variedades'
import { VARIETIES_TEXT } from '../../copy/varieties'
import { COMMON_TEXT } from '../../copy/common'
import { useTranslation } from 'react-i18next'
import { messageText, type Refusal } from '../../i18n/refusalKeys'
import { reportUnexpected } from '../../errorReports/report'

const RENAME_OVERRIDES: Partial<Record<RefusalCode, Refusal | string>> = {
  'variety.name_taken': VARIETIES_TEXT.yaExisteUnaVariedad,
  'variety.name_archived': NAME_ARCHIVED_MESSAGE,
  'variety.name_invalid': VARIETIES_TEXT.poneleUnNombreA,
}

/** The fit refusal's `field`: the saved quantity that has more decimals than the picked Unit takes. */
const FIT_REFUSALS: Readonly<Record<string, 'products:edit.refusal.bulkMinimum' | 'products:edit.refusal.warnBelow'>> = {
  bulk_minimum: 'products:edit.refusal.bulkMinimum',
  low_stock_threshold: 'products:edit.refusal.warnBelow',
}

export interface RenameFormProps {
  variety: Pick<Variety, 'id' | 'name' | 'unit'> & Pick<VarietyDetail, 'unit_locked'>
  /** Whether the Product has a Price entry of any date. */
  hasPrices: boolean
  onDone: (saved: SuccessToast) => void
  onCancel: () => void
  onDirtyChange: (dirty: boolean) => void
  onGone: () => void
}

export default function RenameForm({ variety, hasPrices, onDone, onCancel, onDirtyChange, onGone }: RenameFormProps) {
  const queryClient = useQueryClient()
  const { t } = useTranslation()
  const [name, setName] = useState(variety.name)
  const [error, setError] = useState<string | null>(null)
  // `null` is a Unit the front does not know: no option is checked and none is assumed.
  const [saved] = useState(() => ({ unit: isUnit(variety.unit) ? variety.unit : null, locked: variety.unit_locked }))
  const [unit, setUnit] = useState<Unit | null>(saved.unit)
  const [unitError, setUnitError] = useState<string | null>(null)
  const [offline, setOffline] = useState(false)
  const [sending, setSending] = useState(false)

  const unitChanged = unit !== saved.unit
  const dirty = name !== variety.name || unitChanged
  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError(null)
    setUnitError(null)
    setOffline(false)
    setSending(true)
    try {
      await patch<Variety>(`/api/products/${variety.id}`, unitChanged ? { name, unit } : { name })
      if (unitChanged) invalidateProductUnit(queryClient)
      else invalidateResource(queryClient, 'varieties')
      onDone(VARIETIES_TEXT.variedadGuardada)
    } catch (caught) {
      reportUnexpected(caught)
      if (caught instanceof ApiError && isGone(caught.code)) {
        invalidateResource(queryClient, 'varieties')
        onGone()
      } else if (caught instanceof ApiError && caught.code === 'product.unit_locked') {
        // Stale for the next opening; nothing is read again under the open form.
        invalidateResource(queryClient, 'varieties', { refetchType: 'none' })
        setUnitError(t('products:edit.refusal.unitLocked'))
      } else if (caught instanceof ApiError && caught.code === 'quantity.too_many_decimals') {
        const { field } = caught.fields
        const key = typeof field === 'string' && Object.hasOwn(FIT_REFUSALS, field) ? FIT_REFUSALS[field] : undefined
        setUnitError(key === undefined ? GENERIC_REFUSAL_MESSAGE : t(key))
      } else if (caught instanceof ApiError) {
        const message = resolveOverride(RENAME_OVERRIDES, caught.code)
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
    <div className="gasto-form">
      <div className="gasto-form__cabecera">
        <span className="gasto-form__titulo">{t('products:edit.title')}</span>
        <span className="gasto-form__cerrar">
          <Boton variant="icon" action="close" ariaLabel={COMMON_TEXT.close} onClick={onCancel} />
        </span>
      </div>
      <form className="formulario" onSubmit={onSubmit}>
        <label className="campo">
          <span className="campo__rotulo">{COMMON_TEXT.name}</span>
          <input
            className="campo__input"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
          {error !== null && (
            <span className="campo__error" role="alert">
              {error}
            </span>
          )}
        </label>
        <div className="campo">
          <span className="campo__rotulo">{t('products:edit.soldBy')}</span>
          {saved.locked ? (
            <>
              {saved.unit !== null && <span className="campo__valor">{UNIT_TEXT[saved.unit].name()}</span>}
              <span className="campo__ayuda" data-copy="help">
                {t('products:edit.locked')}
              </span>
            </>
          ) : (
            <div className="unidades-venta">
              <SegmentedChoice options={UNITS} value={unit} onChange={setUnit} ariaLabel={t('products:edit.soldBy')} />
            </div>
          )}
          {hasPrices && unit !== null && unitChanged && (
            <span className="campo__ayuda" data-copy="help">
              {t('products:edit.savedPrices', { name: UNIT_TEXT[unit].abbr() })}
            </span>
          )}
          {unitError !== null && (
            <span className="campo__error" role="alert">
              {unitError}
            </span>
          )}
        </div>
        <SheetActions>
          {offline && <SinConexion />}
          <Boton textOnly="submit" type="submit" disabled={sending}>
            {COMMON_TEXT.save}
          </Boton>
        </SheetActions>
      </form>
    </div>
  )
}
