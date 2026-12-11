/**
 * `balanceCardState`: the one mapping from the account query to a state of the card's Balance.
 * The error is read before the data (a failed read never leaves an earlier figure on screen), and
 * the owes / nothing / credit choice follows `standing`, never the sign of `balance`.
 */

import { describe, expect, test } from 'vitest'
import { ApiError, NetworkError } from '../../api/client'
import type { Account } from '../../api/payments'
import { balanceCardState } from './balanceCardState'

const OWES: Account = { balance: 4000, owing_since: '2026-09-14', standing: 'owes', age_days: 12, still_owing: [], rows: [] }
const NOTHING: Account = { balance: 0, owing_since: null, standing: 'settled', age_days: null, still_owing: [], rows: [] }
const CREDIT: Account = { balance: -2000, owing_since: null, standing: 'credit', age_days: null, still_owing: [], rows: [] }

const network = new NetworkError()
const other = new ApiError(500, 'server.error')

describe('balanceCardState', () => {
  test('is loading while nothing has answered', () => {
    expect(balanceCardState({ data: undefined, error: null })).toEqual({ kind: 'loading' })
  })

  test('keeps the figure while a refetch is in flight (data and no error)', () => {
    expect(balanceCardState({ data: OWES, error: null })).toEqual({
      kind: 'owes',
      balance: 4000,
      owing_since: '2026-09-14',
      age_days: 12,
    })
  })

  test('a network error is offline, with or without an earlier figure', () => {
    expect(balanceCardState({ data: undefined, error: network })).toEqual({ kind: 'offline' })
    expect(balanceCardState({ data: OWES, error: network })).toEqual({ kind: 'offline' })
  })

  test('any other error is failed, with or without an earlier figure', () => {
    expect(balanceCardState({ data: undefined, error: other })).toEqual({ kind: 'failed' })
    expect(balanceCardState({ data: CREDIT, error: other })).toEqual({ kind: 'failed' })
    expect(balanceCardState({ data: OWES, error: new Error('x') })).toEqual({ kind: 'failed' })
  })

  test('owes, nothing and credit follow the standing, even when the sign of balance says otherwise', () => {
    expect(balanceCardState({ data: { ...OWES, balance: -1 }, error: null }).kind).toBe('owes')
    expect(balanceCardState({ data: { ...NOTHING, balance: 5 }, error: null })).toEqual({ kind: 'nothing' })
    expect(balanceCardState({ data: { ...CREDIT, balance: 2000 }, error: null })).toEqual({ kind: 'credit', balance: 2000 })
  })

  test('owes carries a null owing_since and age_days as the account gives them', () => {
    expect(balanceCardState({ data: { ...OWES, owing_since: null, age_days: null }, error: null })).toEqual({
      kind: 'owes',
      balance: 4000,
      owing_since: null,
      age_days: null,
    })
  })
})
