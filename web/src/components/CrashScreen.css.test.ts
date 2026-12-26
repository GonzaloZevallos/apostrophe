/**
 * What `app.css` says about the crash card, read as raw text. Without `flex: 1; min-width: 0` the
 * card shrinks to the width of its sentence in a pane that is `display: contents` or a flex row,
 * and without the pane rule a dead copy of another screen stays beside it. Both must apply at
 * every width, so only a rule outside every at-rule counts. Go to Home sits outside the card, so
 * without its own rule it stretches across the pane and loses the side padding Reload gets inside.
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

/** What `selector`'s rules fail to declare of `expected`, the last declaration of each property winning. */
function problemsOf(source: string, selector: string, expected: Record<string, string>): string[] {
  const declared = new Map<string, string>()
  for (const rule of topLevelRules(source)) {
    if (!rule.selector.split(',').some((part) => part.trim() === selector)) continue
    for (const declaration of rule.body.split(';')) {
      const colon = declaration.indexOf(':')
      if (colon === -1) continue
      declared.set(declaration.slice(0, colon).trim(), declaration.slice(colon + 1).trim())
    }
  }
  return Object.entries(expected)
    .filter(([property, value]) => declared.get(property) !== value)
    .map(([property, value]) => `${selector}: ${property} is not ${value}`)
}

function crashScreenProblems(source: string): string[] {
  return problemsOf(source, '.crash-screen', { flex: '1', 'min-width': '0' })
}

/** The dead panes a crashed route can leave: each hidden only where the card is in the column. */
const DEAD_PANES = [
  '.columna-principal:has(.crash-screen) .behind-pane',
  '.columna-principal:has(.crash-screen) .cobro-paneles > [inert]',
  '.columna-principal:has(.crash-screen) .variedades-paneles > [inert]',
]

function paneProblems(source: string): string[] {
  return DEAD_PANES.flatMap((selector) => problemsOf(source, selector, { display: 'none' }))
}

const GO_HOME = '.crash-screen .cuerpo > .boton'

function goHomeProblems(source: string): string[] {
  return problemsOf(source, GO_HOME, { 'align-self': 'center', padding: '0 var(--espacio-xxl)' })
}

const NO_CENTRE = `${GO_HOME}: align-self is not center`
const NO_PADDING = `${GO_HOME}: padding is not 0 var(--espacio-xxl)`

const NO_FLEX = '.crash-screen: flex is not 1'
const NO_MIN_WIDTH = '.crash-screen: min-width is not 0'

const hidden = (selectors: string[]) => `${selectors.join(',\n')} { display: none; }`
const notHidden = (index: number) => `${DEAD_PANES[index]}: display is not none`
const [BEHIND = '', COBRO = '', VARIETIES = ''] = DEAD_PANES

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

  test('the shipped stylesheet hides every dead pane beside the card, at every width', () => {
    expect(paneProblems(css)).toEqual([])
  })

  test.each([
    ['a pane selector left out', hidden([BEHIND, COBRO]), [notHidden(2)]],
    ['the rule only inside a media query', `@media (max-width: 899.98px) { ${hidden(DEAD_PANES)} }`, [notHidden(0), notHidden(1), notHidden(2)]],
    ['a sibling combinator in place of :has', hidden([BEHIND, COBRO, '.crash-screen ~ [inert]']), [notHidden(2)]],
    ['a later rule that shows a pane again', `${hidden(DEAD_PANES)}\n${COBRO} { display: block; }`, [notHidden(1)]],
    ['a pane that is only faded', `${hidden([COBRO, VARIETIES])}\n${BEHIND} { opacity: 0; }`, [notHidden(0)]],
  ])('refuses %s', (_, fixture, problems) => {
    expect(paneProblems(fixture)).toEqual(problems)
  })

  test('the shipped stylesheet centres Go to Home under the card, padded like Reload', () => {
    expect(goHomeProblems(css)).toEqual([])
  })

  test.each([
    ['no align-self', `${GO_HOME} { padding: 0 var(--espacio-xxl); }`, [NO_CENTRE]],
    ['no padding', `${GO_HOME} { align-self: center; }`, [NO_PADDING]],
    ['a smaller padding', `${GO_HOME} { align-self: center; padding: 0 var(--espacio-lg); }`, [NO_PADDING]],
    ['the rule only inside a media query', `@media (min-width: 900px) { ${GO_HOME} { align-self: center; padding: 0 var(--espacio-xxl); } }`, [NO_CENTRE, NO_PADDING]],
  ])('refuses %s', (_, fixture, problems) => {
    expect(goHomeProblems(fixture)).toEqual(problems)
  })
})
