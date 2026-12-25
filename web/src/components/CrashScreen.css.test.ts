/**
 * `.crash-screen` as `app.css` declares it, read as raw text. Without `flex: 1; min-width: 0` the
 * card shrinks to the width of its sentence in a pane that is `display: contents` or a flex row,
 * so only a rule that applies at every width counts: one inside an at-rule does not.
 */

import { describe, expect, test } from 'vitest'
import css from '../styles/app.css?raw'

/** The rules of `source` that no at-rule encloses, with comments gone. */
function topLevelRules(source: string): { selector: string; body: string }[] {
  const text = source.replace(/\/\*[\s\S]*?\*\//g, '')
  const rules: { selector: string; body: string }[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '{') {
      const prelude = (text.slice(start, i).split(';').at(-1) ?? '').trim()
      if (prelude.startsWith('@')) {
        depth += 1
        start = i + 1
      } else {
        const end = text.indexOf('}', i)
        if (depth === 0) rules.push({ selector: prelude, body: text.slice(i + 1, end) })
        i = end
        start = end + 1
      }
    } else if (text[i] === '}') {
      depth -= 1
      start = i + 1
    }
  }
  return rules
}

/** What `.crash-screen`'s rules fail to say, the last declaration of each property winning. */
function crashScreenProblems(source: string): string[] {
  const declared = new Map<string, string>()
  for (const { selector, body } of topLevelRules(source)) {
    if (!selector.split(',').some((part) => part.trim() === '.crash-screen')) continue
    for (const declaration of body.split(';')) {
      const colon = declaration.indexOf(':')
      if (colon === -1) continue
      declared.set(declaration.slice(0, colon).trim(), declaration.slice(colon + 1).trim())
    }
  }
  return Object.entries({ flex: '1', 'min-width': '0' })
    .filter(([property, value]) => declared.get(property) !== value)
    .map(([property, value]) => `.crash-screen: ${property} is not ${value}`)
}

const NO_FLEX = '.crash-screen: flex is not 1'
const NO_MIN_WIDTH = '.crash-screen: min-width is not 0'

describe('CrashScreen CSS', () => {
  test('the shipped stylesheet lets the card fill its pane', () => {
    expect(crashScreenProblems(css)).toEqual([])
  })

  test.each([
    ['both declarations only inside a media query', '@media (min-width: 900px) { .crash-screen { flex: 1; min-width: 0; } }', [NO_FLEX, NO_MIN_WIDTH]],
    ['no min-width: 0', '.crash-screen { flex: 1; }', [NO_MIN_WIDTH]],
    ['no flex: 1', '.crash-screen { min-width: 0; }', [NO_FLEX]],
    ['a min-width that only starts with 0', '.crash-screen { flex: 1; min-width: 0.5em; }', [NO_MIN_WIDTH]],
    ['a later rule that overrides flex', '.crash-screen { flex: 1; min-width: 0; }\n.crash-screen { flex: none; }', [NO_FLEX]],
  ])('refuses %s', (_, fixture, problems) => {
    expect(crashScreenProblems(fixture)).toEqual(problems)
  })
})
