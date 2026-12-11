/**
 * Every fixed empty or no-activity wording of the screens, as keys and limits, with no wording
 * here (the English is `locales/en/emptyStates.json`). The screens resolve `EMPTY_STATE_KEYS` at
 * render and the mobile standard resolves them from the run's bundle; a literal copy in a screen
 * fails `screens/emptyStates.test.ts`.
 */

import type { CopyKind } from './limits.ts'

/**
 * The nineteen wordings as keys of the `emptyStates` namespace (`locales/<tag>/emptyStates.json`).
 * Customers and Home share `nobodyOwes`. No words here: a screen resolves the key at render.
 */
export const EMPTY_STATE_KEYS = {
  salesList: 'emptyStates:salesList',
  customersList: 'emptyStates:customersList',
  nobodyOwes: 'emptyStates:nobodyOwes',
  stockTitle: 'emptyStates:stockTitle',
  stockDetail: 'emptyStates:stockDetail',
  catalogTitle: 'emptyStates:catalogTitle',
  catalogDetail: 'emptyStates:catalogDetail',
  analysisNoHistory: 'emptyStates:analysisNoHistory',
  analysisEmptyMonth: 'emptyStates:analysisEmptyMonth',
  analysisNoSales: 'emptyStates:analysisNoSales',
  customerTypesList: 'emptyStates:customerTypesList',
  paymentMethodsArchived: 'emptyStates:paymentMethodsArchived',
  productResultsEmpty: 'emptyStates:productResultsEmpty',
  productResultsNoMatch: 'emptyStates:productResultsNoMatch',
  customersNoMatch: 'emptyStates:customersNoMatch',
  salesUnpaid: 'emptyStates:salesUnpaid',
  settingsNoMatch: 'emptyStates:settingsNoMatch',
  productsSearchNoMatch: 'emptyStates:productsSearchNoMatch',
  todayPricesNone: 'emptyStates:todayPricesNone',
} as const

/** The limit kind of each empty state, measured in `en` by `copyLimits.real.test.ts`. */
export const EMPTY_STATE_LIMITS = {
  salesList: 'emptyLine',
  customersList: 'emptyTitle',
  nobodyOwes: 'emptyTitle',
  stockTitle: 'emptyTitle',
  stockDetail: 'emptyLine',
  catalogTitle: 'emptyTitle',
  catalogDetail: 'emptyLine',
  analysisNoHistory: 'emptyLine',
  analysisEmptyMonth: 'emptyLine',
  analysisNoSales: 'emptyLine',
  customerTypesList: 'emptyTitle',
  paymentMethodsArchived: 'emptyTitle',
  productResultsEmpty: 'emptyLine',
  productResultsNoMatch: 'emptyLine',
  customersNoMatch: 'emptyLine',
  salesUnpaid: 'emptyLine',
  settingsNoMatch: 'emptyLine',
  productsSearchNoMatch: 'emptyLine',
  todayPricesNone: 'emptyLine',
} as const satisfies Record<keyof typeof EMPTY_STATE_KEYS, CopyKind>
