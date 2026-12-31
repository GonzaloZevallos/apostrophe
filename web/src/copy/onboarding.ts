/**
 * The Onboarding words that are not locale keys yet, and the limits of the area's copy. The step
 * frame, the step table and the closing screen read `locales/en/onboarding.json`;
 * `ONBOARDING_TEXT.back` and `DISCARD_DETAIL` stay exported while New sale and Products read them.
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
]

/** The fixture arguments of this file's functions, for `en.baseline.json` (`./baselineArgs.ts`). */
export const BASELINE_ARGS = baselineArgs<typeof Self>()({
  'ONBOARDING_TEXT.varietyNamed': [['Rosa']],
})

/** Every text a person reads in this area that is not a named message above, by key. */
export const ONBOARDING_TEXT = {
  continue: 'Continue',
  leaveAsIs: 'Leave as is',
  back: 'Back',
  anotherToAddNow: 'Have another to add now? Each one takes its name, its price and its initial stock.',
  withTodaysPriceAndStock: 'With today\'s price and its initial stock',
  firstAddAVariety: 'First add a product with today\'s price.',
  addAVariety: 'Add a product',
  varietyNamed: (name: string | number) => `Product: ${name}`,
  saveTheVariety: 'Save the product',
  publishItFromVarieties: 'Whenever you like, publish it from Products → Publish catalog',
  createTheLink: 'Create the link',
} as const
