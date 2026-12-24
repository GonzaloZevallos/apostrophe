/**
 * The shared form controls' rules as `app.css` declares them, read as raw text
 * (`docs/product/shared-controls.md`): frame, padding and help style. jsdom lays nothing out.
 */

import { describe, expect, test } from 'vitest'
import css from '../styles/app.css?raw'

const STRIPPED = css.replace(/\/\*[\s\S]*?\*\//g, '')

interface Rule {
  selectors: string[]
  body: string
}

function rulesOf(source: string): Rule[] {
  return [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((rule) => ({
    selectors: (rule[1] ?? '').split(',').map((part) => part.trim()),
    body: rule[2] ?? '',
  }))
}

/** Every declaration body written for exactly `selector`, joined. */
function bodiesOf(source: string, selector: string): string {
  return rulesOf(source)
    .filter((rule) => rule.selectors.includes(selector))
    .map((rule) => rule.body)
    .join('\n')
}

/** Every value `body` gives `property`, in order: the property name must match whole. */
function declared(body: string, property: string): string[] {
  const pattern = new RegExp(`(?:^|[\\s;])${property}:\\s*([^;}]+)`, 'g')
  return [...body.matchAll(pattern)].map((found) => (found[1] ?? '').trim().replace(/\s+/g, ' '))
}

function problemsOf(source: string): string[] {
  const problems: string[] = []
  // Every declaration counts, so a later one (inside a media query, say) cannot override unseen.
  const expectValue = (selector: string, property: string, value: string | null) => {
    const found = declared(bodiesOf(source, selector), property)
    const wrong = found.filter((each) => each !== value)
    if (value !== null && found.length === 0) wrong.push('null')
    for (const each of wrong) problems.push(`${selector}: ${property} is ${each}, not ${String(value)}`)
  }
  expectValue('.boton', 'padding', '0 var(--espacio-lg)')
  expectValue('.boton', 'box-sizing', 'border-box')
  expectValue('.boton', 'min-height', 'fit-content')
  expectValue('.boton', 'height', 'var(--alto-boton)')
  expectValue('.boton', 'text-align', 'center')
  expectValue('.bar-inferior__mas', 'padding', '0')
  expectValue('fieldset.campo', 'border', '0')
  expectValue('fieldset.campo', 'margin', '0')
  expectValue('fieldset.campo', 'padding', '0')
  expectValue('fieldset.campo', 'min-width', '0')
  expectValue('fieldset.campo', 'gap', 'var(--espacio-sm)')
  expectValue('.boton', '--hueco-icono', '9px')
  expectValue('.boton', 'gap', 'var(--hueco-icono)')
  expectValue('.boton__contenido > svg', 'margin-inline-end', 'var(--hueco-icono)')
  expectValue('.boton__contenido > svg', 'vertical-align', 'middle')
  expectValue('fieldset.campo > legend', 'padding', '0 0 6px')
  expectValue('.boton__contenido', 'white-space', 'nowrap')
  expectValue('.boton__palabras', 'white-space', 'normal')
  expectValue('.medio-pago-fila__nombre', 'flex', '1 1 auto')
  expectValue('.medio-pago-fila__acciones', 'flex-wrap', 'wrap')
  expectValue('.confirmacion__acciones', 'flex-wrap', 'wrap')
  expectValue('.confirmacion__acciones .boton', 'flex', '1 1 0')
  expectValue('.confirmacion__acciones .boton', 'min-width', 'fit-content')
  expectValue('.variedad-acciones a.boton', 'box-sizing', 'content-box')
  expectValue('textarea.campo__input', 'height', 'auto')
  expectValue('textarea.campo__input', 'min-height', '92px')
  expectValue('textarea.campo__input', 'padding-block', 'var(--espacio-lg)')
  expectValue('textarea.campo__input', 'resize', 'vertical')
  expectValue('.cobro__monto', 'padding', null)
  expectValue('.cobro__monto', 'padding-left', null)
  expectValue('.pie', 'padding', '0 var(--margen-pantalla) 32px')
  expectValue('.pie', 'text-align', 'center')
  for (const rule of rulesOf(source)) {
    for (const selector of rule.selectors) {
      if (selector === 'textarea.campo__input' || !/textarea/.test(selector)) continue
      if (/(?:^|[\s;])(?:min-|max-)?height:|(?:^|[\s;])padding[\w-]*:/.test(rule.body)) {
        problems.push(`${selector}: sets a text area's height or padding`)
      }
    }
  }
  return problems
}

describe('shared form controls CSS', () => {
  test('the shipped stylesheet declares each shared control as planned', () => {
    expect(problemsOf(STRIPPED)).toEqual([])
  })

  test('refuses a fixed button height, a framed group and a screen-scoped text area rule', () => {
    const problems = problemsOf(`
      .boton { min-height: 56px; }
      .boton__contenido { white-space: nowrap; }
      @media (width >= 1024px) { .boton__contenido { white-space: normal; } }
      .cobro__monto { padding: 8px 0; padding-left: 0 }
      .bar-inferior__mas { padding: 0 16px; }
      fieldset.campo > legend { padding: 0; }
      .pie { padding: 0; text-align: left; }
      .ajustes textarea.campo__input { min-height: 92px; }
      .medio-pago-fila__nombre { flex: 1; }
      .boton__palabras { white-space: normal
        nowrap; }
    `)
    expect(problems).toContain('.boton: min-height is 56px, not fit-content')
    expect(problems).toContain('.boton: padding is null, not 0 var(--espacio-lg)')
    expect(problems).toContain('fieldset.campo: border is null, not 0')
    expect(problems).toContain('.cobro__monto: padding-left is 0, not null')
    expect(problems).toContain('.cobro__monto: padding is 8px 0, not null')
    expect(problems).toContain('.bar-inferior__mas: padding is 0 16px, not 0')
    expect(problems).toContain('fieldset.campo > legend: padding is 0, not 0 0 6px')
    expect(problems).toContain('fieldset.campo: gap is null, not var(--espacio-sm)')
    expect(problems).toContain('.boton: box-sizing is null, not border-box')
    expect(problems).toContain('.pie: padding is 0, not 0 var(--margen-pantalla) 32px')
    expect(problems).toContain('.pie: text-align is left, not center')
    expect(problems).toContain('.boton__contenido: white-space is normal, not nowrap')
    expect(problems).toContain('.boton__palabras: white-space is normal nowrap, not normal')
    expect(problems).toContain('.medio-pago-fila__nombre: flex is 1, not 1 1 auto')
    expect(problems).toContain('.medio-pago-fila__acciones: flex-wrap is null, not wrap')
    expect(problems).toContain('.confirmacion__acciones: flex-wrap is null, not wrap')
    expect(problems).toContain('.confirmacion__acciones .boton: flex is null, not 1 1 0')
    expect(problems).toContain('.confirmacion__acciones .boton: min-width is null, not fit-content')
    expect(problems).toContain('.variedad-acciones a.boton: box-sizing is null, not content-box')
    expect(problems).toContain(".ajustes textarea.campo__input: sets a text area's height or padding")
  })
})
