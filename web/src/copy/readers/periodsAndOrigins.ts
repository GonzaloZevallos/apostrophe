/**
 * The words of the period tabs and of the Stock entry origin pills, a getter per value backed by
 * the i18next instance (`i18n/instanceText.ts`): a caller reads them in render, never at load.
 * They live under `copy/readers/` for the same reason `homeViews.ts` does: the words are `common:`
 * keys, and this module holds none of its own. The key unions are declared here, not taken from
 * `components/fixedSets.ts`, which imports this module.
 */

import { instanceText } from '../../i18n/instanceText.ts'

export const PERIOD_NAME: Readonly<Record<'today' | 'week' | 'month', () => string>> = {
  today: () => instanceText('common:today'),
  week: () => instanceText('common:week'),
  month: () => instanceText('common:month'),
}

export const STOCK_ENTRY_ORIGIN_NAME: Readonly<
  Record<'purchase' | 'harvest' | 'opening_stock' | 'adjustment', () => string>
> = {
  purchase: () => instanceText('common:purchase'),
  harvest: () => instanceText('common:harvest'),
  opening_stock: () => instanceText('common:initialStock'),
  adjustment: () => instanceText('common:adjustment'),
}
