/**
 * The box behind the New customer form holds the height of the list's search field, so the page
 * does not shift under the sheet. Read as raw text: jsdom lays nothing out.
 */

import { describe, expect, test } from 'vitest'
import css from '../../styles/app.css?raw'

const STRIPPED = css.replace(/\/\*[\s\S]*?\*\//g, '')

/** What the box's rule fails to say, as a list of problems. */
function boxProblems(source: string): string[] {
  const body = [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((rule) => (rule[1] ?? '').split(',').some((part) => part.trim() === '.customers-behind__search'))
    .map((rule) => rule[2] ?? '')
    .join(';')
  const problems: string[] = []
  if (!/(^|[;\s])height:\s*var\(--alto-tocable\)/.test(body)) problems.push('height is not var(--alto-tocable)')
  if (!/(^|[;\s])flex:\s*none/.test(body)) problems.push('can shrink (no flex: none)')
  return problems
}

describe('the box behind the New customer form', () => {
  test('is as high as the search field and never shrinks', () => {
    expect(boxProblems(STRIPPED)).toEqual([])
  })

  test('refuses the old 56px box that can shrink', () => {
    expect(boxProblems('.customers-behind__search { height: 56px; }')).toEqual([
      'height is not var(--alto-tocable)',
      'can shrink (no flex: none)',
    ])
  })
})
