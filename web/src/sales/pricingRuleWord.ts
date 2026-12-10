/**
 * `pricingRuleWord`: the one place a `PricingRule` becomes the word a screen shows for it. A
 * list line has none; a `type` line shows the name the line itself stored (never the Customer's
 * current type); the others are the Copy words, `vip` through the `common:` key.
 */

import type { TFunction } from 'i18next'
import { SALES_TEXT } from '../copy/sales'
import type { PricingRule } from './pricing'

export function pricingRuleWord(rule: PricingRule, typeName: string | null, t: TFunction | ((key: string) => string)): string | null {
  switch (rule) {
    case 'list':
      return null
    case 'type':
      return typeName
    case 'bulk':
      return SALES_TEXT.ruleBulk
    case 'gift':
      return SALES_TEXT.ruleGift
    case 'special':
      return SALES_TEXT.ruleSpecial
    case 'vip':
      return String(t('common:vip'))
  }
}
