/**
 * `ReglaMarca`: the Pricing rule's word as a plain mark on a sale detail line: accent colour,
 * upper case by CSS, no background and no pill. It renders nothing when the rule has no word
 * (a list line). The word comes from `pricingRuleWord`, the same one New sale's pill reads.
 */

import { useTranslation } from 'react-i18next'
import type { PricingRule } from '../sales/pricing'
import { pricingRuleWord } from '../sales/pricingRuleWord'

interface ReglaMarcaProps {
  rule: PricingRule
  /** The type's name as stored on the line; the word of a `'type'` line. */
  typeName?: string | null
}

export default function ReglaMarca({ rule, typeName = null }: ReglaMarcaProps) {
  const { t } = useTranslation()
  const word = pricingRuleWord(rule, typeName, t)
  return word === null ? null : <span className="marca-regla">{word}</span>
}
