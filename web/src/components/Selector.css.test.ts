/**
 * The rules of the Selector's search as `app.css` declares them, read as raw text: jsdom lays
 * nothing out. The wrapper only places the shared `SearchField`, which no Selector rule restyles.
 */

import { describe, expect, test } from 'vitest'
import css from '../styles/app.css?raw'

const STRIPPED = css.replace(/\/\*[\s\S]*?\*\//g, '')

const WRAPPER = '.selector-lista__busqueda'
const COMPUTER = '@media (min-width: 900px)'
/** A selector that goes on from the wrapper to a child or a descendant: whatever it names is the shared field's. */
const INSIDE_WRAPPER = /\.selector-lista__busqueda[^\s>+~]*(\s*>|\s+(?![\s+~]))/

interface Rule {
  /** The `@media` line the rule sits in, or `''` outside any. */
  media: string
  selector: string
  body: string
}

function rulesOf(source: string): Rule[] {
  const rules: Rule[] = []
  const open: string[] = []
  let from = 0
  for (const brace of source.matchAll(/[{}]/g)) {
    const text = source.slice(from, brace.index).trim()
    from = brace.index + 1
    if (brace[0] === '{') {
      open.push(text)
      continue
    }
    const selector = open.pop() ?? ''
    if (!selector.startsWith('@')) {
      const media = open.filter((outer) => outer.startsWith('@media')).join(' ')
      for (const part of selector.split(',')) rules.push({ media, selector: part.trim(), body: text })
    }
  }
  return rules
}

/** What the Selector's search rules fail to say, as a list of problems. */
function searchProblems(source: string): string[] {
  const problems: string[] = []
  const rules = rulesOf(source)
  const wrapper = rules.filter((rule) => rule.selector === WRAPPER)
  const expectIn = (media: string, pattern: RegExp, what: string) => {
    const body = wrapper
      .filter((rule) => rule.media === media)
      .map((rule) => rule.body)
      .join(';\n')
    if (!pattern.test(body)) problems.push(`${media === '' ? 'base' : 'computer'}: ${what}`)
  }
  expectIn('', /(^|[\s;])position:\s*sticky\s*(;|$)/, 'is not position: sticky')
  expectIn('', /(^|[\s;])top:\s*var\(--inset-arriba\)/, 'top is not var(--inset-arriba)')
  expectIn('', /(^|[\s;])flex:\s*none/, 'is not flex: none')
  expectIn('', /(^|[\s;])padding:\s*0 0 var\(--espacio-sm\)\s*(;|$)/, 'has not 8px below the field alone')
  expectIn(COMPUTER, /(^|[\s;])padding:\s*var\(--espacio-sm\)\s*(;|$)/, 'has not 8px on all four sides')
  if (wrapper.some((rule) => /(^|[\s;])background(-[a-z]+)?\s*:/.test(rule.body))) problems.push('the wrapper has a background')
  if (source.includes('.selector-lista__buscar')) problems.push('the old .selector-lista__buscar is still named')
  for (const rule of rules) {
    const named = /\.selector[\w-]*/.test(rule.selector) && rule.selector.includes('.search-field')
    if (named || INSIDE_WRAPPER.test(rule.selector)) {
      problems.push(`${rule.selector}: a Selector rule reaches the shared field`)
    }
  }
  return problems
}

describe('the Selector search CSS', () => {
  test('the shipped stylesheet places the field and leaves its look alone', () => {
    expect(searchProblems(STRIPPED)).toEqual([])
  })

  const GOOD = `
    ${WRAPPER} { position: sticky; top: var(--inset-arriba); flex: none; padding: 0 0 var(--espacio-sm); }
    ${COMPUTER} {
      .selector-desplegable { position: absolute; }
      ${WRAPPER} { padding: var(--espacio-sm); }
    }
  `

  test('accepts the wrapper as planned', () => {
    expect(searchProblems(GOOD)).toEqual([])
  })

  test.each([
    ['position: sticky;', 'base: is not position: sticky'],
    ['top: var(--inset-arriba);', 'base: top is not var(--inset-arriba)'],
    ['flex: none;', 'base: is not flex: none'],
    ['padding: 0 0 var(--espacio-sm);', 'base: has not 8px below the field alone'],
    ['padding: var(--espacio-sm);', 'computer: has not 8px on all four sides'],
  ])('refuses a wrapper without %s', (declaration, problem) => {
    expect(searchProblems(GOOD.replace(declaration, ''))).toEqual([problem])
  })

  test('refuses the four-side spacing written outside the computer block', () => {
    const outside = `${GOOD.replace('padding: var(--espacio-sm);', '')}\n${WRAPPER} { padding: var(--espacio-sm); }`
    expect(searchProblems(outside)).toEqual(['computer: has not 8px on all four sides'])
  })

  test.each([
    [`${WRAPPER} { background: var(--papel) }`, 'the wrapper has a background'],
    [`${COMPUTER} { ${WRAPPER} { background-color: var(--papel) } }`, 'the wrapper has a background'],
    ['.selector-lista__buscar::placeholder { color: var(--tinta2) }', 'the old .selector-lista__buscar is still named'],
    [
      '.a, .selector-lista .search-field__input { height: 40px }',
      '.selector-lista .search-field__input: a Selector rule reaches the shared field',
    ],
    [`${WRAPPER} > .search-field { margin: 0 }`, `${WRAPPER} > .search-field: a Selector rule reaches the shared field`],
    [`${WRAPPER} input { height: 40px }`, `${WRAPPER} input: a Selector rule reaches the shared field`],
    [`${COMPUTER} { ${WRAPPER}>div { margin: 0 } }`, `${WRAPPER}>div: a Selector rule reaches the shared field`],
  ])('refuses %s', (rule, problem) => {
    expect(searchProblems(`${GOOD}\n${rule}`)).toEqual([problem])
  })
})
