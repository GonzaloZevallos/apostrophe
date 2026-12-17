/**
 * `QuantityInput`'s row as `app.css` declares it, read as raw text (nothing mounts the field yet, so the
 * Mobile check cannot see it): the input may shrink, the suffix may not, every value is a token and the
 * suffix inside the row has no colour or size of its own.
 */

import { describe, expect, test } from 'vitest'
import css from '../styles/app.css?raw'

const ROW = '.quantity-input__row'
const STRIPPED = css.replace(/\/\*[\s\S]*?\*\//g, '')

/** Every declaration body written for exactly `selector`, in any order and any rule list, joined. */
function bodiesOf(source: string, selector: string): string {
  const bodies: string[] = []
  for (const rule of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = (rule[1] ?? '').split(',').map((part) => part.trim())
    if (selectors.includes(selector)) bodies.push(rule[2] ?? '')
  }
  return bodies.join('\n')
}

/** What the row's rules fail to say, as a list of problems. */
function rowProblems(source: string): string[] {
  const problems: string[] = []
  const row = bodiesOf(source, ROW)
  const input = bodiesOf(source, `${ROW} .campo__input`)
  const suffix = bodiesOf(source, `${ROW} .quantity-field__suffix`)
  if (!/display:\s*flex/.test(row)) problems.push('row: is not flex')
  if (!/gap:\s*var\(--[a-z0-9-]+\)/.test(row)) problems.push('row: gap is not a token')
  if (!/min-width:\s*0\s*;?(\s|$)/.test(input)) problems.push('input: min-width is not 0')
  if (!/flex:\s*1\b/.test(input)) problems.push('input: does not take the free width')
  if (!/flex-shrink:\s*0/.test(suffix)) problems.push('suffix: flex-shrink is not 0')
  if (/(^|[\s;])(color|font-size)\s*:/.test(suffix)) problems.push('suffix: has a colour or font size of its own')
  const all = [row, input, suffix].join('\n')
  if (/#[0-9a-fA-F]{3,8}\b/.test(all)) problems.push('a hex colour in the row rules')
  for (const value of all.matchAll(/(gap|flex-shrink|min-width|flex)\s*:\s*([^;]+);/g)) {
    const text = value[2] ?? ''
    if (/\d(px|rem|em)\b/.test(text)) problems.push(`${value[1] ?? ''}: ${text.trim()} is a literal, not a token`)
  }
  return problems
}

describe('QuantityInput CSS', () => {
  test('the shipped stylesheet declares the row as planned', () => {
    expect(rowProblems(STRIPPED)).toEqual([])
  })

  test('refuses a row whose input cannot shrink, whose suffix shrinks, with a hex gap and a suffix colour', () => {
    const bad = `
      ${ROW} { display: block; gap: 8px; }
      ${ROW} .campo__input { flex: 1; min-width: 4ch; }
      ${ROW} .quantity-field__suffix { color: #888; font-size: 12px; }
    `
    const problems = rowProblems(bad)
    expect(problems).toContain('row: is not flex')
    expect(problems).toContain('row: gap is not a token')
    expect(problems).toContain('input: min-width is not 0')
    expect(problems).toContain('suffix: flex-shrink is not 0')
    expect(problems).toContain('suffix: has a colour or font size of its own')
    expect(problems).toContain('a hex colour in the row rules')
    expect(problems).toContain('gap: 8px is a literal, not a token')
  })

  test('does not edit the field suffix rule: it keeps its own colour and size', () => {
    const own = bodiesOf(STRIPPED, '.quantity-field__suffix')
    expect(own).toMatch(/color:\s*var\(--tinta2\)/)
    expect(own).toMatch(/font-size:\s*14px/)
  })
})
