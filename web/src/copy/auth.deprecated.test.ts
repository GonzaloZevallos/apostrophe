/**
 * The exports of `auth.ts` that stay for their readers and also have a key: each must say what
 * `locales/en/auth.json` says, so the two live copies do not drift. Whoever deletes an export
 * deletes its case.
 */

import { expect, test } from 'vitest'
import { loadBundle } from '../../scripts/i18n/loadBundle.ts'
import { resolveKey } from '../i18n/resolve.ts'
import { AUTH_TEXT, BRAKE_MESSAGE, FORGOT_SHEET_TEXT } from './auth.ts'

const en = loadBundle('en')

test.each([
  ['AUTH_TEXT.emailAddress', AUTH_TEXT.emailAddress, 'auth:emailAddress'],
  ['AUTH_TEXT.password', AUTH_TEXT.password, 'auth:password'],
  ['AUTH_TEXT.signIn', AUTH_TEXT.signIn, 'auth:signIn'],
  ['AUTH_TEXT.forgotPassword', AUTH_TEXT.forgotPassword, 'auth:forgotPassword'],
  ['BRAKE_MESSAGE', BRAKE_MESSAGE, 'auth:brakeMessage'],
  ['FORGOT_SHEET_TEXT.whoGivesLink', FORGOT_SHEET_TEXT.whoGivesLink, 'auth:forgotSheet.whoGivesLink'],
  ['FORGOT_SHEET_TEXT.whatToAsk', FORGOT_SHEET_TEXT.whatToAsk, 'auth:forgotSheet.whatToAsk'],
  ['FORGOT_SHEET_TEXT.whatLinkDoes', FORGOT_SHEET_TEXT.whatLinkDoes, 'auth:forgotSheet.whatLinkDoes'],
])('%s says what its key says', (_name, kept, key) => {
  expect(kept).toBe(resolveKey(en, key))
})
