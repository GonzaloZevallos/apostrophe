/**
 * `SalesViewSelector`: the Sales tab's "View" field (not mounted by any screen yet), a wrapper over
 * the shared `Selector` with the five views as a built-in Growable set (never in `fixedSets.ts`).
 * It reports the chosen view with its `date_from` and `date_to`, every range built from the `today`
 * it is given and never from the browser's clock. It draws what it is given and derives nothing:
 * `count` and `sums` (from `salesSums`) arrive by props, and it never reads the API. Until a count
 * is given the field holds the view name alone; a line with no `sums` shows no total.
 *
 * `onChange` is called only from a pick, from a valid edit of the Dates fields, or when `today`
 * becomes a different day while the view is not Dates: never on mount, and never on a rerender
 * with the same `today`. A Dates range is kept in memory only, is null until Dates is first
 * picked (then the month of that `today`), and never follows `today` afterwards.
 */

import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Selector, { type SelectorOption } from '../../components/Selector'
import { monthRange, type DateRange } from '../../format/dates'
import { useMoney } from '../../format/moneyContext'
import SalesDatesFields from './SalesDatesFields'
import type { SalesSums } from './salesSums'
import { rangeFor, SALES_VIEW_KINDS, type SalesViewChoice, type SalesViewKind } from './salesViews'

export interface SalesViewSelectorProps {
  /** `me.today`: the one day every range is built from. */
  today: string
  /** How many Sales the view holds; absent until the list arrives (0 is a count). */
  count?: number
  /** The figures of each view, from `salesSums`; a view with none shows no total. */
  sums?: Partial<Record<SalesViewKind, SalesSums>>
  onChange: (view: SalesViewChoice) => void
}

function isKind(value: string | null): value is SalesViewKind {
  return SALES_VIEW_KINDS.some((kind) => kind === value)
}

export default function SalesViewSelector({ today, count, sums, onChange }: SalesViewSelectorProps) {
  const { t } = useTranslation()
  const money = useMoney()
  const [kind, setKind] = useState<SalesViewKind>('today')
  const [lastValidDates, setLastValidDates] = useState<DateRange | null>(null)
  const previousToday = useRef(today)

  useEffect(() => {
    if (today === previousToday.current) return
    previousToday.current = today
    if (kind !== 'dates') onChange({ kind, ...rangeFor(kind, today, null) })
  }, [today, kind, onChange])

  const optionOf = (each: SalesViewKind): SelectorOption => {
    const total = sums?.[each]?.total
    return {
      value: each,
      label: t(`sales:view.${each}`),
      detail: t(`sales:viewSheet.${each}.description`),
      detailFigure: total === undefined ? undefined : money.money(total),
    }
  }

  function pick(value: string | null): void {
    if (!isKind(value)) return
    const dates = value === 'dates' ? (lastValidDates ?? monthRange(today)) : lastValidDates
    if (value === 'dates' && lastValidDates === null) setLastValidDates(dates)
    setKind(value)
    onChange({ kind: value, ...rangeFor(value, today, dates) })
  }

  function datesChosen(range: DateRange): void {
    setLastValidDates(range)
    onChange({ kind: 'dates', ...rangeFor('dates', today, range) })
  }

  const name = t(`sales:view.${kind}`)
  const counted = count === undefined ? {} : { valueLabel: t('sales:view.withCount', { name, count }), valueFigure: String(count) }

  return (
    <>
      <Selector
        builtIn
        required
        label={t('sales:view.label')}
        options={[optionOf('today'), ...SALES_VIEW_KINDS.slice(1).map(optionOf)]}
        value={kind}
        onChange={pick}
        {...counted}
      />
      {kind === 'dates' && <SalesDatesFields initial={lastValidDates ?? monthRange(today)} onRange={datesChosen} />}
    </>
  )
}
