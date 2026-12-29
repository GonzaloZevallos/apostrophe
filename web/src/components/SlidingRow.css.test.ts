/**
 * `SlidingRow.css` read as raw text: jsdom lays nothing out, so this proves only what the
 * stylesheet declares, not how the row moves, where it stops or which rule wins. Each
 * declaration is matched by its enclosing at-rule, its selector and the whole declaration.
 */

import { describe, expect, test } from 'vitest'
import css from './SlidingRow.css?raw'

interface Declaration {
  property: string
  value: string
  important: boolean
}

interface Rule {
  /** The enclosing at-rules, empty outside one. */
  condition: string
  selector: string
  declarations: Declaration[]
}

const MOTION = '@media (prefers-reduced-motion: no-preference)'

const ROW = '.sliding-row'
const SCROLLBAR = `${ROW}::-webkit-scrollbar`
const STRIP = `${ROW}__strip`
const CONTENT = `${ROW}__content`
const ACTIONS = `${ROW}__actions`

type Expected = readonly [condition: string, selector: string, declaration: string]

const TABLE: readonly Expected[] = [
  ['', ROW, 'display: flex'],
  ['', ROW, 'align-items: stretch'],
  ['', ROW, 'overflow-x: auto'],
  ['', ROW, 'overflow-y: hidden'],
  ['', ROW, 'scroll-snap-type: x mandatory'],
  ['', ROW, 'overscroll-behavior-x: contain'],
  ['', ROW, 'isolation: isolate'],
  ['', ROW, 'scrollbar-width: none'],
  ['', ROW, 'margin-inline: calc(-1 * var(--margen-pantalla))'],
  ['', SCROLLBAR, 'display: none'],
  [MOTION, ROW, 'scroll-behavior: smooth'],
  ['', STRIP, 'flex: none'],
  ['', STRIP, 'width: var(--margen-pantalla)'],
  ['', STRIP, 'margin-inline-end: calc(-1 * var(--margen-pantalla))'],
  ['', STRIP, 'position: sticky'],
  ['', STRIP, 'left: 0'],
  ['', STRIP, 'touch-action: pan-y'],
  ['', STRIP, 'z-index: 1'],
  ['', CONTENT, 'flex: 0 0 100%'],
  ['', CONTENT, 'box-sizing: border-box'],
  ['', CONTENT, 'min-width: 0'],
  ['', CONTENT, 'scroll-snap-align: start'],
  ['', CONTENT, 'isolation: isolate'],
  ['', CONTENT, 'padding-inline: var(--margen-pantalla)'],
  ['', ACTIONS, 'display: flex'],
  ['', ACTIONS, 'align-items: stretch'],
  ['', ACTIONS, 'flex: none'],
  ['', ACTIONS, 'scroll-snap-align: end'],
]

/** What would move the resting point of the row, whatever its value. */
const MOVES_THE_ROW = /^(gap|column-gap|padding(-inline(-start|-end)?|-left|-right)?|scroll-padding(-.+)?)$/

const squash = (text: string) => text.replace(/\s+/g, ' ').trim()
const stripComments = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, '')

/** `text` cut wherever `separator` matches outside parentheses and brackets. */
function splitOutside(text: string, separator: RegExp): string[] {
  const parts: string[] = []
  let depth = 0
  let from = 0
  for (let at = 0; at < text.length; at += 1) {
    const ch = text[at] ?? ''
    if ('(['.includes(ch)) depth += 1
    else if (')]'.includes(ch)) depth -= 1
    else if (depth === 0 && separator.test(ch)) {
      parts.push(text.slice(from, at))
      from = at + 1
    }
  }
  parts.push(text.slice(from))
  return parts.map((part) => part.trim()).filter((part) => part !== '')
}

function declarationOf(text: string): Declaration {
  const colon = text.indexOf(':')
  const value = text.slice(colon + 1)
  const important = /!\s*important\s*$/i
  return {
    property: text.slice(0, colon).trim().toLowerCase(),
    value: value.replace(important, '').trim(),
    important: important.test(value),
  }
}

