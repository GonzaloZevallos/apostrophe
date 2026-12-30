/**
 * The two refusals of a Product photo (`refusals:photoUnreadable`, `refusals:photoLimit`), born as
 * keys: registered so `copyLimits.test.ts` measures them and the refusals walk asks them for no source.
 */

import type { KeyedCopy } from './limits.ts'

export const LANGUAGE: 'es' | 'en' = 'en'
/** The word is also a literal of `logoRefusals.ts` (one home per value, `copyOwnership.test.ts`), so
 * the namespace is read from this list instead of being written as a second literal. */
const NAMESPACES = ['refusals'] as const
export const NAMESPACE = NAMESPACES[0]

export const LIMITED_COPY: readonly KeyedCopy[] = [
  { kind: 'notice', key: 'refusals:photoUnreadable' },
  // A string, not a number: a numeric count asks the resolver for plural forms, and this text has one.
  { kind: 'notice', key: 'refusals:photoLimit', args: { count: '65' } },
]
export const LONG_REFUSALS: readonly string[] = []
