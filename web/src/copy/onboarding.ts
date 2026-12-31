/**
 * The Onboarding words that are not locale keys yet, and the limits of the area's copy. The step
 * frame, the step table, the steps and the closing screen read `locales/en/onboarding.json`;
 * `ONBOARDING_TEXT.back` and `DISCARD_DETAIL` stay exported while New sale and Products read them.
 * No screen reads `ONBOARDING_TEXT.continue`: `OnboardingStep.test.tsx` still does, and the closing
 * part removes it.
 */

import { baselineArgs } from './baselineArgs.ts'
import type * as Self from './onboarding.ts'
import type { KeyedCopy, LimitedCopy } from './limits.ts'

export const LANGUAGE: 'es' | 'en' = 'en'

export const NAMESPACE = 'onboarding'

export const DISCARD_DETAIL = 'What you typed is lost: nothing has been saved yet.'

export const LIMITED_COPY: readonly (LimitedCopy | KeyedCopy)[] = [
  { kind: 'help', key: 'onboarding:discardDetail' },
  { kind: 'help', key: 'onboarding:partlySavedDetail' },
]

export const LONG_REFUSALS: readonly string[] = [
  'onboarding:headerAndFooterGoOnEveryCatalog',
  'onboarding:withTheBot',
  'onboarding:withTheLinkYourPartner',
  'onboarding:theyOrganiseWhatYouSpend',
  'onboarding:anotherToAddNow',
]

/** The fixture arguments of this file's functions, for `en.baseline.json` (`./baselineArgs.ts`). */
export const BASELINE_ARGS = baselineArgs<typeof Self>()({})

/** Every text a person reads in this area that is not a named message above, by key. */
export const ONBOARDING_TEXT = {
  continue: 'Continue',
  back: 'Back',
} as const
