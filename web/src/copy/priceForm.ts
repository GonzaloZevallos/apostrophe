/**
 * The price form's help line for its Bulk steps, registered by key so `copyLimits.test.ts`
 * measures it. A registry only: nothing imports it.
 */

import type { KeyedCopy } from './limits.ts'
import { NAMESPACE as PRODUCTS_NAMESPACE } from './productsPublish.ts'

export const LANGUAGE: 'es' | 'en' = 'en'
/** Taken from the other `products` registry: a second literal would give the word two homes
 * (`copyOwnership.test.ts`). */
export const NAMESPACE = PRODUCTS_NAMESPACE

export const LIMITED_COPY: readonly KeyedCopy[] = [{ kind: 'help', key: 'products:priceForm.stepsHelp' }]
export const LONG_REFUSALS: readonly string[] = []
