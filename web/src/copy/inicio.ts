/**
 * The fixed copy of Inicio's notices and empty state, registered for
 * `copy/copyLimits.test.ts`. The catalog notice is listed by its `inicio` key, which `Inicio.tsx` resolves.
 */

import type { KeyedCopy, LimitedCopy } from './limits.ts'
import { COMMON_TEXT } from './common.ts'

export const LANGUAGE: 'es' | 'en' = 'en'
export const NAMESPACE = 'inicio'

export const CHECKLIST_REQUIRED = 'Required'
export const CHECKLIST_OPTIONAL = 'Optional'
export const CHECKLIST_DONE = COMMON_TEXT.done
export const STEP_STOCK_ENTRY = 'Add what you have today'
export const STEP_SECOND_USER = 'Invite a partner'

export const LIMITED_COPY: readonly (LimitedCopy | KeyedCopy)[] = [
  { kind: 'notice', key: 'inicio:pinnedCatalogOutOfDate' },
  { kind: 'help', text: STEP_STOCK_ENTRY },
  { kind: 'help', text: STEP_SECOND_USER },
]
export const LONG_REFUSALS: readonly string[] = []

/** "You gave away", the one word of this object still read from here: `ANALYSIS_TEXT.regalaste` shares it. */
export const INICIO_TEXT = {
  regalaste: 'You gave away',
} as const
