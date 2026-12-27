/**
 * `SearchField`'s rules as `app.css` declares them, read as raw text by selector: jsdom lays
 * nothing out, and no scan of the built front sees the pressed Clear, since a field is empty
 * at rest. `e2e/pressed.spec.ts` measures that press on the built front.
 */

import { describe, expect, test } from 'vitest'
import css from '../styles/app.css?raw'

const STRIPPED = css.replace(/\/\*[\s\S]*?\*\//g, '')

/** Every declaration body written for exactly `selector`, in any order and any rule list, joined. */
export function bodiesOf(source: string, selector: string): string {
  const bodies: string[] = []
  for (const rule of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = (rule[1] ?? '').split(',').map((part) => part.trim())
    if (selectors.includes(selector)) bodies.push(rule[2] ?? '')
  }
  return bodies.join('\n')
}

const CLEAR = '.search-field__clear'
const PRESSED = `${CLEAR}:active:not(:disabled):not([aria-disabled='true'])`
const DISC = `${PRESSED}::before`

/** The comma-parts of a rule's selector, leaving the lists inside `:is(...)` and `:not(...)` whole. */
function selectorParts(selector: string): string[] {
  const parts: string[] = []
  let depth = 0
  let from = 0
  for (let at = 0; at < selector.length; at += 1) {
    const ch = selector[at] ?? ''
    if ('(['.includes(ch)) depth += 1
    else if (')]'.includes(ch)) depth -= 1
    else if (ch === ',' && depth === 0) {
      parts.push(selector.slice(from, at))
      from = at + 1
    }
  }
  parts.push(selector.slice(from))
  return parts.map((part) => part.trim())
}

/**
 * The selectors that paint a fill on the Clear button itself: any background in an `:active`
 * one, a non-transparent one otherwise. Its `::before` is the disc, not the button.
 */
function paintedButton(source: string): string[] {
  const found: string[] = []
  for (const rule of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const fills = [...(rule[2] ?? '').matchAll(/(?:^|[;\s])background(?:-color|-image)?\s*:\s*([^;]+)/g)].map((match) =>
      (match[1] ?? '').trim(),
    )
    for (const part of selectorParts(rule[1] ?? '')) {
      if (!/\.search-field__clear(?![\w-])/.test(part) || part.endsWith('::before')) continue
      const painted = part.includes(':active') ? fills.length > 0 : fills.some((fill) => !/^(transparent|none)$/.test(fill))
      if (painted) found.push(part)
    }
  }
  return found
}

/** What Clear's pressed cue fails to say: a disc inside the button, and no fill on the button. */
export function pressedProblems(source: string): string[] {
  const problems: string[] = []
  const expectIn = (selector: string, pattern: RegExp, what: string) => {
    if (!pattern.test(bodiesOf(source, selector))) problems.push(`${selector}: ${what}`)
  }
  expectIn(CLEAR, /(^|[;\s])isolation:\s*isolate/, 'has no isolation: isolate')
  expectIn(PRESSED, /(^|[;\s])transform:\s*scale\(0\.98\)/, 'does not scale to 0.98')
  expectIn(PRESSED, /(^|[;\s])transition:\s*none/, 'has no transition: none')
  expectIn(DISC, /(^|[;\s])content:\s*''/, "has no content: ''")
  expectIn(DISC, /(^|[;\s])position:\s*absolute/, 'is not position: absolute')
  expectIn(DISC, /(^|[;\s])border-radius:\s*50%/, 'is not round (border-radius: 50%)')
  expectIn(DISC, /(^|[;\s])background-color:\s*var\(--linea\)/, 'background-color is not var(--linea)')
  expectIn(DISC, /(^|[;\s])z-index:\s*-1(?![\d.])/, 'is not behind the × (z-index: -1)')
  expectIn(DISC, /(^|[;\s])pointer-events:\s*none/, 'takes pointer events')
  const inset = /(?:^|[;\s])inset:\s*(\d+(?:\.\d+)?)px\s*(?:;|$)/.exec(bodiesOf(source, DISC).trim())?.[1]
  if (inset === undefined || Number(inset) < 9) problems.push(`${DISC}: inset is not at least 9px`)
  for (const selector of paintedButton(source)) problems.push(`${selector}: paints a background on the button`)
  return problems
}

/** What the `.search-field*` rules fail to say, as a list of problems. */
export function fieldProblems(source: string): string[] {
  const problems: string[] = []
  const expectIn = (selector: string, pattern: RegExp, what: string) => {
    if (!pattern.test(bodiesOf(source, selector))) problems.push(`${selector}: ${what}`)
  }
  const root = bodiesOf(source, '.search-field')
  if (root === '') problems.push('.search-field: no rule')
  if (/(^|[\s;{-])border(-[a-z-]+)?\s*:/.test(root)) problems.push('.search-field: carries a border')
  expectIn('.search-field', /position:\s*relative/, 'is not position: relative')

  const input = '.search-field__input'
  expectIn(input, /box-sizing:\s*border-box/, 'is not border-box')
  expectIn(input, /(^|[\s;])height:\s*var\(--alto-tocable\)/, 'height is not var(--alto-tocable)')
  expectIn(input, /(^|[\s;])border:\s*1px solid var\(--linea\)/, 'has no 1px --linea border')
  expectIn(input, /border-radius:\s*var\(--radio-campo\)/, 'has no --radio-campo radius')
  expectIn(input, /background:\s*var\(--superficie\)/, 'has no --superficie background')
  expectIn(input, /color:\s*var\(--tinta\)/, 'text is not --tinta')
  expectIn(input, /font-size:\s*16px/, 'text is not 16px')
  expectIn(input, /padding-right:\s*var\(--alto-tocable\)/, 'padding-right is not Clear\'s width')
  expectIn(input, /(^|[\s;])appearance:\s*none/, 'has no appearance: none')

  expectIn(`${input}::placeholder`, /color:\s*var\(--tinta2\)/, 'placeholder is not --tinta2')
  expectIn(`${input}::placeholder`, /opacity:\s*1(?![\d.])/, 'placeholder opacity is not 1')
  expectIn(`${input}::placeholder`, /font-size:\s*16px/, 'placeholder is not 16px')
  expectIn(`${input}::-webkit-search-cancel-button`, /appearance:\s*none/, 'native cancel button is not hidden')
  expectIn(`${input}::-webkit-search-decoration`, /appearance:\s*none/, 'native decoration is not hidden')

  expectIn('.search-field__icon', /pointer-events:\s*none/, 'icon takes pointer events')

  const clear = CLEAR
  expectIn(clear, /(^|[\s;])width:\s*var\(--alto-tocable\)/, 'width is not 44px')
  expectIn(clear, /min-width:\s*var\(--alto-tocable\)/, 'min-width is not 44px')
  expectIn(clear, /(^|[\s;])top:\s*0/, 'is not pinned to the top')
  expectIn(clear, /(^|[\s;])bottom:\s*0/, 'is not pinned to the bottom (44px tall)')
  expectIn(clear, /(^|[\s;])right:\s*0/, 'is not over the input\'s right edge')
  expectIn(clear, /border-radius:\s*0 var\(--radio-campo\) var\(--radio-campo\) 0/, 'has not the input\'s right-hand radius')
  expectIn(clear, /(^|[\s;])user-select:\s*none/, 'has no user-select: none')
  expectIn(clear, /touch-action:\s*manipulation/, 'has no touch-action: manipulation')
  expectIn(clear, /-webkit-tap-highlight-color:\s*transparent/, 'has a tap highlight')
  problems.push(...pressedProblems(source))

  const all = ['.search-field', input, `${input}::placeholder`, '.search-field__icon', clear, PRESSED, DISC]
    .map((selector) => bodiesOf(source, selector))
    .join('\n')
  if (/#[0-9a-fA-F]{3,8}\b/.test(all)) problems.push('a hex colour in the search-field rules')
  return problems
}

describe('SearchField CSS', () => {
  test('the shipped stylesheet declares the field as planned', () => {
    expect(fieldProblems(STRIPPED)).toEqual([])
  })

  test('refuses a field with a border on the wrapper, a 15px input and a native cancel button', () => {
    const bad = `
      .search-field { position: relative; border: 1px solid var(--linea); }
      .search-field__input { box-sizing: border-box; height: 40px; font-size: 15px; }
      .search-field__clear { width: 30px; }
      .search-field__clear:active { background: #ccc; }
    `
    const problems = fieldProblems(bad)
    expect(problems).toContain('.search-field: carries a border')
    expect(problems).toContain('.search-field__input: text is not 16px')
    expect(problems).toContain('.search-field__input: height is not var(--alto-tocable)')
    expect(problems).toContain('.search-field__input::-webkit-search-cancel-button: native cancel button is not hidden')
    expect(problems).toContain('.search-field__clear: width is not 44px')
    expect(problems).toContain('.search-field__clear:active: paints a background on the button')
  })

  test('finds a declaration in a selector list and out of order', () => {
    const source = `.a, .search-field__clear { top: 0 } .b { color: red } .search-field__clear { right: 0 }`
    expect(bodiesOf(source, '.search-field__clear')).toMatch(/top: 0[\s\S]*right: 0/)
  })

  const GOOD = `
    .search-field__clear { isolation: isolate; background: transparent; }
    ${PRESSED} { transform: scale(0.98); transition: none; }
    ${DISC} {
      content: '';
      position: absolute;
      inset: 9px;
      border-radius: 50%;
      background-color: var(--linea);
      z-index: -1;
      pointer-events: none;
    }
  `

  test('accepts a transparent button with a disc behind the ×', () => {
    expect(pressedProblems(GOOD)).toEqual([])
    expect(pressedProblems(GOOD.replace('inset: 9px', 'inset: 10px'))).toEqual([])
  })

  test.each([
    ['isolation: isolate;', '.search-field__clear: has no isolation: isolate'],
    ['transform: scale(0.98);', `${PRESSED}: does not scale to 0.98`],
    ['transition: none;', `${PRESSED}: has no transition: none`],
    ["content: '';", `${DISC}: has no content: ''`],
    ['position: absolute;', `${DISC}: is not position: absolute`],
    ['border-radius: 50%;', `${DISC}: is not round (border-radius: 50%)`],
    ['background-color: var(--linea);', `${DISC}: background-color is not var(--linea)`],
    ['z-index: -1;', `${DISC}: is not behind the × (z-index: -1)`],
    ['pointer-events: none;', `${DISC}: takes pointer events`],
    ['inset: 9px;', `${DISC}: inset is not at least 9px`],
  ])('refuses a pressed cue without %s', (declaration, problem) => {
    expect(pressedProblems(GOOD.replace(declaration, ''))).toEqual([problem])
  })

  test('refuses a disc 8px in, which would be seen 7px from the field\'s border', () => {
    expect(pressedProblems(GOOD.replace('inset: 9px', 'inset: 8px'))).toEqual([`${DISC}: inset is not at least 9px`])
  })

  test.each([
    ['its own pressed rule', `${PRESSED} { background-color: var(--linea) }`, PRESSED],
    ['a transparent pressed fill', `${CLEAR}:active { background: transparent }`, `${CLEAR}:active`],
    [
      'a shared :is() group',
      `:is(.a, ${CLEAR}):active:not(:disabled) { background-color: var(--linea) }`,
      `:is(.a, ${CLEAR}):active:not(:disabled)`,
    ],
    ['a selector list', `.a:active, ${CLEAR}:active { background: var(--linea) }`, `${CLEAR}:active`],
    ['a resting rule', `.lista ${CLEAR} { background: var(--superficie) }`, `.lista ${CLEAR}`],
  ])('refuses a background on the button from %s', (_name, rule, selector) => {
    expect(pressedProblems(`${GOOD}\n${rule}`)).toEqual([`${selector}: paints a background on the button`])
  })
})
