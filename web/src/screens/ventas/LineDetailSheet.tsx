/**
 * `LineDetailSheet`: the detail of one line of the sale in progress, drawn inside the shared `Sheet`
 * (`docs/product/sale-in-progress.md`, "Detalle de línea"). It takes its line, title, Money format and
 * callbacks as props and is mounted by whoever opens it: it reads no draft, no Sheet stack and no router,
 * adds no Escape listener and does no money arithmetic.
 *
 * - The buffer starts from the line once, on mount. Every write goes through `lineBufferWith`, and the
 *   Sheet is touched while `saleLines.lineEditChanged` says the buffer differs from the line.
 * - The two refusals are computed apart. The quantity's text is `lineQuantityOf`'s (read in the Product's
 *   Unit) and renders only while `quantityTouched` is set: a blur of the field or Done sets it, every
 *   change of the field clears it, so a half-typed "0," never flashes a refusal. The Special price's
 *   (`giftAndSpecialOf`) shows live. `saleLines.lineEditOf` is the only gate for Done.
 * - Done is never disabled: with any refusal it sets the flag, hands nothing and keeps the Sheet open.
 *   Otherwise it hands the confirmed edit (`null` when nothing changed). Remove line hands nothing;
 *   whichever settles first wins, so a second tap fires nothing.
 * - `leaving` is set by a press (capture phase) on Close, Remove line or Done, which come before the
 *   field's blur: that blur then skips the flag, so the refusal does not appear and move the button
 *   under the finger. It is reset on the field's change and focus, in `settle` and in Done. Known and
 *   accepted: tabbing from the field to Remove line shows the refusal and moves the button; focus moves
 *   with it.
 * - `quantityTouched` starts as the line's `quantityChecked`, so the detail shows the refusal on open exactly
 *   when the row's `QuantityField` does.
 */

import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Boton from '../../components/Boton'
import FieldRefusal from '../../components/FieldRefusal'
import MoneyInput from '../../components/MoneyInput'
import OpcionInterruptor from '../../components/OpcionInterruptor'
import Sheet, { SheetActions } from '../../components/Sheet'
import { SALES_TEXT } from '../../copy/sales'
import type { Unit } from '../../domain/units'
import type { MoneyFormat } from '../../format/money'
import { useMoney } from '../../format/moneyContext'
import { inputModeFor } from '../../format/quantity'
import { type DraftLine, type LineBuffer, lineBufferOf, lineBufferWith } from '../../sales/saleDraft'
import * as saleLines from '../../sales/saleLines'

export interface LineDetailSheetProps {
  line: DraftLine
  /** The Product's name, or the shared "no longer available" text. */
  title: string
  /** The Unit of the line's Product, or `null` when the Product is gone: never a default Unit. */
  unit: Unit | null
  format: MoneyFormat
  /** The confirmed edit, or `null` when the buffer equals the line. At most once per mount. */
  onDone: (edit: saleLines.LineEdit | null) => void
  /** At most once per mount. */
  onRemove: () => void
  onClose: () => void
  /** The Sheet frame, passed straight to `Sheet`. */
  computer: boolean
  computerClass: string
  computerDialog: boolean
}

export default function LineDetailSheet({
  line,
  title,
  unit,
  format,
  onDone,
  onRemove,
  onClose,
  computer,
  computerClass,
  computerDialog,
}: LineDetailSheetProps) {
  const { t } = useTranslation()
  const money = useMoney()
  const titleId = useId()
  const quantityId = useId()
  const specialId = useId()
  const quantityRefusalId = useId()
  const specialRefusalId = useId()
  const [buffer, setBuffer] = useState<LineBuffer>(() => lineBufferOf(line, format))
  const [quantityTouched, setQuantityTouched] = useState(() => line.quantityChecked)
  const settled = useRef(false)
  const leaving = useRef(false)
  const result = saleLines.lineEditOf(buffer, unit, format)
  const changed = saleLines.lineEditChanged(line, buffer, unit, format)
  const quantity = saleLines.lineQuantityOf(buffer, unit)
  const quantityRefusal = quantityTouched && !quantity.ok ? quantity.refusal : null
  const special = saleLines.giftAndSpecialOf(buffer, format)
  const specialRefused = !special.ok && special.refusal.kind === 'specialZero'
  const specialRefusal = specialRefused ? SALES_TEXT.specialPriceAboveZero(money.attached(0)) : null

  function settle(act: () => void): void {
    if (settled.current) return
    settled.current = true
    leaving.current = false
    act()
  }

  function done(): void {
    leaving.current = false
    if (!result.ok) {
      setQuantityTouched(true)
      return
    }
    const { edit } = result
    settle(() => onDone(changed ? edit : null))
  }

  function leave(): void {
    leaving.current = true
  }

  return (
    <Sheet
      computer={computer}
      computerClass={computerClass}
      computerDialog={computerDialog}
      titleId={titleId}
      touched={changed}
      onClose={onClose}
    >
      <div className="encabezado-fila">
        <span id={titleId} className="panel__titulo">
          {title}
        </span>
        <span className="linea-detalle__salida" onPointerDownCapture={leave}>
          <Boton variant="icon" action="close" ariaLabel={t('common:close')} onClick={onClose} />
        </span>
      </div>
      <div className="campo">
        <label htmlFor={quantityId} className="campo__rotulo">
          {SALES_TEXT.lineQuantityLabel}
        </label>
        <input
          id={quantityId}
          className="campo__input"
          type="text"
          inputMode={inputModeFor(unit)}
          autoComplete="off"
          aria-invalid={quantityRefusal !== null ? true : undefined}
          aria-describedby={quantityRefusal !== null ? quantityRefusalId : undefined}
          value={buffer.quantityText}
          onChange={(event) => {
            leaving.current = false
            setQuantityTouched(false)
            setBuffer(lineBufferWith(buffer, { quantityText: event.target.value }))
          }}
          onFocus={() => {
            leaving.current = false
          }}
          onBlur={() => {
            if (!leaving.current) setQuantityTouched(true)
          }}
        />
        {quantityRefusal !== null && <FieldRefusal id={quantityRefusalId}>{quantityRefusal}</FieldRefusal>}
      </div>
      <OpcionInterruptor
        label={SALES_TEXT.gift}
        checked={buffer.gift}
        disabled={buffer.specialText.trim() !== ''}
        onChange={(gift) => setBuffer(lineBufferWith(buffer, { gift }))}
      />
      <div className="campo">
        <label htmlFor={specialId} className="campo__rotulo">
          {SALES_TEXT.specialPrice}
        </label>
        <MoneyInput
          id={specialId}
          className="campo__input"
          type="text"
          autoComplete="off"
          aria-invalid={specialRefused ? true : undefined}
          aria-describedby={specialRefused ? specialRefusalId : undefined}
          value={buffer.specialText}
          disabled={buffer.gift}
          onChange={(specialText) => setBuffer(lineBufferWith(buffer, { specialText }))}
        />
        {specialRefusal !== null && <FieldRefusal id={specialRefusalId}>{specialRefusal}</FieldRefusal>}
      </div>
      <span className="linea-detalle__salida" onPointerDownCapture={leave}>
        <Boton variant="critical" icon="tacho" onClick={() => settle(onRemove)}>
          {SALES_TEXT.removeLineButton}
        </Boton>
      </span>
      <SheetActions>
        <span className="linea-detalle__salida" onPointerDownCapture={leave}>
          <Boton textOnly="submit" type="submit" onClick={done}>
            {SALES_TEXT.lineDetailDone}
          </Boton>
        </span>
      </SheetActions>
    </Sheet>
  )
}
