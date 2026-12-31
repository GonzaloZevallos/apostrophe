/**
 * `SlidingRow.css` read as raw text: jsdom lays nothing out, so this proves only what the
 * stylesheet declares, not how the row moves or looks, where it stops or which rule wins. Each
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
const ACTION = `${ROW} ${ACTIONS} > ${ROW}__action`
/** The label `Boton` wraps a plain-text word in, a row of its own in app.css. */
const LABEL = `${ACTION} .boton__contenido`
const ICON = `${ACTION} svg`
const PRESSED = `${ACTION}:active:not(:disabled):not([aria-disabled='true'])`
const LAST = `${ACTION}:last-child`
const LAST_PRESSED = `${LAST}:active:not(:disabled):not([aria-disabled='true'])`
const LAST_DISABLED = `${LAST}:disabled`
const LAST_ARIA_DISABLED = `${LAST}[aria-disabled='true']`
const DISABLED = `${ACTION}:disabled`
const ARIA_DISABLED = `${ACTION}[aria-disabled='true']`
const CONTENT_FOCUS = `${ROW} ${CONTENT} :focus-visible`
const ACTION_FOCUS = `${ACTION}:focus-visible`
const ARIA_DISABLED_FOCUS = `${ARIA_DISABLED}:focus-visible`
/** The content's own link or button while the row is slid. */
const SLID = `${ROW}[data-list-row][data-slid] ${CONTENT} >`
const SLID_LINK = `${SLID} a`
const SLID_BUTTON = `${SLID} button`

/** The full slide. The group matches only with the option on and its one action available. */
const GROUP = `${ACTIONS}:has(> ${ROW}__marker + ${ROW}__action:is(a, button):not(:disabled):not([aria-disabled='true']))`
const MARKER = `${GROUP} > ${ROW}__marker`
const CLOSING_MARKER = `${ROW}[data-full-slide-closing] ${MARKER}`
const STUCK = `${GROUP} > ${ROW}__action`
const MOVED = `${ROW}[data-full-slide] ${STUCK}`
/** Weightless, so that the pressed rule's `transition: none` wins. */
const MOVING = `:where(${GROUP}) > ${ROW}__action`
/** Every selector the option adds: each may declare only what TABLE lists. */
const FULL_SLIDE = new Set([GROUP, MARKER, CLOSING_MARKER, STUCK, MOVED, MOVING])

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
  ['', ACTION, 'flex: none'],
  ['', ACTION, 'width: 80px'],
  ['', ACTION, 'min-width: var(--alto-tocable)'],
  ['', ACTION, 'min-height: var(--alto-tocable)'],
  ['', ACTION, 'height: auto'],
  ['', ACTION, 'box-sizing: border-box'],
  ['', ACTION, 'margin: 0'],
  ['', ACTION, 'border: 0'],
  ['', ACTION, 'border-radius: 0'],
  ['', ACTION, 'padding: var(--espacio-sm) var(--espacio-xs)'],
  ['', ACTION, 'display: flex'],
  ['', ACTION, 'flex-direction: column'],
  ['', ACTION, 'align-items: center'],
  ['', ACTION, 'justify-content: center'],
  ['', ACTION, 'text-align: center'],
  ['', ACTION, 'gap: var(--espacio-xs)'],
  ['', ACTION, 'white-space: normal'],
  ['', ACTION, 'overflow-wrap: anywhere'],
  ['', ACTION, 'font-size: 13px'],
  ['', ACTION, 'font-weight: 600'],
  ['', ACTION, 'background-color: var(--boton)'],
  ['', ACTION, 'color: var(--boton-texto)'],
  ['', ACTION, 'touch-action: manipulation'],
  ['', LAST, 'box-shadow: 100vw 0 0 100vw var(--boton)'],
  ['', LABEL, 'display: flex'],
  ['', LABEL, 'flex-direction: column'],
  ['', LABEL, 'align-items: center'],
  ['', LABEL, 'gap: var(--espacio-xs)'],
  ['', LABEL, 'white-space: normal'],
  ['', ICON, 'width: 20px'],
  ['', ICON, 'height: 20px'],
  ['', ICON, 'flex: none'],
  ['', ICON, 'margin: 0'],
  ['', PRESSED, 'background-color: var(--boton)'],
  ['', PRESSED, 'color: var(--boton-texto)'],
  ['', PRESSED, 'box-shadow: inset 0 0 0 3px var(--papel)'],
  ['', PRESSED, 'transform: none'],
  ['', PRESSED, 'transition: none'],
  ['', LAST_PRESSED, 'box-shadow: inset 0 0 0 3px var(--papel), 100vw 0 0 100vw var(--boton)'],
  ['', DISABLED, 'background-color: var(--acento-suave)'],
  ['', DISABLED, 'color: var(--acento)'],
  ['', DISABLED, 'opacity: 1'],
  ['', ARIA_DISABLED, 'background-color: var(--acento-suave)'],
  ['', ARIA_DISABLED, 'color: var(--acento)'],
  ['', ARIA_DISABLED, 'opacity: 1'],
  ['', LAST_DISABLED, 'box-shadow: 100vw 0 0 100vw var(--acento-suave)'],
  ['', LAST_ARIA_DISABLED, 'box-shadow: 100vw 0 0 100vw var(--acento-suave)'],
  ['', CONTENT_FOCUS, 'outline: 2px solid var(--acento)'],
  ['', CONTENT_FOCUS, 'outline-offset: -2px'],
  ['', ACTION_FOCUS, 'outline: 2px solid var(--boton-texto)'],
  ['', ACTION_FOCUS, 'outline-offset: -4px'],
  ['', ARIA_DISABLED_FOCUS, 'outline-color: var(--acento)'],
  ['', SLID_LINK, 'background-color: transparent'],
  ['', SLID_LINK, 'box-shadow: none'],
  ['', SLID_LINK, 'transform: none'],
  ['', SLID_BUTTON, 'background-color: transparent'],
  ['', SLID_BUTTON, 'box-shadow: none'],
  ['', SLID_BUTTON, 'transform: none'],
  ['', GROUP, 'width: 100%'],
  ['', GROUP, 'background-color: var(--boton)'],
  ['', GROUP, 'scroll-snap-align: none'],
  ['', MARKER, 'flex: none'],
  ['', MARKER, 'width: 80px'],
  ['', MARKER, 'margin-inline-end: -80px'],
  ['', MARKER, 'scroll-snap-align: end'],
  ['', CLOSING_MARKER, 'scroll-snap-align: none'],
  ['', STUCK, 'position: sticky'],
  ['', STUCK, 'left: calc(100% - 80px)'],
  ['', MOVED, 'left: 0'],
  [MOTION, MOVING, 'transition: left 150ms'],
]

