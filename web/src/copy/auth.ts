/**
 * Copy of the getting-in screens (ADR-0025): the words are in the `auth` namespace
 * (`locales/en/auth.json`). Its notices and help lines are registered here by key so
 * `copyLimits.test.ts` measures them. A registry only: nothing imports it.
 */

import type { KeyedCopy } from './limits.ts'

export const LANGUAGE: 'es' | 'en' = 'en'
export const NAMESPACE = 'auth'

/** The always-visible notices here, measured by `copy/copyLimits.test.ts`. The weak-password
 * refusal stays out: it is an inline refusal, aimed at 80 and kept with its fix. */
export const LIMITED_COPY: readonly KeyedCopy[] = [
  { kind: 'notice', key: 'auth:deadLinkMessage' },
  { kind: 'notice', key: 'auth:brakeMessage' },
  { kind: 'help', key: 'auth:loginHint' },
  { kind: 'help', key: 'auth:inviteOnlyLine' },
  { kind: 'help', key: 'auth:expiryNewBusiness' },
  { kind: 'help', key: 'auth:expiryJoin' },
  { kind: 'notice', key: 'auth:notUsableTitle' },
  { kind: 'notice', key: 'auth:notUsableDetail' },
]
export const LONG_REFUSALS: readonly string[] = [
  'auth:createYourUser',
  'auth:forgotSheet.whoGivesLink',
  'auth:forgotSheet.whatLinkDoes',
]
