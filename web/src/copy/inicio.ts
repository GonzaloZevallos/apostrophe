/**
 * The fixed copy of Inicio's notices and empty state, registered for
 * `copy/copyLimits.test.ts`. Each is listed by its `inicio` key, which its screen resolves.
 */

import type { KeyedCopy } from './limits.ts'
import { COMMON_TEXT } from './common.ts'

export const LANGUAGE: 'es' | 'en' = 'en'
export const NAMESPACE = 'inicio'

export const CHECKLIST_DONE = COMMON_TEXT.done

export const LIMITED_COPY: readonly KeyedCopy[] = [
  { kind: 'notice', key: 'inicio:pinnedCatalogOutOfDate' },
  { kind: 'help', key: 'inicio:stepStockEntry' },
  { kind: 'help', key: 'inicio:stepSecondUser' },
]
export const LONG_REFUSALS: readonly string[] = []

/** "You gave away", the one word of this object still read from here: `ANALYSIS_TEXT.regalaste` shares it. */
export const INICIO_TEXT = {
  regalaste: 'You gave away',
} as const
