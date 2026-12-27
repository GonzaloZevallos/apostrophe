/**
 * The New sale Sheet's line row as `app.css` declares it, read as raw text.
 * Human Design 1 = A: a long Product name wraps in full and is never
 * cut, here and in the line detail's title.
 */

import { describe, expect, test } from 'vitest'
import css from '../../styles/app.css?raw'

/** Every declaration body written for exactly `selector`, in any order and any rule list, joined. */
function bodiesOf(source: string, selector: string): string {
  const bodies: string[] = []
  for (const rule of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = (rule[1] ?? '').split(',').map((part) => part.trim())
    if (selectors.includes(selector)) bodies.push(rule[2] ?? '')
  }
  return bodies.join('\n')
}

const NAME = '.nv-productos__nombre'
const ROW = '.nv-productos__fila--linea'
const CUTS = ['text-overflow', 'white-space:\\s*nowrap', 'overflow:\\s*hidden', 'overflow-x:\\s*hidden', 'line-clamp']

/** What cuts the text of a rule's body, as a list of problems. */
function cutsOf(source: string, selector: string): string[] {
  const body = bodiesOf(source, selector)
  return CUTS.filter((cut) => new RegExp(cut).test(body)).map((cut) => `${selector}: ${cut}`)
}

const STRIPPED = css.replace(/\/\*[\s\S]*?\*\//g, '')

/** What the line row's rules fail to say, as a list of problems. */
function rowProblems(source: string): string[] {
  const problems: string[] = []
  const expectIn = (selector: string, pattern: RegExp, what: string) => {
    if (!pattern.test(bodiesOf(source, selector))) problems.push(`${selector}: ${what}`)
  }
  for (const selector of [NAME, `${ROW} ${NAME}`, '.panel__titulo', '.encabezado-fila', '.sheet__body .encabezado-fila']) {
    problems.push(...cutsOf(source, selector))
  }
  expectIn('.panel__titulo', /overflow-wrap:\s*anywhere/, 'does not wrap anywhere')
  expectIn(NAME, /overflow-wrap:\s*anywhere/, 'does not wrap anywhere')
  expectIn('.nv-productos__linea', /flex-wrap:\s*wrap/, 'does not wrap')
  expectIn(`${ROW} .nv-productos__abrir`, /flex:\s*1 1 6rem/, 'flex is not 1 1 6rem')
  expectIn(`${ROW} .nv-productos__abrir`, /min-width:\s*min-content/, 'min-width is not min-content')
  expectIn(`${ROW} .nv-productos__abrir .boton--fila`, /flex-direction:\s*column/, 'is not a column')
  expectIn('.nv-productos__abrir .boton--fila', /flex-direction:\s*row/, 'is not a row')
  expectIn(`${ROW} .quantity-field`, /flex:\s*0 0 auto/, 'flex is not 0 0 auto')
  expectIn(`${ROW} .quantity-field`, /margin-inline-start:\s*auto/, 'margin-inline-start is not auto')
  expectIn(`${ROW} .quantity-field`, /align-self:\s*center/, 'is not centred')
  expectIn('.nv-productos__total', /flex:\s*0 0 100%/, 'does not take its own line')
  expectIn('.nv-productos__total', /text-align:\s*end/, 'is not at the end')
  expectIn('.nv-productos__total', /white-space:\s*nowrap/, 'may split the figure')
  expectIn('.nv-productos__paso', /flex-shrink:\s*0/, 'the step class is gone')
  for (const gone of ['.nv-productos__pasos', '.nv-productos__cantidad', '.nv-productos__paso-vacio']) {
    if (source.includes(gone)) problems.push(`${gone} is still declared`)
  }
  return problems
}

describe('New sale line row CSS', () => {
  test('the shipped stylesheet wraps the name whole and lays the row out as planned', () => {
    expect(rowProblems(STRIPPED)).toEqual([])
  })

  test('refuses an ellipsis, a nowrap or an overflow on the name and on the detail title, and a removed class that is back', () => {
    const bad = `
      ${NAME} { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      ${ROW} ${NAME} { -webkit-line-clamp: 1; }
      .panel__titulo { overflow: hidden; }
      .sheet__body .encabezado-fila { text-overflow: ellipsis; }
      .nv-productos__pasos { display: flex; }
      .nv-productos__cantidad { display: block; }
      .nv-productos__paso-vacio { width: 1px; }
    `
    const problems = rowProblems(bad)
    expect(problems).toEqual(
      expect.arrayContaining([
        `${NAME}: text-overflow`,
        `${NAME}: white-space:\\s*nowrap`,
        `${NAME}: overflow:\\s*hidden`,
        `${ROW} ${NAME}: line-clamp`,
        '.panel__titulo: overflow:\\s*hidden',
        '.sheet__body .encabezado-fila: text-overflow',
        '.nv-productos__pasos is still declared',
        '.nv-productos__cantidad is still declared',
        '.nv-productos__paso-vacio is still declared',
        '.nv-productos__linea: does not wrap',
        '.nv-productos__total: does not take its own line',
        '.nv-productos__total: is not at the end',
        '.nv-productos__total: may split the figure',
        '.nv-productos__paso: the step class is gone',
      ]),
    )
  })
})