/** The selectors the stylesheet may use for anything but the row itself. */
const LISTED = new Set(TABLE.map(([, selector]) => selector))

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

  // Closed list: the row itself is judged by the resting-point ban above; an action and the slid
  // content may declare only what TABLE lists, so no other size, weight, colour, outline or way of
  // cutting the word gets in.
  for (const { condition, selector, declarations } of rules) {
    if (stylesTheRow(selector)) continue
    if (!LISTED.has(selector)) {
      found.push(`${where(condition, selector)}: is not a listed selector`)
      continue
    }
    if (!selector.startsWith(ACTION) && !selector.startsWith(SLID) && !FULL_SLIDE.has(selector)) continue
    for (const declaration of declarations) {
      const listed = TABLE.some(([at, on, what]) => at === condition && on === selector && what === says(declaration))
      if (!listed) found.push(`${where(condition, selector)}: may not declare ${says(declaration)}`)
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

/** The shipped rules with the motion query taken off the one rule of `moved`. */
const outOfMotion = (moved: string) => () =>
  write(parse(css).map((rule) => (rule.condition === MOTION && rule.selector === moved ? { ...rule, condition: '' } : rule)))

const smoothForEveryone = outOfMotion(ROW)

const importantOnTheStrip = () =>
  changed(
    (rule) => rule.selector === STRIP,
    (declarations) =>
      declarations.map((candidate) => (candidate.property === 'flex' ? { ...candidate, important: true } : candidate)),
  )

describe('SlidingRow CSS', () => {
  test('the shipped stylesheet declares the geometry and the look, and breaks no ban', () => {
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
    [
      'a word that does not wrap',
      () => withRule(`${LABEL} { white-space: nowrap }`),
      `${LABEL}: may not declare white-space: nowrap`,
    ],
    [
      'a word cut with an ellipsis',
      () => withRule(`${LABEL} { text-overflow: ellipsis }`),
      `${LABEL}: may not declare text-overflow: ellipsis`,
    ],
    [
      'a line clamp on the word',
      () => withRule(`${LABEL} { -webkit-line-clamp: 2 }`),
      `${LABEL}: may not declare -webkit-line-clamp: 2`,
    ],
    [
      'another pixel size',
      () => withRule(`${ACTION} { font-size: 14px }`),
      `${ACTION}: may not declare font-size: 14px`,
    ],
    [
      'another font weight',
      () => withRule(`${ACTION} { font-weight: 700 }`),
      `${ACTION}: may not declare font-weight: 700`,
    ],
    [
      'another width on the pressed action',
      () => withRule(`${PRESSED} { width: 60px }`),
      `${PRESSED}: may not declare width: 60px`,
    ],
    [
      'another fill on the action',
      () => withRule(`${ACTION} { background-color: var(--superficie) }`),
      `${ACTION}: may not declare background-color: var(--superficie)`,
    ],
    [
      'an outline on the slid link',
      () => withRule(`${SLID_LINK} { outline: none }`),
      `${SLID_LINK}: may not declare outline: none`,
    ],
    [
      'an outline on the slid button',
      () => withRule(`${SLID_BUTTON} { outline: none }`),
      `${SLID_BUTTON}: may not declare outline: none`,
    ],
    [
      'a listed declaration inside a media query',
      () => withRule(`@media (min-width: 600px) { ${ACTION} { margin: 0 } }`),
      `@media (min-width: 600px) ${ACTION}: may not declare margin: 0`,
    ],
    [
      'the word styled without the prefix',
      () => withRule(`.boton__palabras { white-space: nowrap }`),
      '.boton__palabras: is not a listed selector',
    ],
    [
      'every child of the actions group',
      () => withRule(`${ACTIONS} > * { white-space: nowrap }`),
      `${ACTIONS} > *: is not a listed selector`,
    ],
    [
      'an action without the full prefix',
      () => withRule(`${ROW}__action { margin: 0 }`),
      `${ROW}__action: is not a listed selector`,
    ],
    [
      'an action that only names the row inside :is()',
      () => withRule(`${ROW}__action:is(${ROW} *) { gap: 4px }`),
      `${ROW}__action:is(${ROW} *): is not a listed selector`,
    ],
    ['another fill on the full slide group', () => withRule(`${GROUP} { opacity: 0.5 }`), `${GROUP}: may not declare opacity: 0.5`],
    ['a marker that takes width', () => withRule(`${MARKER} { margin: 0 }`), `${MARKER}: may not declare margin: 0`],
    [
      'a marker shown while the row closes',
      () => withRule(`${CLOSING_MARKER} { display: block }`),
      `${CLOSING_MARKER}: may not declare display: block`,
    ],
    ['a moved action off the edge of the content', () => withRule(`${MOVED} { right: 0 }`), `${MOVED}: may not declare right: 0`],
    ['a stuck action of another width', () => withRule(`${STUCK} { width: 100% }`), `${STUCK}: may not declare width: 100%`],
    ['a transition of everything', () => withRule(`${MOVING} { transition: all 1s }`), `${MOVING}: may not declare transition: all 1s`],
  ])('refuses %s', (_name, fault, problem) => {
    expect(problems(fault())).toEqual([problem])
  })

  test('refuses the move animated also for who asked for less motion', () => {
    expect(problems(outOfMotion(MOVING)())).toEqual([
      `${MOVING}: may not declare transition: left 150ms`,
      `${MOTION} ${MOVING}: lacks transition: left 150ms`,
    ])
  })

  test.each([
    `${ACTION} { padding: var(--espacio-sm) var(--espacio-xs); gap: var(--espacio-xs) }`,
    `${LABEL} { gap: var(--espacio-xs) }`,
  ])('leaves an action rule alone: %s', (rule) => {
    expect(problems(withRule(rule))).toEqual([])
  })
})
