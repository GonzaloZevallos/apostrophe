/**
 * `SalesDatesFields.css`'s rules, read as raw text by selector (the Mobile check cannot see it: no
 * screen mounts the fields yet).
 */

import { describe, expect, test } from 'vitest'
import css from './SalesDatesFields.css?raw'

const STRIPPED = css.replace(/\/\*[\s\S]*?\*\//g, '')

/** Every declaration body written for exactly `selector`, in any rule list, joined. */
function bodiesOf(source: string, selector: string): string {
  const bodies: string[] = []
  for (const rule of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if ((rule[1] ?? '').split(',').map((part) => part.trim()).includes(selector)) bodies.push(rule[2] ?? '')
  }
  return bodies.join('\n')
}

/** What the Dates fields' rules fail to say, as a list of problems. */
export function datesFieldProblems(source: string): string[] {
  const problems: string[] = []
  const expectIn = (selector: string, pattern: RegExp, what: string) => {
    if (!pattern.test(bodiesOf(source, selector))) problems.push(`${selector}: ${what}`)
  }
  const input = '.sales-dates__input'
  expectIn(input, /font-size:\s*var\(--tamano-fila\)/, 'text is not var(--tamano-fila)')
  expectIn(input, /min-height:\s*var\(--alto-tocable\)/, 'min-height is not var(--alto-tocable)')
  expectIn(input, /(^|[\s;])width:\s*100%/, 'width is not 100%')
  expectIn(input, /min-width:\s*0/, 'min-width is not 0')
  expectIn('.sales-dates__fields', /grid-template-columns:\s*minmax\(0,\s*1fr\)\s*;/, 'is not one column by default')
  const wide = /@media \(min-width: 900px\)\s*\{([\s\S]*)\}/.exec(source)?.[1] ?? ''
  if (!/repeat\(2,\s*minmax\(0,\s*1fr\)\)/.test(bodiesOf(wide, '.sales-dates__fields'))) {
    problems.push('.sales-dates__fields: is not two columns from 900px')
  }
  if (/#[0-9a-fA-F]{3,8}\b/.test(source)) problems.push('a hex colour in the Dates fields rules')
  if (/font-size:\s*\d+px/.test(source)) problems.push('a literal font-size in the Dates fields rules')
  if (/\bmax-height\b|\boverflow\s*:\s*hidden/.test(source)) problems.push('a rule that could clip the field')
  return problems
}

describe('SalesDatesFields CSS', () => {
  test('the shipped file declares the fields as planned', () => {
    expect(datesFieldProblems(STRIPPED)).toEqual([])
  })

  test('refuses a literal 15px text, a 40px field, no shrink and a hex colour', () => {
    const bad = `
      .sales-dates__input { font-size: 15px; min-height: 40px; width: 300px; color: #fff; }
      .sales-dates__fields { grid-template-columns: 1fr 1fr; }
    `
    const problems = datesFieldProblems(bad)
    expect(problems).toContain('.sales-dates__input: text is not var(--tamano-fila)')
    expect(problems).toContain('.sales-dates__input: min-height is not var(--alto-tocable)')
    expect(problems).toContain('.sales-dates__input: width is not 100%')
    expect(problems).toContain('.sales-dates__input: min-width is not 0')
    expect(problems).toContain('.sales-dates__fields: is not one column by default')
    expect(problems).toContain('.sales-dates__fields: is not two columns from 900px')
    expect(problems).toContain('a hex colour in the Dates fields rules')
    expect(problems).toContain('a literal font-size in the Dates fields rules')
  })
})
