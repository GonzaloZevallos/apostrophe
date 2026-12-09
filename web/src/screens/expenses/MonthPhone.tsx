/**
 * `MonthPhone`: what Expenses shows of a resolved month below 900 px (ADR 20261125): the summary
 * card (the month's total, a stacked bar of its categories and the legend) and the latest expenses.
 * Every figure comes from `summarize` and `shortText`: this file computes no percent, share or total.
 * The card is read-only. The bar's accessible name carries each category with its percent, so the
 * colours never carry the breakdown alone, and the legend names every category in words.
 */

import type { Expense, MonthlyView } from '../../api/expenses'
import { EXPENSES_TEXT } from '../../copy/expenses'
import { formatMonthLong } from '../../format/dates'
import { useMoney } from '../../format/moneyContext'
import { LatestSection, MonthTotal } from './MonthBody'
import { latestExpenses, summarize, type Segment } from './expensesSummary'
import { shortText } from './shortText'

export interface MonthPhoneProps {
  view: MonthlyView
  /** The month shown, `YYYY-MM`. */
  month: string
  today: string
  onEdit?: (expense: Expense) => void
}

function segmentClass(segment: Segment): string {
  return `gastos__segmento gastos__segmento--${segment.colorIndex === 'others' ? 'otros' : segment.colorIndex}`
}

export default function MonthPhone({ view, month, today, onEdit }: MonthPhoneProps) {
  const money = useMoney()
  const { total, segments } = summarize(view, money.format.decimals)
  const latest = latestExpenses(view)

  if (segments.length === 0) {
    return (
      <>
        <div className="gastos__resumen">
          <MonthTotal total={view.total} expenseCount={latest.length} categoryCount={view.categories.length} withCount={false} />
        </div>
        <LatestSection latest={latest} today={today} onEdit={onEdit} />
      </>
    )
  }

  const barName = EXPENSES_TEXT.barLabel(
    segments
      .map((segment) => EXPENSES_TEXT.barSegment(segment.name ?? EXPENSES_TEXT.others, segment.percent))
      .join(EXPENSES_TEXT.barSegmentSeparator),
  )

  return (
    <>
      <div className="gastos__tarjeta">
        <span className="rotulo">{EXPENSES_TEXT.youSpentIn(formatMonthLong(month))}</span>
        <span className="cifra-xl gastos__tarjeta-total">{money.money(total)}</span>
        <div className="gastos__segmentos" role="img" aria-label={barName}>
          {segments.map((segment) => (
            <span
              key={segment.key}
              className={segmentClass(segment)}
              style={{ flexGrow: segment.share, flexShrink: 0, flexBasis: 0, minWidth: 0 }}
            />
          ))}
        </div>
        <ul className="gastos__leyenda">
          {segments.map((segment) => (
            <li key={segment.key} className="gastos__leyenda-entrada">
              <span aria-hidden="true" className={`gastos__punto ${segmentClass(segment)}`} />
              <span className="gastos__leyenda-nombre">{segment.name ?? EXPENSES_TEXT.others}</span>
              <span className="gastos__leyenda-monto">{shortText(segment.short, money)}</span>
            </li>
          ))}
        </ul>
      </div>
      <LatestSection latest={latest} today={today} onEdit={onEdit} />
    </>
  )
}
