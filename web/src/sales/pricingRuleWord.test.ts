/** `pricingRuleWord` at its pure seam: the one word a Pricing rule is shown as, or nothing. */

import { describe, expect, test } from 'vitest'
import { pricingRuleWord } from './pricingRuleWord'

const t = (key: string): string => (key === 'common:vip' ? 'VIP' : key)

describe('pricingRuleWord', () => {
  test.each([
    ['bulk', 'bulk'],
    ['gift', 'gift'],
    ['special', 'special'],
    ['vip', 'VIP'],
  ] as const)('the %s rule reads %s', (rule, word) => {
    expect(pricingRuleWord(rule, null, t)).toBe(word)
  })

  test('a list line has no word, even when a name is passed', () => {
    expect(pricingRuleWord('list', 'Mayoristas', t)).toBeNull()
  })

  test('a type line reads the name stored on the line', () => {
    expect(pricingRuleWord('type', 'Mayoristas', t)).toBe('Mayoristas')
  })

  test('a type line with no name has no word', () => {
    expect(pricingRuleWord('type', null, t)).toBeNull()
  })

  test('a non-type rule never reads the name', () => {
    expect(pricingRuleWord('bulk', 'Mayoristas', t)).toBe('bulk')
  })
})