/** The rules of a stylesheet, one per selector, a nested rule under its parent's selector. */
function parse(source: string): Rule[] {
  const text = stripComments(source)
  const rules: Rule[] = []
  const root = { condition: '', selectors: [''], declarations: [] as Declaration[] }
  const open = [root]
  let start = 0
  for (const mark of text.matchAll(/[{};]/g)) {
    const chunk = squash(text.slice(start, mark.index))
    start = mark.index + 1
    const scope = open.at(-1) ?? root
    if (mark[0] === '{') {
      const atRule = chunk.startsWith('@')
      open.push({
        condition: atRule ? squash(`${scope.condition} ${chunk}`) : scope.condition,
        selectors: atRule
          ? scope.selectors
          : scope.selectors.flatMap((parent) =>
              splitOutside(chunk, /,/).map((child) => {
                if (parent === '') return child
                return child.includes('&') ? child.replaceAll('&', parent) : `${parent} ${child}`
              }),
            ),
        declarations: [],
      })
      continue
    }
    if (chunk !== '') scope.declarations.push(declarationOf(chunk))
    if (mark[0] !== '}') continue
    open.pop()
    if (scope.declarations.length === 0) continue
    for (const selector of scope.selectors) {
      rules.push({ condition: scope.condition, selector, declarations: scope.declarations })
    }
  }
  return rules
}

function write(rules: readonly Rule[]): string {
  return rules
    .map(({ condition, selector, declarations }) => {
      const body = declarations
        .map(({ property, value, important }) => `${property}: ${value}${important ? ' !important' : ''};`)
        .join(' ')
      const rule = `${selector} { ${body} }`
      return condition === '' ? rule : `${condition} { ${rule} }`
    })
    .join('\n')
}

/** Whether the element `selector` styles is the row itself: its last compound, never an ancestor. */
function stylesTheRow(selector: string): boolean {
  const subject = splitOutside(selector, /[\s>+~]/).at(-1) ?? ''
  if (/::|:(before|after|first-line|first-letter)(?![\w-])/.test(subject)) return false
  if (/\.sliding-row(?![\w-])/.test(subject.replace(/\([^()]*\)/g, ''))) return true
  return [...subject.matchAll(/:(?:is|where)\(([^()]*)\)/g)].some((group) =>
    splitOutside(group[1] ?? '', /,/).some(stylesTheRow),
  )
}

const says = ({ property, value }: Declaration) => `${property}: ${value}`
const where = (condition: string, selector: string) => squash(`${condition} ${selector}`)

/** What the stylesheet fails to declare, or declares and may not, as a list of problems. */
function problems(source: string): string[] {
  const found: string[] = []
  const rules = parse(source)
  const smoothForAll = new Set<string>()

  for (const { condition, selector, declarations } of rules) {
    for (const declaration of declarations) {
      if (says(declaration) === 'scroll-behavior: smooth' && condition !== MOTION) {
        smoothForAll.add(selector)
        found.push(`${where(condition, selector)}: scrolls smoothly outside ${MOTION}`)
      }
      if (MOVES_THE_ROW.test(declaration.property) && stylesTheRow(selector)) {
        found.push(`${where(condition, selector)}: ${declaration.property} moves the resting point`)
      }
    }
  }

  for (const [condition, selector, declaration] of TABLE) {
    const declared = rules.some(
      (rule) =>
        rule.condition === condition &&
        rule.selector === selector &&
        rule.declarations.some((candidate) => says(candidate) === declaration),
    )
    if (declared || (declaration === 'scroll-behavior: smooth' && smoothForAll.has(selector))) continue
    found.push(`${where(condition, selector)}: lacks ${declaration}`)
  }

  const code = stripComments(source)
  if (/!\s*important/i.test(code)) found.push('uses !important')
  const hex = /#[0-9a-fA-F]{3,8}\b/.exec(code)
  if (hex) found.push(`uses the hex colour ${hex[0]}`)
  return found
}

/** The shipped rules with `change` made to the declarations of the one rule that `matches`. */
function changed(matches: (rule: Rule) => boolean, change: (declarations: Declaration[]) => Declaration[]): string {
  const rules = parse(css)
  expect(rules.filter(matches)).toHaveLength(1)
  return write(rules.map((rule) => (matches(rule) ? { ...rule, declarations: change(rule.declarations) } : rule)))
}

const withRule = (rule: string) => `${css}\n${rule}`

const smoothForEveryone = () =>
  write(parse(css).map((rule) => (rule.condition === MOTION ? { ...rule, condition: '' } : rule)))

