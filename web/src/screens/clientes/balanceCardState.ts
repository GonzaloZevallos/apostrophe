/**
 * `balanceCardState`: the only mapping from the account query to a state of the card's Balance
 * block. It reads the error before the data, so a failed read, network or other, never leaves an
 * earlier figure on screen; while a refetch is in flight (data, no error) the figure stays.
 * `owes`, `nothing` and `credit` follow the account's `standing`, never the sign of `balance`;
 * nothing here computes a figure or an age.
 */

import { NetworkError } from '../../api/client'
import type { Account } from '../../api/payments'

export type BalanceCardState =
  | { kind: 'loading' }
  | { kind: 'offline' }
  | { kind: 'failed' }
  | { kind: 'owes'; balance: number; owing_since: string | null; age_days: number | null }
  | { kind: 'nothing' }
  | { kind: 'credit'; balance: number }

/** What the mapping reads of a `useQuery` result. */
export interface AccountQueryResult {
  data: Account | undefined
  error: Error | null
}

export function balanceCardState({ data, error }: AccountQueryResult): BalanceCardState {
  if (error instanceof NetworkError) return { kind: 'offline' }
  if (error !== null) return { kind: 'failed' }
  if (data === undefined) return { kind: 'loading' }
  switch (data.standing) {
    case 'owes':
      return { kind: 'owes', balance: data.balance, owing_since: data.owing_since, age_days: data.age_days }
    case 'credit':
      return { kind: 'credit', balance: data.balance }
    case 'settled':
      return { kind: 'nothing' }
  }
}
