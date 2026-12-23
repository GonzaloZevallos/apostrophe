/**
 * The Same-name notice's rows, as `app.css` declares them: a row is 44 px high or more, a long
 * name truncates, a press on a row changes that row and not the notice's box, a row without an
 * action has no pressed state, and the empty status region is never taken out of the
 * accessibility tree. jsdom lays nothing out, so the declarations are what is read.
 */

import { expect, test } from 'vitest'
import css from '../../styles/app.css?raw'

const ROW = '.same-name-notice__row'
const TEXT = '.same-name-notice__text'
const NAME = '.same-name-notice__name'
const BUTTON = '.same-name-notice .boton--fila'
const BOX = ".aviso-ambar.same-name-notice:active:not(:disabled):not([aria-disabled='true'])"
const REGION = '.same-name-region'

const REQUIRED: readonly (readonly [selector: string, declaration: string])[] = [
  [ROW, 'min-height: var(--alto-tocable)'],
  [ROW, 'min-width: 0'],
  [BUTTON, 'height: auto'],
  [BUTTON, 'align-items: stretch'],
  [NAME, 'display: block'],
  [NAME, 'min-width: 0'],
  [NAME, 'overflow: hidden'],
  [NAME, 'text-overflow: ellipsis'],
  [NAME, 'white-space: nowrap'],
  [TEXT, 'min-width: 0'],
  [BOX, 'transform: none'],
  [BOX, 'box-shadow: none'],
]

/** What the stylesheet says about the notice's rows, as a list of problems. */
export function sameNameRowProblems(source: string): string[] {
  const rules = [...source.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((found) => ({
    selector: (found[1] ?? '').trim(),
    declarations: (found[2] ?? '').split(';').map((declaration) => declaration.trim()),
  }))
  const declarationsOf = (selector: string): string[] =>
    rules.filter((rule) => rule.selector === selector).flatMap((rule) => rule.declarations)

  const problems = REQUIRED.filter(([selector, declaration]) => !declarationsOf(selector).includes(declaration)).map(
    ([selector, declaration]) => `${selector} lacks ${declaration}`,
  )
  const names = (selector: string, cls: string): boolean => new RegExp(`\\${cls}(?![\\w-])`).test(selector)
  for (const rule of rules) {
    if (rule.selector.includes(':active') && names(rule.selector, ROW)) problems.push(`${ROW} is in an :active rule`)
    if (names(rule.selector, REGION) && rule.declarations.includes('display: none')) {
      problems.push(`${REGION} is hidden with display: none`)
    }
  }
  return problems
}

test('the stylesheet keeps the rows tall, their names truncating and their press to themselves', () => {
  expect(sameNameRowProblems(css)).toEqual([])
})

const GOOD = `
${ROW} { min-width: 0; min-height: var(--alto-tocable); }
${BUTTON} { height: auto; align-items: stretch; }
${TEXT} { min-width: 0; }
${NAME} { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
${BOX} { transform: none; box-shadow: none; }
`

test('accepts a sheet that keeps every rule', () => {
  expect(sameNameRowProblems(GOOD)).toEqual([])
})

test.each(REQUIRED)('rejects %s without "%s"', (selector, declaration) => {
  const at = GOOD.indexOf(`${selector} {`)
  const broken = GOOD.slice(0, at) + GOOD.slice(at).replace(`${declaration};`, '')
  expect(sameNameRowProblems(broken)).toEqual([`${selector} lacks ${declaration}`])
})

test('rejects a pressed row and a region taken out of the accessibility tree', () => {
  expect(sameNameRowProblems(`${GOOD}\n:is(.boton, ${ROW}):active { transform: scale(0.98); }`)).toEqual([
    `${ROW} is in an :active rule`,
  ])
  expect(sameNameRowProblems(`${GOOD}\n${REGION}:empty { display: none; }`)).toEqual([
    `${REGION} is hidden with display: none`,
  ])
})
