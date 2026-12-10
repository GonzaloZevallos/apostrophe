/**
 * `ageWording` and `AGE_TONE` (the age line of a phone debtor row), and the CSS and tokens they
 * lean on, read as raw text the way `chartTokens.test.ts` does. Each tone's colour must reach 4.5:1
 * against the two backgrounds a row sits on, in both themes.
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { DebtorBucket } from '../../api/payments'
import { MIN_CONTRAST, parseColor, ratio } from '../../mobile-standard/contrast'
import { AGE_TONE, ageWording } from './debtorAge'

const tokens = readFileSync(resolve(__dirname, '../../styles/tokens.css'), 'utf8')
const appCss = readFileSync(resolve(__dirname, '../../styles/app.css'), 'utf8')
const darkStart = tokens.indexOf(":root[data-tema='oscuro'] {")
const themes = {
  claro: tokens.slice(tokens.indexOf(':root {'), darkStart),
  oscuro: tokens.slice(darkStart),
}
const TOKEN_OF = { neutral: '--tinta2', amber: '--deuda', red: '--negativo' } as const

function literal(block: string, token: string): string {
  const match = new RegExp(`^\\s*${token}: (#[0-9a-fA-F]{6});`, 'm').exec(block)
  if (match?.[1] === undefined) throw new Error(`${token} is not a literal #rrggbb in the block`)
  return match[1]
}

function rule(selector: string): string {
  const found = new RegExp(`${selector.replace(/[.]/g, '\\.')}\\s*\\{([^}]*)\\}`).exec(appCss)
  if (found?.[1] === undefined) throw new Error(`app.css has no rule for ${selector}`)
  return found[1]
}

describe('ageWording', () => {
  it.each([
    [0, 'Today'],
    [1, '1 day ago'],
    [34, '34 days ago'],
  ])('reads %i days as %s', (days, text) => {
    expect(ageWording(days)).toBe(text)
  })
})

describe('AGE_TONE', () => {
  it('covers every bucket with a closed tone', () => {
    const buckets: DebtorBucket[] = ['this_week', 'days_8_30', 'over_30']
    expect(Object.keys(AGE_TONE).sort()).toEqual([...buckets].sort())
    expect(buckets.map((bucket) => AGE_TONE[bucket])).toEqual(['neutral', 'amber', 'red'])
  })
})

describe.each(Object.entries(TOKEN_OF))('the %s age modifier', (tone, token) => {
  it('uses its token and no loose colour', () => {
    const body = rule(`.debtor-row__age--${tone}`)
    expect(body).toContain(`color: var(${token})`)
    expect(body).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
  })

  it.each(Object.entries(themes))('reaches 4.5:1 against --superficie and --papel in tema %s', (_theme, block) => {
    for (const ground of ['--superficie', '--papel']) {
      expect(ratio(parseColor(literal(block, token)), parseColor(literal(block, ground)))).toBeGreaterThanOrEqual(MIN_CONTRAST)
    }
  })
})

describe('the token reader', () => {
  it('refuses a token that is not a literal hex', () => {
    expect(() => literal('  --tinta2: var(--x);', '--tinta2')).toThrow('--tinta2 is not a literal #rrggbb in the block')
  })
})

describe('the debtor row CSS', () => {
  it('sizes the Reminder slot from the 44 px touch token, the same box for every state', () => {
    const body = rule('.debtor-row__reminder')
    expect(body).toContain('width: var(--alto-tocable)')
    expect(body).toContain('height: var(--alto-tocable)')
    expect(literalPx(tokens, '--alto-tocable')).toBe(44)
  })

  it('truncates the type before the name, both with an ellipsis', () => {
    const name = rule('.debtor-row__name')
    const type = rule('.debtor-row__type')
    for (const body of [name, type]) {
      expect(body).toContain('min-width: 0')
      expect(body).toContain('overflow: hidden')
      expect(body).toContain('white-space: nowrap')
      expect(body).toContain('text-overflow: ellipsis')
    }
    const shrink = (body: string) => Number(/flex: 0 (\d+)/.exec(body)?.[1])
    expect(shrink(type)).toBeGreaterThan(shrink(name))
  })

  it('never wraps or shrinks the age and the Balance', () => {
    for (const selector of ['.debtor-row__age', '.debtor-row__balance']) {
      expect(rule(selector)).toContain('white-space: nowrap')
      expect(rule(selector)).toContain('flex-shrink: 0')
    }
  })

  it('spaces the three targets 8 px apart and uses no loose colour', () => {
    expect(rule('.debtor-row')).toContain('gap: var(--espacio-sm)')
    expect(literalPx(tokens, '--espacio-sm')).toBe(8)
    expect(rule('.debtor-row__reminder')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/)
  })
})

function literalPx(block: string, token: string): number {
  const match = new RegExp(`^\\s*${token}: (\\d+)px;`, 'm').exec(block)
  if (match?.[1] === undefined) throw new Error(`${token} is not a px length`)
  return Number(match[1])
}
