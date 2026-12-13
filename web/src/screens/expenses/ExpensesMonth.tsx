/**
 * `ExpensesMonth`: the body of Expenses for a month that is loading or loaded, picked by the viewport
 * alone (ADR 20261125): below 900 px the summary card and its skeleton, from 900 px up `MonthBody`
 * and the generic loading state. It runs no query: the screen and the side pane (`ExpensesBehind`)
 * hand it the state, so the pane, which only ever passes `ready`, can never show a skeleton.
 */

import type { Expense, MonthlyView } from '../../api/expenses'
import Loading from '../../components/Loading'
import { useViewport } from '../../shell/useViewport'
import MonthBody from './MonthBody'
import MonthPhone from './MonthPhone'
import MonthPhoneSkeleton from './MonthPhoneSkeleton'

export type ExpensesMonthState = { kind: 'pending' } | { kind: 'ready'; view: MonthlyView }

export interface ExpensesMonthProps {
  state: ExpensesMonthState
  /** The month shown, `YYYY-MM`. */
  month: string
  today: string
  onEdit?: (expense: Expense) => void
}

export default function ExpensesMonth({ state, month, today, onEdit }: ExpensesMonthProps) {
  const viewport = useViewport()
  if (viewport === 'phone') {
    if (state.kind === 'pending') return <MonthPhoneSkeleton />
    return <MonthPhone view={state.view} month={month} today={today} onEdit={onEdit} />
  }
  if (state.kind === 'pending') return <Loading />
  return <MonthBody view={state.view} today={today} onEdit={onEdit} />
}
