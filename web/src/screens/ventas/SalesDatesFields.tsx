/**
 * `SalesDatesFields`: the From and To date fields that sit under the View field while Dates is the
 * active view (not mounted by any screen yet). It holds only the text being typed. A range is
 * reported only when both dates are real days and the start is not after the end (one day, From
 * equal to To, is valid); there is no confirm button. While the start is after the end it says so
 * and reports nothing, so the caller's last valid range stays applied. A blank or half-typed date
 * shows no message of its own and reports nothing. Neither field has a `min` or a `max`.
 */

import { useId, useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import FieldRefusal from '../../components/FieldRefusal'
import { isIsoDate, type DateRange } from '../../format/dates'
import { usableRange } from './salesView'
import './SalesDatesFields.css'

export interface SalesDatesFieldsProps {
  /** The range the fields open on. Read once: remount (a `key`) to open on another. */
  initial: DateRange
  /** Called only with a valid range. */
  onRange: (range: DateRange) => void
}

export default function SalesDatesFields({ initial, onRange }: SalesDatesFieldsProps) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<DateRange>(initial)
  const refusalId = useId()

  const bothReal = isIsoDate(draft.start) && isIsoDate(draft.end)
  const inverted = bothReal && !usableRange(draft)

  const edit = (side: keyof DateRange) => (event: ChangeEvent<HTMLInputElement>) => {
    const next = { ...draft, [side]: event.target.value }
    setDraft(next)
    if (isIsoDate(next.start) && isIsoDate(next.end) && usableRange(next)) onRange(next)
  }

  const field = (side: keyof DateRange, caption: string) => (
    <label className="campo">
      <span className="campo__rotulo">{caption}</span>
      <input
        className="campo__input sales-dates__input"
        type="date"
        autoComplete="off"
        value={draft[side]}
        aria-describedby={inverted ? refusalId : undefined}
        aria-invalid={inverted || undefined}
        onChange={edit(side)}
      />
    </label>
  )

  return (
    <div className="sales-dates" role="group" aria-label={t('sales:dates.groupAccessibleName')}>
      <div className="sales-dates__fields">
        {field('start', t('sales:dates.from'))}
        {field('end', t('sales:dates.to'))}
      </div>
      {inverted && <FieldRefusal id={refusalId}>{t('sales:dates.startAfterEnd')}</FieldRefusal>}
    </div>
  )
}
