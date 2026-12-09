/**
 * `DateShippingNoteRow`: the Collect Sheet's one collapsed row for the date, the shipping and the
 * note (drawing `NuevaVentaCobrar`). Not routed: it is mounted only by `CollectSheet`.
 *
 * Collapsed, it shows its title and, joined with " · " and in this order, only what is not at its
 * default: the date as dd/mm when it is not the Business's today, "Shipping {amount}" when above 0,
 * "Note" when the Note is not blank (never its text). Expanded: the date, Shipping charged, Note.
 *
 * The date's `max` is `draft.today`, the very value `setDate` guards with; a refused value snaps
 * back because the input stays controlled and `dateSet` refuses it in the reducer. While
 * `datesAndShippingLocked` the date and the shipping are disabled and say why; the Note never is.
 *
 * Optional props, all driven by the caller: `repriceNote` (the sentence only, no amounts) and
 * `noteLoading` fill one `role="status"` container that is always mounted, so it is the same node when
 * the row opens or closes and is empty with neither; it sits under the summary collapsed and under the
 * date control open. `shippingRefusal` is a `FieldRefusal`: under the shipping field when open (the
 * field's `aria-describedby` lists exactly the visible lines: the locked reason, the refusal, or both),
 * under the title and summary when collapsed. The body wrapper is always mounted so `aria-controls`
 * always resolves. Nothing here adds or multiplies money: the shipping amount shown is the one `parseShipping` read.
 */

import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Boton from '../../components/Boton'
import FieldRefusal from '../../components/FieldRefusal'
import Loading from '../../components/Loading'
import MoneyInput from '../../components/MoneyInput'
import { SALES_TEXT } from '../../copy/sales'
import { formatDateShort } from '../../format/dates'
import { useMoney } from '../../format/moneyContext'
import { SALE_NOTE_MAX_LENGTH } from '../../sales/saleBody'
import { parseShipping } from '../../sales/shipping'
import type { SaleDraftApi } from '../../sales/useSaleDraft'

export interface DateShippingNoteRowProps {
  draft: SaleDraftApi
  /** True while the Sheet's price is fixed: the date and the shipping are shown, not editable. */
  datesAndShippingLocked: boolean
  /** The sentence that prices were updated for the chosen date; `null` or absent shows nothing. */
  repriceNote?: string | null
  /** True while the prices reload: the compact loading mark takes the note's place. */
  noteLoading?: boolean
  /** Why the shipping amount is refused, as words; `null` or absent shows nothing. */
  shippingRefusal?: string | null
}

export default function DateShippingNoteRow({
  draft,
  datesAndShippingLocked,
  repriceNote = null,
  noteLoading = false,
  shippingRefusal = null,
}: DateShippingNoteRowProps) {
  const { t } = useTranslation()
  const money = useMoney()
  const [expanded, setExpanded] = useState(false)
  const bodyId = useId()
  const dateId = useId()
  const shippingId = useId()
  const noteId = useId()
  const lockedId = useId()
  const refusalOpenId = useId()
  const refusalCollapsedId = useId()
  const { state } = draft

  const shipping = parseShipping(state.shipping, money.format)
  const parts: string[] = []
  if (state.date !== draft.today) parts.push(formatDateShort(state.date))
  if (shipping !== null && shipping > 0) parts.push(SALES_TEXT.dateShippingNoteSummaryShipping(money.money(shipping)))
  if (state.note.trim() !== '') parts.push(SALES_TEXT.dateShippingNoteSummaryNote)
  const summary = parts.join(' · ')
  const lockedDescription = datesAndShippingLocked ? lockedId : undefined
  const shippingDescription =
    [datesAndShippingLocked ? lockedId : undefined, shippingRefusal !== null ? refusalOpenId : undefined].filter(Boolean).join(' ') ||
    undefined

  return (
    <div>
      <Boton variant="row" ariaExpanded={expanded} ariaControls={bodyId} onClick={() => setExpanded(!expanded)}>
        <span>{SALES_TEXT.dateShippingNoteTitle}</span>
        {summary !== '' && <span className="campo__ayuda">{summary}</span>}
      </Boton>
      <div id={bodyId} className={expanded ? 'cobro__fila-extra-cuerpo' : undefined}>
        {expanded && (
          <div className="campo">
            <label htmlFor={dateId} className="campo__rotulo">
              {t('common:date')}
            </label>
            <input
              id={dateId}
              className="campo__input"
              type="date"
              required
              autoComplete="off"
              max={draft.today}
              value={state.date}
              disabled={datesAndShippingLocked}
              aria-describedby={lockedDescription}
              onChange={(event) => draft.setDate(event.target.value)}
            />
          </div>
        )}
        <div role="status">
          {noteLoading ? <Loading compacto /> : repriceNote !== null ? <span className="campo__ayuda">{repriceNote}</span> : null}
        </div>
        {!expanded && shippingRefusal !== null && <FieldRefusal id={refusalCollapsedId}>{shippingRefusal}</FieldRefusal>}
        {expanded && (
          <>
            <div className="campo">
              <label htmlFor={shippingId} className="campo__rotulo">
                {SALES_TEXT.shippingCharged}
              </label>
              <MoneyInput
                id={shippingId}
                className="campo__input"
                autoComplete="off"
                value={state.shipping}
                disabled={datesAndShippingLocked}
                aria-describedby={shippingDescription}
                onChange={draft.setShipping}
              />
            </div>
            {datesAndShippingLocked && (
              <span id={lockedId} className="campo__ayuda" data-copy="help">
                {SALES_TEXT.dateShippingLocked}
              </span>
            )}
            {shippingRefusal !== null && <FieldRefusal id={refusalOpenId}>{shippingRefusal}</FieldRefusal>}
            <div className="campo">
              <label htmlFor={noteId} className="campo__rotulo">
                {t('common:note')}
              </label>
              <input
                id={noteId}
                className="campo__input"
                type="text"
                autoComplete="off"
                maxLength={SALE_NOTE_MAX_LENGTH}
                value={state.note}
                onChange={(event) => draft.setNote(event.target.value)}
              />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
