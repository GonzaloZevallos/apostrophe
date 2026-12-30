/**
 * The shell's help line, registered by key so `copyLimits.test.ts` measures it. A registry only:
 * nothing imports it.
 */

import type { KeyedCopy } from './limits.ts'

export const LANGUAGE: 'es' | 'en' = 'en'
export const NAMESPACE = 'shell'

export const LIMITED_COPY: readonly KeyedCopy[] = [{ kind: 'help', key: 'shell:sale' }]
export const LONG_REFUSALS: readonly string[] = []
