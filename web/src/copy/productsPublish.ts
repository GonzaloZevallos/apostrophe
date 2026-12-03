/**
 * The Publish catalog lines of the `products` namespace, registered by key so
 * `copyLimits.test.ts` measures them. The plain-text modules (`varieties.ts`, `catalog.ts`,
 * `pinnedCatalog.ts`) cannot hold keyed entries: their `LIMITED_COPY` is read as plain texts.
 */

import type { KeyedCopy } from './limits.ts'

export const LANGUAGE: 'es' | 'en' = 'en'
export const NAMESPACE = 'products'

export const LIMITED_COPY: readonly KeyedCopy[] = [
  { kind: 'help', key: 'products:publish.nothingToOffer' },
  { kind: 'help', key: 'products:publish.notReady.noBot' },
  { kind: 'help', key: 'products:publish.notReady.noChannel' },
]
export const LONG_REFUSALS: readonly string[] = []
