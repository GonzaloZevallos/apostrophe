/**
 * `ThresholdForm`: sets a variety's low-stock warning (`PUT /stock/products/{id}/threshold`
 * with `{quantity}`), opened over its page. Like `RenameForm` it knows nothing of the router:
 * its host supplies the exits and learns whether something was typed. The field is a
 * `QuantityInput` in the Product's Unit: it reads the text through `parseQuantityInput` and
 * refuses what the Unit does not admit (empty, 0, too many decimals) in its own words, under
 * the field, before anything is sent. The server's `stock.threshold_invalid` is the only use of
 * the form-level message, shown in the Sheet's actions and only while the field shows no
 * refusal of its own. It clears on a keystroke that changes the text, never on a blur.
 *
 * Save is disabled only while this form's own PUT, or the Stock reread that PUT caused
 * (`quantity.too_many_decimals`), is in flight; Close is never disabled. `useIsFetching` is not
 * used: a global count would disable Save during unrelated fetches with no reason shown.
 */

import { type FormEvent, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError, NetworkError, UNKNOWN_CODE } from '../../api/client'
import { invalidateResource, keys } from '../../api/keys'
import { isGone, kindOf, resolveOverride } from '../../api/refusals'
import { setThreshold } from '../../api/stock'
import type { SuccessToast } from '../../components/AvisoExito'
import { ERROR_GENERICO_MENSAJE } from '../../components/ErrorGenerico'
import { QuantityInput } from '../../components/QuantityInput'
import SinConexion from '../../components/SinConexion'
import { quantityRefusal } from '../../copy/readers/quantityRefusal'
import { hundredthsOfWire } from '../../domain/stockUnit'
import type { Unit } from '../../domain/units'
import { reportUnexpected } from '../../errorReports/report'
import { parseQuantityInput, quantityFieldTextOf } from '../../format/quantity'
import { GENERIC_REFUSAL_MESSAGE } from '../Variedades'
import { THRESHOLD_OVERRIDES, THRESHOLD_SAVED, VARIETIES_TEXT } from '../../copy/varieties'
import Boton from '../../components/Boton'
import { SheetActions } from '../../components/Sheet'
import { COMMON_TEXT } from '../../copy/common'

const TOO_MANY_DECIMALS_CODE = 'quantity.too_many_decimals'

export interface ThresholdFormProps {
  varietyId: number
  /** The saved threshold from `GET /stock`; `null` when the warning is off. */
  threshold: number | null
  /** The Product's Unit, read by `unitOf` before this form opens. */
  unit: Unit
  onDone: (saved: SuccessToast) => void
  onCancel: () => void
  onDirtyChange: (dirty: boolean) => void
  onGone: () => void
}

export default function ThresholdForm({ varietyId, threshold, unit, onDone, onCancel, onDirtyChange, onGone }: ThresholdFormProps) {
  const queryClient = useQueryClient()
  // The saved figure, taken once when the form opens: a threshold that changes under an open form
  // never makes it dirty.
  const [saved] = useState(() => ({
    text: threshold === null ? '' : (quantityFieldTextOf(threshold) ?? ''),
    hundredths: threshold === null ? null : hundredthsOfWire(threshold),
  }))
  const [text, setText] = useState(saved.text)
  const [checked, setChecked] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [offline, setOffline] = useState(false)
  const [sending, setSending] = useState(false)

  const parse = parseQuantityInput(text, unit)
  const refusal = quantityRefusal(parse, unit, 'positive')
  const fieldRefusal = checked ? refusal : null

  const dirty = !(text === saved.text || (parse.kind === 'value' && saved.hundredths !== null && parse.value === saved.hundredths))
  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  function onTextChange(next: string, nextChecked: boolean): void {
    if (!nextChecked && next !== text) setError(null)
    setText(next)
    setChecked(nextChecked)
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError(null)
    setOffline(false)
    if (refusal !== null || parse.kind !== 'value') {
      setChecked(true)
      return
    }
    setSending(true)
    try {
      await setThreshold(varietyId, parse.value / 100)
      invalidateResource(queryClient, 'stock')
      onDone(THRESHOLD_SAVED)
    } catch (caught) {
      reportUnexpected(caught)
      if (caught instanceof ApiError && isGone(caught.code)) {
        invalidateResource(queryClient, 'stock')
        onGone()
      } else if (caught instanceof ApiError && caught.code === TOO_MANY_DECIMALS_CODE) {
        // The Unit may have changed under the form: read Stock again and let the field refuse in
        // the Unit it now has. Save stays disabled until the reread ends.
        invalidateResource(queryClient, 'stock')
        await queryClient.refetchQueries({ queryKey: keys.stock(), exact: true }, { cancelRefetch: false })
        setChecked(true)
      } else if (caught instanceof ApiError) {
        const message = resolveOverride(THRESHOLD_OVERRIDES, caught.code)
        if (message !== undefined) setError(message)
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
        <span className="gasto-form__titulo">{VARIETIES_TEXT.avisoDeStockBajo}</span>
        <span className="gasto-form__cerrar">
          <Boton variant="icon" action="close" ariaLabel={COMMON_TEXT.close} onClick={onCancel} />
        </span>
      </div>
      <form className="formulario" onSubmit={onSubmit}>
        <QuantityInput
          label={VARIETIES_TEXT.avisarConMenosDe}
          unit={unit}
          text={text}
          checked={checked}
          floor="positive"
          onTextChange={onTextChange}
        />
        <SheetActions>
          {offline && <SinConexion />}
          {error !== null && fieldRefusal === null && (
            <span className="campo__error" role="alert">
              {error}
            </span>
          )}
          <Boton textOnly="submit" type="submit" disabled={sending}>
            {VARIETIES_TEXT.guardaElAviso}
          </Boton>
        </SheetActions>
      </form>
    </div>
  )
}
