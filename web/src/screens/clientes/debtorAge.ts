/**
 * The age line of a phone debtor row: the wording from the copy keys, and the fixed map from the
 * server's bucket to the tone that colours it (`debtor-row__age--<tone>`, in app.css). The bucket
 * and `age_days` are the server's; nothing here counts days or picks a bucket.
 */

import type { DebtorBucket } from '../../api/payments'
import { CUSTOMERS_TEXT } from '../../copy/customers'

export type AgeTone = 'neutral' | 'amber' | 'red'

export const AGE_TONE: Record<DebtorBucket, AgeTone> = {
  this_week: 'neutral',
  days_8_30: 'amber',
  over_30: 'red',
}

export function ageWording(ageDays: number): string {
  return CUSTOMERS_TEXT.debtorAge(ageDays)
}
