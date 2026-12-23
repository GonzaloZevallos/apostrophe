/**
 * A text read straight from the i18next instance by key, for a holder that is not a component
 * and so cannot call `useTranslation`: a `copy/` reader (`CUSTOMER_TYPE_ICON_NAME` in
 * `copy/readers/customerTypeIcons.ts`) calls it from a getter that runs in render. It is a pure read: no
 * init, no subscription, and it answers in whatever language the instance shows at that moment.
 */

import i18n from 'i18next'
import type { CopyKey } from './resources.generated.ts'

/** The keys a `copy/` reader hands over: the customer-type and payment-method icon names, the payment states, Home's views, Customers' segments, Products' segments, the unit names, the price form's Bulk minimum refusal with no Unit, the New sale description, a New sale line whose Product is gone, the Save payment label and the generic refusal. */
export type InstanceTextKey =
  | Exclude<Extract<CopyKey, `customerTypes:icon.${string}`>, 'customerTypes:icon.label'>
  | Extract<CopyKey, `paymentMethods:icon.${string}`>
  | Extract<CopyKey, `products:segment.${string}`>
  | Extract<CopyKey, `products:unit.${string}`>
  | Extract<CopyKey, `products:unitRefusal.${string}`>
  | Extract<CopyKey, `products:quantityRefusal.${string}`>
  | 'products:openingStockIntro'
  | 'products:priceForm.bulkMinimumInvalidNoUnit'
  | 'refusals:generic'
  | 'common:paid'
  | 'common:owing'
  | 'common:homeSegmentHome'
  | 'common:homeSegmentAnalysis'
  | 'common:customerSegmentAll'
  | 'common:owedToYou'
  | 'common:soldZero'
  | 'common:newSaleFabDescription'
  | 'sales:newSale.lineProductGone'
  | 'payments:savePayment'
  | 'payments:savePaymentNoAmount'

/** `args` fills a key's placeholders (`payments:savePayment` takes the formatted `amount`; a unit
 * refusal takes the Unit's `name` in the plural and, for the one that counts, the `count` that picks its form). */
export function instanceText(
  key: InstanceTextKey,
  args?: { amount: string } | { name: string; count?: number } | { unitPluralLower: string },
): string {
  if (args === undefined) return i18n.t(key)
  return 'amount' in args ? i18n.t(key, { amount: args.amount }) : i18n.t(key, args)
}
