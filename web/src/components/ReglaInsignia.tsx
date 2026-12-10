/**
 * `ReglaInsignia` (plan, invariants: "the pricing rule's word and tone only from
 * `ReglaInsignia`/`RULE_BADGE`"): the one place a `PricingRule` becomes a word and
 * a tone. `lista` is the neutral pill (`sales/pricing.ts`'s `'list'`); every other
 * rule — `bulk`, `vip`, `gift`, `special` — gets the accent, same as
 * `Componentes.dc.html`'s `LineaVenta` demo. The word always shows (accessibility
 * rule 2): the rule is never told by color alone.
 */

import { useTranslation } from 'react-i18next'
import type { PricingRule } from '../sales/pricing'
import { pricingRuleWord } from '../sales/pricingRuleWord'
import Insignia from './Insignia'
import { SALES_TEXT } from '../copy/sales'

type Tone = 'neutro' | 'acento'

/** The pill's tone per rule; the word comes from `pricingRuleWord`, the list pill's own word excepted. */
const RULE_TONE: Record<PricingRule, Tone> = {
  list: 'neutro',
  bulk: 'acento',
  vip: 'acento',
  type: 'acento',
  gift: 'acento',
  special: 'acento',
}

interface ReglaInsigniaProps {
  rule: PricingRule
  /** The type's name as it was when the line was priced; the word of a `'type'` line. */
  typeName?: string | null
}

export default function ReglaInsignia({ rule, typeName = null }: ReglaInsigniaProps) {
  const { t } = useTranslation()
  const word = rule === 'list' ? SALES_TEXT.ruleList : pricingRuleWord(rule, typeName, t)
  if (word === null) return null
  // A type line's full name is the DOM text, so it is also the accessible name; CSS ends it in an ellipsis.
  return (
    <Insignia tono={RULE_TONE[rule]} truncable={rule === 'type'}>
      {word}
    </Insignia>
  )
}
