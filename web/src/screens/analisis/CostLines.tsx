/**
 * The cost lines Analysis draws through `AmountRow` for the month hero and the "since the
 * first record" aside only. The week and month rows, on the phone and on the computer, draw
 * theirs from `periodFigures` (`analisisCards.ts`), never from here. Pure rendering of what
 * `GET /analysis` answers.
 */

import type { ReasonCostView, RowCostView } from '../../api/analysis'
import { COST_OF_GOODS_LABEL, SHORTFALL_LABEL } from '../../copy/analysis'
import { useMoney } from '../../format/moneyContext'
import { reasonCostParts, rowCostParts } from '../analisisCost'
import AmountRow from './AmountRow'

/** Stock shortfall, then one line per withdrawal reason in the order the API answers,
 * each apart and each with only its own "and N g without cost" (or only its grams when all
 * of it is pending). A shortfall of `null` shows nothing. */
export function WithdrawalLines({
  shortfall,
  withdrawals,
  variant,
}: {
  shortfall: RowCostView | null
  withdrawals: readonly ReasonCostView[]
  variant: 'compact' | 'row'
}) {
  const money = useMoney()
  return (
    <>
      {shortfall !== null && (
        <AmountRow variant={variant} label={SHORTFALL_LABEL} value={rowCostParts(shortfall, money)} />
      )}
      {withdrawals.map((line) => (
        <AmountRow
          key={line.reason_id}
          variant={variant}
          label={line.name}
          value={reasonCostParts(line, money)}
        />
      ))}
    </>
  )
}

export type CostPeriod = {
  cost_of_goods: RowCostView
  shortfall: RowCostView | null
  withdrawals: readonly ReasonCostView[]
}

/** What a week or month row's sales cost and lost, in the PRD order: Costo de lo
 * vendido always, then the shortfall when present and one line per withdrawal reason. */
export function RowCostLines({ period }: { period: CostPeriod }) {
  const money = useMoney()
  return (
    <>
      <AmountRow
        variant="compact"
        label={COST_OF_GOODS_LABEL}
        value={rowCostParts(period.cost_of_goods, money)}
      />
      <WithdrawalLines
        variant="compact"
        shortfall={period.shortfall}
        withdrawals={period.withdrawals}
      />
    </>
  )
}
