/**
 * Copy of the getting-in screens (ADR-0025). The screens read the `auth` namespace
 * (`locales/en/auth.json`); the exports kept here are for the readers that have not moved to it.
 */

import type { KeyedCopy, LimitedCopy } from './limits.ts'

export const LANGUAGE: 'es' | 'en' = 'en'
export const NAMESPACE = 'auth'

export const DEAD_LINK_MESSAGE = 'This link no longer works. Ask whoever sent it for a new one.'
export const BRAKE_MESSAGE = '5 failed attempts · try again in 15 minutes'
export const NOT_USABLE_TITLE = 'This invitation no longer works'

/** The always-visible notices here, measured by `copy/copyLimits.test.ts`. The weak-password
 * refusal stays out: it is an inline refusal, aimed at 80 and kept with its fix. */
export const LIMITED_COPY: readonly (LimitedCopy | KeyedCopy)[] = [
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

/** The Forgot sheet's paragraphs (GH-521): fixed text, the same for everyone, with no function and no
 * placeholder. A sheet body is none of the always-visible kinds `LIMITS` measures, so none is in
 * `LIMITED_COPY`. It names no channel, person or contact, and never says a reset lifts a block. */
export const FORGOT_SHEET_TEXT = {
  whoGivesLink:
    "The reset link comes from the person who runs the app for your business, the one who sent you your invitation. It doesn't come by email.",
  whatToAsk: 'Ask that person for a reset link and tell them the email you sign in with.',
  whatLinkDoes:
    'The link works once, for 24 hours. It lets you choose a new password without knowing the current one.',
} as const

/** The texts of this area that are not a named message above and are still read from here, by name. */
export const AUTH_TEXT = {
  currentPassword: 'Current password',
  emailAddress: 'Email address',
  password: 'Password',
  signIn: 'Sign in',
  forgotPassword: 'Forgot your password?',
} as const
