/**
 * Whether a Sale was opened from a Customer's Account, read from history state: the only module
 * that interprets `enteredFrom: 'customer'`. The state is untrusted and holds no name; the
 * answer is the Customer card's path (`from`), or `null`.
 */

import { screenAtPath } from '../routes'

/** What a link from the Account adds to its history state. */
export const FROM_ACCOUNT = { enteredFrom: 'customer' } as const

export function accountEntry(state: unknown): string | null {
  if (typeof state !== 'object' || state === null) return null
  if (!('enteredFrom' in state) || state.enteredFrom !== FROM_ACCOUNT.enteredFrom) return null
  if (!('from' in state) || typeof state.from !== 'string') return null
  return screenAtPath(state.from)?.id === 'customer' ? state.from : null
}
