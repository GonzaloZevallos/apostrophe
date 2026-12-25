/**
 * The account heading line's rules as `app.css` declares them, read as raw text. No browser draws
 * the failure message yet, so a rule dropped from the stylesheet fails here by name.
 */

import { describe, expect, test } from 'vitest'
import css from '../../styles/app.css?raw'

const LINE = '.cuenta-cliente__linea'
const TEXT = `${LINE} > .rotulo`
const HEADING_WITH_MESSAGE = `${LINE} > h2:not(:only-child)`
const MESSAGE = '.cuenta-cliente__aviso'
const ICON = `${MESSAGE} > .aviso-ambar__icono`
const SENTENCE = '.cuenta-cliente__frase'
const SHORT_SENTENCE = '.cuenta-cliente__frase--corta'

interface Rule {
  selectors: string[]
  body: string
}

function rulesOf(source: string): Rule[] {
  const stripped = source.replace(/\/\*[\s\S]*?\*\//g, '')
  return [...stripped.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((rule) => ({
    selectors: (rule[1] ?? '').split(',').map((part) => part.trim()),
    body: rule[2] ?? '',
  }))
}

/** What the line's rules fail to say, as a list of problems. */
function lineProblems(source: string): string[] {
  const rules = rulesOf(source)
  const problems: string[] = []
  const bodyOf = (selector: string) =>
    rules
      .filter((rule) => rule.selectors.includes(selector))
      .map((rule) => rule.body)
      .join(';\n')
  const declares = (selector: string, property: string, value: string) => {
    if (!new RegExp(`(^|[\\s;])${property}:\\s*${value}\\s*(;|$)`).test(bodyOf(selector))) {
      problems.push(`${selector}: no ${property}: ${value.replace(/\\/g, '')}`)
    }
  }

  declares(LINE, 'container-type', 'inline-size')
  declares(LINE, 'container-name', '[a-z][a-z-]*')
  declares(LINE, 'font-size', '14px')
  declares(LINE, 'padding', '18px 0 6px')
  declares(LINE, 'display', 'flex')
  declares(LINE, 'gap', 'var\\(--espacio-sm\\)')
  declares(TEXT, 'margin', '0')
  declares(HEADING_WITH_MESSAGE, 'flex', 'none')
  declares(HEADING_WITH_MESSAGE, 'white-space', 'nowrap')
  declares(MESSAGE, 'display', 'flex')
  declares(MESSAGE, 'align-items', 'center')
  declares(MESSAGE, 'gap', 'var\\(--espacio-xs\\)')
  declares(MESSAGE, 'min-width', '0')
  declares(MESSAGE, 'color', 'var\\(--deuda\\)')
  declares(ICON, 'margin-block', 'calc\\(-1 \\* var\\(--espacio-xs\\)\\)')
  declares(SENTENCE, 'min-width', '0')
  declares(SENTENCE, 'overflow', 'hidden')
  declares(SENTENCE, 'text-overflow', 'ellipsis')
  declares(SENTENCE, 'white-space', 'nowrap')
  declares(SHORT_SENTENCE, 'display', 'none')

  // `text-overflow` does not reach flex items, and a clipping row would cut the icon.
  if (/(^|[\s;])overflow:/.test(bodyOf(MESSAGE))) problems.push(`${MESSAGE}: clips the row`)

  // With no message the heading shrinks and wraps as any text does.
  const holdsStill = /(^|[\s;])(flex:\s*(none|\d+\s+0\b)|flex-shrink:\s*0|white-space:\s*(nowrap|pre\b))/
  for (const rule of rules) {
    for (const selector of rule.selectors) {
      if (selector.startsWith(LINE) && selector !== HEADING_WITH_MESSAGE && holdsStill.test(rule.body)) {
        problems.push(`${selector}: stops the heading shrinking or wrapping with no message beside it`)
      }
    }
  }
  return problems
}

describe('account heading line CSS', () => {
  test('the shipped stylesheet declares the line as planned', () => {
    expect(lineProblems(css)).toEqual([])
  })

  test('refuses an unnamed container, a clipped row, a shown short sentence and a heading that never wraps', () => {
    const bad = `
      ${LINE} { container-type: inline-size; padding: 18px 0; white-space: nowrap; }
      ${TEXT} { margin: 0; flex: none; }
      ${MESSAGE} { display: flex; overflow: hidden; }
      ${ICON} { margin-block: 0; }
      ${SENTENCE} { overflow: hidden; white-space: nowrap; }
      ${SHORT_SENTENCE} { display: block; }
    `
    const problems = lineProblems(bad)

    expect(problems).toContain(`${LINE}: no container-name: [a-z][a-z-]*`)
    expect(problems).toContain(`${LINE}: no font-size: 14px`)
    expect(problems).toContain(`${LINE}: no padding: 18px 0 6px`)
    expect(problems).toContain(`${MESSAGE}: clips the row`)
    expect(problems).toContain(`${ICON}: no margin-block: calc(-1 * var(--espacio-xs))`)
    expect(problems).toContain(`${SENTENCE}: no text-overflow: ellipsis`)
    expect(problems).toContain(`${SENTENCE}: no min-width: 0`)
    expect(problems).toContain(`${SHORT_SENTENCE}: no display: none`)
    expect(problems).toContain(`${LINE}: stops the heading shrinking or wrapping with no message beside it`)
    expect(problems).toContain(`${TEXT}: stops the heading shrinking or wrapping with no message beside it`)
  })
})
