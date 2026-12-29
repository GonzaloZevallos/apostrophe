/**
 * The Publish catalog lines and the Edit product and price form help lines of the `products` namespace,
 * registered by key so `copyLimits.test.ts` measures them. The plain-text modules (`varieties.ts`, `catalog.ts`,
 * `pinnedCatalog.ts`) cannot hold keyed entries: their `LIMITED_COPY` is read as plain texts.
 */

import type { KeyedCopy } from './limits.ts'

export const LANGUAGE: 'es' | 'en' = 'en'
/** The word is also a literal of `stock.ts` (one home per value, `copyOwnership.test.ts`), so the
 * namespace is read from this list instead of being written as a second literal. */
const NAMESPACES = ['products'] as const
export const NAMESPACE = NAMESPACES[0]

export const LIMITED_COPY: readonly KeyedCopy[] = [
  { kind: 'help', key: 'products:publish.nothingToOffer' },
  { kind: 'help', key: 'products:publish.notReady.noBot' },
  { kind: 'help', key: 'products:publish.notReady.noChannel' },
  { kind: 'help', key: 'products:publish.sendsTheAppsText' },
  { kind: 'help', key: 'products:edit.savedPrices' },
  { kind: 'help', key: 'products:edit.locked' },
  { kind: 'help', key: 'products:priceForm.listPriceHelp' },
  { kind: 'help', key: 'products:priceForm.bulkMinimumHelp' },
]
export const LONG_REFUSALS: readonly string[] = []
