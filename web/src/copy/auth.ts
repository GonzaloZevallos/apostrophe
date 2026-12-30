/**
 * Copy the getting-in screens share (ADR-0025). A screen never imports a message
 * constant from another screen: what two of them say lives here. Sign in and the Forgot sheet
 * read the `auth` namespace (`locales/en/auth.json`); the exports kept here are for the readers
 * that have not moved to it.
 */

import { baselineArgs, FIXTURE } from './baselineArgs.ts'
import type * as Self from './auth.ts'
import { SAMPLES, type KeyedCopy, type LimitedCopy } from './limits.ts'

export const LANGUAGE: 'es' | 'en' = 'en'
export const NAMESPACE = 'auth'

export const WEAK_PASSWORD_MESSAGE = 'The password needs at least 10 characters'
export const DEAD_LINK_MESSAGE = 'This link no longer works. Ask whoever sent it for a new one.'
export const BRAKE_MESSAGE = '5 failed attempts · try again in 15 minutes'
export const expiryLine = (isNewBusiness: boolean, expiry: string): string =>
  isNewBusiness
    ? `The invitation can be used once and expires on ${expiry}.`
    : `This invitation expires on ${expiry} and can be used once.`
export const NOT_USABLE_TITLE = 'This invitation no longer works'
export const NOT_USABLE_DETAIL = 'It expired or someone used it first. Ask the business to send you a new one.'

/** The always-visible notices here, measured by `copy/copyLimits.test.ts`. The weak-password
 * refusal stays out: it is an inline refusal, aimed at 80 and kept with its fix. */
export const LIMITED_COPY: readonly (LimitedCopy | KeyedCopy)[] = [
  { kind: 'notice', text: DEAD_LINK_MESSAGE },
  { kind: 'notice', key: 'auth:brakeMessage' },
  { kind: 'help', key: 'auth:loginHint' },
  { kind: 'help', key: 'auth:inviteOnlyLine' },
  { kind: 'help', text: expiryLine(true, SAMPLES.date) },
  { kind: 'help', text: expiryLine(false, SAMPLES.date) },
  { kind: 'notice', text: NOT_USABLE_TITLE },
  { kind: 'notice', text: NOT_USABLE_DETAIL },
]
export const LONG_REFUSALS: readonly string[] = ['auth:forgotSheet.whoGivesLink', 'auth:forgotSheet.whatLinkDoes']


const { date: D } = FIXTURE

/** The fixture arguments of this file's functions, for `en.baseline.json` (`./baselineArgs.ts`). */
export const BASELINE_ARGS = baselineArgs<typeof Self>()({
  expiryLine: [
    [true, D],
    [false, D],
  ],
  'AUTH_TEXT.joinBusiness': [['Rosa Flowers'], [null]],
})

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
  newPassword: 'New password',
  emailAddress: 'Email address',
  password: 'Password',
  signIn: 'Sign in',
  forgotPassword: 'Forgot your password?',
  setUpYourBusiness: 'Set up your business',
  createTheBusiness: 'Create the business',
  joinBusiness: (business_name: string | number | null) => `Join ${business_name}`,
  goToSignIn: 'Go to sign in',
  chooseYourNewPassword: 'Choose your new password',
  saveAndSignIn: 'Save and sign in',
  currentPasswordWrong: 'That is not the current password.',
  emailTaken: 'An account with that email already exists',
  enterValidEmail: 'Enter a valid email',
  validInvitation: 'Valid invitation',
  youWereInvitedTo: 'You were invited to',
  nameItAndCreate: 'Name it and create your user. Then you can invite a partner.',
  createYourUser: "Create your user and you'll see this business's sales, stock and customers. Only this one's.",
} as const
