/**
 * `DateShippingNoteRow`: the Collect Sheet's one collapsed row for the date, the shipping and the
 * note (drawing `NuevaVentaCobrar`). `CollectSheet` mounts it on the phone and the computer, and
 * `NewSaleRegister` also on the computer; `NewSaleSheetHost` mounts both of those on `sale-new`.
 *
 * Collapsed, it shows its title and, joined with " · " and in this order, only what is not at its
 * default: the date as dd/mm when it is not the Business's today, "Shipping {amount}" when above 0,
 * "Note" when the Note is not blank (never its text). Expanded: the date, Shipping charged, Note.
 *
 * The date's `max` is `draft.today`, the very value `setDate` guards with. With `dateAsRow` (Collect) the
 * date is the shared `DateRow`, so the app draws its text and its focus: a value it does not accept is never
 * passed on, and the input goes back to the date when the field is left. Without it, it is a plain native
 * field: a refused value snaps back because the input stays controlled and `dateSet` refuses it.
 *
 * Optional props, all driven by the caller: `repriceNote` (the sentence only, no amounts) and
 * `noteLoading` fill one `role="status"` container that is always mounted, so it is the same node when
 * the row opens or closes and is empty with neither; it sits under the summary collapsed and under the
 * date control open. With `noteHold`, that container shares one grid cell with an invisible sizer drawn
 * beside it while the row is open or the date is not `openingDate`, so the sentence's lines are held
 * before it arrives and after it goes; the sizer draws its words from `data-sizer`, so it adds no text,
 * and without `noteHold` none of this is drawn. `shippingRefusal` is a `FieldRefusal`: under the shipping field when open (the
 * field's `aria-describedby` lists the refusal when it shows),
 * under the title and summary when collapsed. The body wrapper is always mounted so `aria-controls`
 * always resolves. Nothing here adds or multiplies money: the shipping amount shown is the one `parseShipping` read.
 */

import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Boton from '../../components/Boton'
import FieldRefusal from '../../components/FieldRefusal'
import Loading from '../../components/Loading'
import DateRow from '../../components/DateRow'
import MoneyInput from '../../components/MoneyInput'
import { SALES_TEXT } from '../../copy/sales'
import { formatDateShort } from '../../format/dates'
import { useMoney } from '../../format/moneyContext'
import { SALE_NOTE_MAX_LENGTH } from '../../sales/saleBody'
import { parseShipping } from '../../sales/shipping'
import type { SaleDraftApi } from '../../sales/useSaleDraft'

export interface DateShippingNoteRowProps {
  draft: SaleDraftApi
  /** The sentence that prices were updated for the chosen date; `null` or absent shows nothing. */
  repriceNote?: string | null
  /** True while the prices reload: the compact loading mark takes the note's place. */
  noteLoading?: boolean
  /** Keeps the note's place: the sentence to size it by and the date the sale had when Collect opened. */
  noteHold?: { sentence: string; openingDate: string } | null
  /** Why the shipping amount is refused, as words; `null` or absent shows nothing. */
  shippingRefusal?: string | null
  /** The row's title; absent shows `SALES_TEXT.dateShippingNoteTitle`. */
  title?: string
  /** True draws the date as the shared date row in place of a native field. */
  dateAsRow?: boolean
}

export default function DateShippingNoteRow({
  draft,
  repriceNote = null,
  noteLoading = false,
  noteHold = null,
  shippingRefusal = null,
  title = SALES_TEXT.dateShippingNoteTitle,
  dateAsRow = false,
}: DateShippingNoteRowProps) {
  const { t } = useTranslation()
  const money = useMoney()
  const [expanded, setExpanded] = useState(false)
  const bodyId = useId()
  const dateId = useId()
  const shippingId = useId()
  const noteId = useId()
  const refusalOpenId = useId()
  const refusalCollapsedId = useId()
  const { state } = draft

  const shipping = parseShipping(state.shipping, money.format)
  const parts: string[] = []
  if (state.date !== draft.today) parts.push(formatDateShort(state.date))
  if (shipping !== null && shipping > 0) parts.push(SALES_TEXT.dateShippingNoteSummaryShipping(money.money(shipping)))
  if (state.note.trim() !== '') parts.push(SALES_TEXT.dateShippingNoteSummaryNote)
  const summary = parts.join(' · ')
  const shippingDescription = shippingRefusal !== null ? refusalOpenId : undefined
  const note = (
    <div role="status">
      {noteLoading ? <Loading compacto /> : repriceNote !== null ? <span className="campo__ayuda">{repriceNote}</span> : null}
    </div>
  )

  return (
    <div>
      <Boton variant="row" ariaExpanded={expanded} ariaControls={bodyId} onClick={() => setExpanded(!expanded)}>
        <span>{title}</span>
        {summary !== '' && <span className="campo__ayuda">{summary}</span>}
      </Boton>
      <div id={bodyId} className={expanded ? 'cobro__fila-extra-cuerpo' : undefined}>
        {expanded &&
          (dateAsRow ? (
            <DateRow
              value={state.date}
              today={draft.today}
              label={t('common:date')}
              required
              max={draft.today}
              onChange={draft.setDate}
            />
          ) : (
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
                onChange={(event) => draft.setDate(event.target.value)}
              />
            </div>
          ))}
        {noteHold === null ? (
          note
        ) : (
          <div className="cobro__repreciado">
            {note}
            {(expanded || state.date !== noteHold.openingDate) && (
              // The span stays inline inside a plain block, as the sentence does in the status: same line box.
              <div>
                <span className="campo__ayuda text-sizer cobro__repreciado-medida" aria-hidden="true" data-sizer={noteHold.sentence} />
              </div>
            )}
          </div>
        )}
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
                aria-describedby={shippingDescription}
                onChange={draft.setShipping}
              />
            </div>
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