const importantOnTheStrip = () =>
  changed(
    (rule) => rule.selector === STRIP,
    (declarations) =>
      declarations.map((candidate) => (candidate.property === 'flex' ? { ...candidate, important: true } : candidate)),
  )

describe('SlidingRow CSS', () => {
  test('the shipped stylesheet declares the geometry and breaks no ban', () => {
    expect(problems(css)).toEqual([])
  })

  test('the shipped stylesheet, parsed and written back, still has no problem', () => {
    expect(problems(write(parse(css)))).toEqual([])
  })

  test.each(TABLE)('refuses the stylesheet without %s %s { %s }', (condition, selector, declaration) => {
    const source = changed(
      (rule) =>
        rule.condition === condition &&
        rule.selector === selector &&
        rule.declarations.some((candidate) => says(candidate) === declaration),
      (declarations) => declarations.filter((candidate) => says(candidate) !== declaration),
    )

    expect(problems(source)).toEqual([`${where(condition, selector)}: lacks ${declaration}`])
  })

  test.each([
    ['a gap on the row', () => withRule(`${ROW} { gap: 8px }`), `${ROW}: gap moves the resting point`],
    [
      'a column gap on the row',
      () => withRule(`${ROW} { column-gap: 8px }`),
      `${ROW}: column-gap moves the resting point`,
    ],
    [
      'inline padding on the row',
      () => withRule(`${ROW} { padding-inline: 8px }`),
      `${ROW}: padding-inline moves the resting point`,
    ],
    ['a padding shorthand', () => withRule(`${ROW} { padding: 0 8px }`), `${ROW}: padding moves the resting point`],
    [
      'start padding',
      () => withRule(`${ROW} { padding-inline-start: 8px }`),
      `${ROW}: padding-inline-start moves the resting point`,
    ],
    [
      'end padding',
      () => withRule(`${ROW} { padding-inline-end: 8px }`),
      `${ROW}: padding-inline-end moves the resting point`,
    ],
    ['left padding', () => withRule(`${ROW} { padding-left: 8px }`), `${ROW}: padding-left moves the resting point`],
    ['right padding', () => withRule(`${ROW} { padding-right: 0 }`), `${ROW}: padding-right moves the resting point`],
    [
      'scroll padding on the row',
      () => withRule(`${ROW} { scroll-padding: 8px }`),
      `${ROW}: scroll-padding moves the resting point`,
    ],
    [
      'a scroll padding longhand',
      () => withRule(`${ROW} { scroll-padding-inline-start: 8px }`),
      `${ROW}: scroll-padding-inline-start moves the resting point`,
    ],
    [
      'a gap under an ancestor',
      () => withRule(`.lista ${ROW}:hover { gap: 8px }`),
      `.lista ${ROW}:hover: gap moves the resting point`,
    ],
    [
      'a gap on a nested row',
      () => withRule(`.lista { > ${ROW} { gap: 8px } }`),
      `.lista > ${ROW}: gap moves the resting point`,
    ],
    [
      'a gap through :is()',
      () => withRule(`.lista :is(${ROW}) { gap: 8px }`),
      `.lista :is(${ROW}): gap moves the resting point`,
    ],
    [
      'padding inside an at-rule',
      () => withRule(`@media (min-width: 600px) { ${ROW} { padding-right: 8px } }`),
      `@media (min-width: 600px) ${ROW}: padding-right moves the resting point`,
    ],
    ['a hex colour', () => withRule(`${STRIP} { background: #ffffff }`), 'uses the hex colour #ffffff'],
    ['smooth scrolling moved out of its media query', smoothForEveryone, `${ROW}: scrolls smoothly outside ${MOTION}`],
    ['!important on a listed declaration', importantOnTheStrip, 'uses !important'],
  ])('refuses %s', (_name, fault, problem) => {
    expect(problems(fault())).toEqual([problem])
  })

  test.each([
    `${ROW} ${ACTIONS} > ${ROW}__action { padding: 0 8px; gap: 4px }`,
    `${ROW}__action:is(${ROW} *) { gap: 4px }`,
  ])('leaves an action rule alone: %s', (rule) => {
    expect(problems(withRule(rule))).toEqual([])
  })
})
