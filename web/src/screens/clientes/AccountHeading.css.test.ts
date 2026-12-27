/**
 * The account heading line's rules as `app.css` declares them, read as raw text, so a rule dropped
 * from the stylesheet, or a sentence swap moved out of its container step, fails here by name. What
 * the line looks like is measured in `e2e/customers.spec.ts`.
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
const LONG_SENTENCE = '.cuenta-cliente__frase--larga'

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

/** An `@container linea-cuenta` rule whose only condition is an `em` max-width, with its body. */
const STEP = /@container\s+linea-cuenta\s*\(max-width:\s*\d+(?:\.\d+)?em\)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g

/** What is wrong with the swap of the long sentence for the short one, as a list of problems. */
function swapProblems(source: string): string[] {
  const stripped = source.replace(/\/\*[\s\S]*?\*\//g, '')
  const steps = [...stripped.matchAll(STEP)]
  const step = steps[0]
  if (steps.length !== 1 || step === undefined) return [`${steps.length} em steps of linea-cuenta, not one`]

  const problems: string[] = []
  const displays = (rules: Rule[], selector: string) =>
    rules
      .filter((rule) => rule.selectors.includes(selector))
      .flatMap((rule) => [...rule.body.matchAll(/(?:^|[\s;])display:\s*([a-z-]+)/g)].map((found) => found[1]))
  const inside = rulesOf(step[1] ?? '')
  if (displays(inside, LONG_SENTENCE).join() !== 'none') problems.push('the step does not hide the long sentence')
  const short = displays(inside, SHORT_SENTENCE)
  if (short.length !== 1 || short[0] === 'none') problems.push('the step does not show the short sentence')

  // A container query adds no specificity: the base rule that hides the short sentence comes first.
  const before = rulesOf(stripped.slice(0, step.index))
  if (!displays(before, SHORT_SENTENCE).includes('none')) problems.push('the step is not after the base rule')

  const outside = rulesOf(stripped.slice(0, step.index) + stripped.slice(step.index + step[0].length))
  if (displays(outside, LONG_SENTENCE).length > 0 || displays(outside, SHORT_SENTENCE).join() !== 'none') {
    problems.push('the sentences are swapped outside the step')
  }
  return problems
}

describe('account heading sentence swap CSS', () => {
  const BASE = `${SHORT_SENTENCE} { display: none; }`
  const SWAP = `${LONG_SENTENCE} { display: none; } ${SHORT_SENTENCE} { display: block; }`
  const step = (width: string) => `@container linea-cuenta (max-width: ${width}) { ${SWAP} }`

  test('the shipped stylesheet swaps them in one step after the base rule', () => {
    expect(swapProblems(css)).toEqual([])
  })

  test('accepts the base rule followed by one em step', () => {
    expect(swapProblems(`${BASE} ${step('20em')}`)).toEqual([])
  })

  test.each([
    { title: 'no step', source: BASE, problem: '0 em steps of linea-cuenta, not one' },
    { title: 'a px step', source: `${BASE} ${step('300px')}`, problem: '0 em steps of linea-cuenta, not one' },
    { title: 'two steps', source: `${BASE} ${step('20em')} ${step('10em')}`, problem: '2 em steps of linea-cuenta, not one' },
    { title: 'an unconditional swap', source: `${BASE} ${SWAP} ${step('20em')}`, problem: 'the sentences are swapped outside the step' },
    { title: 'a step before the base rule', source: `${step('20em')} ${BASE}`, problem: 'the step is not after the base rule' },
    {
      title: 'a step that hides nothing',
      source: `${BASE} @container linea-cuenta (max-width: 20em) { ${SHORT_SENTENCE} { display: block; } }`,
      problem: 'the step does not hide the long sentence',
    },
    {
      title: 'a step that shows nothing',
      source: `${BASE} @container linea-cuenta (max-width: 20em) { ${LONG_SENTENCE} { display: none; } }`,
      problem: 'the step does not show the short sentence',
    },
  ])('rejects $title', ({ source, problem }) => {
    expect(swapProblems(source)).toContain(problem)
  })
})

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
