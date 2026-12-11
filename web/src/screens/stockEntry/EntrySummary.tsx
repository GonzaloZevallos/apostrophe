/**
 * The summary line of the stock entry form, not wired into a screen yet. A new entry reads
 * "That is {amount} each · date: today" when the quantity is valid and the cost is above 0, and
 * "date: today" alone otherwise; before a valid quantity it draws nothing. The amount comes only
 * from `unitCost` and is written by the Business's Money format. An edit shows the compact date
 * row with the entry's own date, and a day after `today` is refused under the row. The component
 * has no loading state: its caller passes no quantity while the stock or product read loads.
 */

import { useEffect, useId, useRef, useState } from 'react'
import DateRow from '../../components/DateRow'
import FieldRefusal from '../../components/FieldRefusal'
import { STOCK_TEXT } from '../../copy/stock'
import type { Hundredths } from '../../domain/stockUnit'
import { unitCost } from '../../domain/unitCost'
import type { MinorUnits } from '../../format/parse'
import { useMoney } from '../../format/moneyContext'

/** What an edit's date row reports: a day on or before today, or a refused later one. */
export type DatePick = { kind: 'valid'; date: string } | { kind: 'future' }

export type EntrySummaryProps =
  | { mode: 'new'; quantity: Hundredths | null; cost: MinorUnits | null }
  | { mode: 'edit'; date: string; today: string; onDate: (pick: DatePick) => void }

export default function EntrySummary(props: EntrySummaryProps) {
  return props.mode === 'new' ? <NewSummary quantity={props.quantity} cost={props.cost} /> : <EditDate {...props} />
}

function NewSummary({ quantity, cost }: { quantity: Hundredths | null; cost: MinorUnits | null }) {
  const money = useMoney()
  if (quantity === null) return null
  const perUnit = cost !== null && cost > 0 ? unitCost(cost, quantity) : null
  return (
    <p>
      {perUnit === null ? STOCK_TEXT.summaryDateToday : STOCK_TEXT.summaryUnitCostWithDate(money.money(money.fromMinor(perUnit)))}
    </p>
  )
}

function EditDate({ date, today, onDate }: { date: string; today: string; onDate: (pick: DatePick) => void }) {
  const [refusedFor, setRefusedFor] = useState<string | null>(null)
  const refusalId = useId()
  const row = useRef<HTMLDivElement>(null)
  const refused = refusedFor === date
  // `DateRow` takes no description prop (it gains only `onRefused`), so the row's own input is
  // pointed at the refusal here, for as long as the refusal shows.
  useEffect(() => {
    const input = row.current?.querySelector('input')
    if (!input) return
    if (refused) input.setAttribute('aria-describedby', refusalId)
    else input.removeAttribute('aria-describedby')
  }, [refused, refusalId])
  return (
    <div ref={row}>
      <DateRow
        value={date}
        today={today}
        label={STOCK_TEXT.dateRowLabel}
        onChange={(picked) => {
          setRefusedFor(null)
          onDate({ kind: 'valid', date: picked })
        }}
        onRefused={() => {
          setRefusedFor(date)
          onDate({ kind: 'future' })
        }}
      />
      {refused ? <FieldRefusal id={refusalId}>{STOCK_TEXT.errorDateFuture}</FieldRefusal> : null}
    </div>
  )
}
