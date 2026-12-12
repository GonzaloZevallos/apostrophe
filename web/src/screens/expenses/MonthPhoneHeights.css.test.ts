/**
 * The skeleton's heights and the real card's and row's `min-height`, as `app.css` declares them
 * (GH-1124 part 2): the same two custom properties, every height rule inside the below-900px rule,
 * so the render from 900 px up does not change.
 */

import { expect, test } from 'vitest'
import css from '../../styles/app.css?raw'

const PHONE = '@media (max-width: 899.98px) {'

/** The phone block that holds the card's heights: the one that defines `--tarjeta-resumen-alto`. */
export function phoneBlock(source: string): string {
  const defined = source.indexOf('--tarjeta-resumen-alto:')
  if (defined < 0) return ''
  const start = source.lastIndexOf(PHONE, defined)
  if (start < 0) return ''
  let depth = 0
  for (let at = start + PHONE.length - 1; at < source.length; at += 1) {
    if (source[at] === '{') depth += 1
    if (source[at] === '}') depth -= 1
    if (depth === 0) return source.slice(start, at + 1)
  }
  return ''
}

/** What each rule in `block` declares for `property`, by selector. */
function declared(block: string, property: string): Record<string, string> {
  const found: Record<string, string> = {}
  for (const match of block.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const value = new RegExp(`(?:^|[;\\s])${property}:\\s*([^;]+);`).exec(match[2] ?? '')?.[1]
    if (value !== undefined) found[(match[1] ?? '').trim()] = value.trim()
  }
  return found
}

/** One line per problem; empty when the card, the row and the skeleton share their heights. */
export function heightProblems(source: string): string[] {
  const block = phoneBlock(source)
  if (block === '') return ['no below-900px rule defines --tarjeta-resumen-alto']
  const problems: string[] = []
  const min = declared(block, 'min-height')
  const height = declared(block, 'height')
  const expected: Array<[Record<string, string>, string, string]> = [
    [min, '.gastos__tarjeta', 'var(--tarjeta-resumen-alto)'],
    [min, '.fila-gasto', 'var(--fila-gasto-alto)'],
    [height, '.gastos__esqueleto-tarjeta', 'var(--tarjeta-resumen-alto)'],
    [height, '.gastos__esqueleto-fila', 'var(--fila-gasto-alto)'],
  ]
  for (const [rules, selector, value] of expected) {
    if (rules[selector] !== value) problems.push(`${selector} is ${rules[selector] ?? 'not set'}, expected ${value}`)
  }
  if (!/--fila-gasto-alto:\s*\d+px/.test(block)) problems.push('--fila-gasto-alto is not defined in the below-900px rule')
  const outside = source.replace(block, '')
  for (const selector of ['.gastos__tarjeta', '.gastos__esqueleto-tarjeta', '.gastos__esqueleto-fila', '.gastos__segmentos', '.gastos__punto']) {
    const rule = new RegExp(`${selector.replace('.', '\\.')}\\s*\\{[^}]*(?:^|[;\\s])(?:min-)?height:`, 'm')
    if (rule.test(outside)) problems.push(`${selector} sets a height outside the below-900px rule`)
  }
  if (/\.fila-gasto\s*\{[^}]*min-height:/.test(outside)) problems.push('.fila-gasto sets a min-height outside the below-900px rule')
  return problems
}

test('the card, the row and the skeleton share two custom properties, inside the below-900px rule', () => {
  expect(heightProblems(css)).toEqual([])
})

test('rejects a skeleton with its own height, a row height outside the phone rule and a missing definition', () => {
  const own = css.replace('.gastos__esqueleto-tarjeta {\n    height: var(--tarjeta-resumen-alto);', '.gastos__esqueleto-tarjeta {\n    height: 168px;')
  expect(heightProblems(own)).toContain('.gastos__esqueleto-tarjeta is 168px, expected var(--tarjeta-resumen-alto)')

  const outside = `${css}\n.fila-gasto {\n  min-height: 40px;\n}\n`
  expect(heightProblems(outside)).toContain('.fila-gasto sets a min-height outside the below-900px rule')

  expect(heightProblems('.gastos__tarjeta { display: flex; }')).toEqual(['no below-900px rule defines --tarjeta-resumen-alto'])
})
