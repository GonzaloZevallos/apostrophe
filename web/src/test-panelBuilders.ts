/**
 * The one typed way a test varies a closed period's Gifts: it returns a `PanelClosedPeriodView`
 * (never a loose object), and `GIFT_COSTS` lists the wire shapes of `gift_cost` the tests
 * draw, so `api/panelShape.test.ts` checks each of them is a valid flag combination.
 */

import type { PanelClosedPeriodView, PanelGiftCost } from './api/panel'

export const GIFT_COSTS: Record<'none' | 'known' | 'partly' | 'allPending', PanelGiftCost> = {
  none: { amount: 0, any_pending: false, all_pending: false },
  known: { amount: 1200, any_pending: false, all_pending: false },
  partly: { amount: 1200, any_pending: true, all_pending: false },
  allPending: { amount: null, any_pending: true, all_pending: true },
}

export function closedPeriod(base: PanelClosedPeriodView, giftCost: PanelGiftCost): PanelClosedPeriodView {
  return { ...base, gift_cost: giftCost }
}
