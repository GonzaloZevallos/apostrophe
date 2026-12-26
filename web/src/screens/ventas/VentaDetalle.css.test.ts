/**
 * The disabled "Undo" of the "Sale saved" bar as `app.css` declares it, read as raw text by
 * selector: jsdom lays nothing out. It fades like the two other controls a running deletion
 * turns off.
 */

import { describe, expect, test } from 'vitest'
import css from '../../styles/app.css?raw'

const STRIPPED = css.replace(/\/\*[\s\S]*?\*\//g, '')

/** Every declaration body written for exactly `selector`, in any order and any rule list, joined. */
function bodiesOf(source: string, selector: string): string {
  const bodies: string[] = []
  for (const rule of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = (rule[1] ?? '').split(',').map((part) => part.trim())
    if (selectors.includes(selector)) bodies.push(rule[2] ?? '')
  }
  return bodies.join('\n')
}

const UNDO_OFF = '.venta-guardada .boton--enlace:disabled'

/** What the disabled "Undo" rule fails to say, as a list of problems. */
function undoProblems(source: string): string[] {
  const problems: string[] = []
  const body = bodiesOf(source, UNDO_OFF)
  if (!/(^|[;\s])opacity:\s*0\.6(?![\d.])/.test(body)) problems.push(`${UNDO_OFF}: opacity is not 0.6`)
  if (!/(^|[;\s])cursor:\s*default/.test(body)) problems.push(`${UNDO_OFF}: cursor is not default`)
  return problems
}

describe('VentaDetalle CSS', () => {
  test('the shipped stylesheet fades the disabled Undo', () => {
    expect(undoProblems(STRIPPED)).toEqual([])
  })

  test('refuses a stylesheet with only the resting Undo rule', () => {
    expect(undoProblems('.venta-guardada .boton--enlace { opacity: 0.8; }')).toEqual([
      `${UNDO_OFF}: opacity is not 0.6`,
      `${UNDO_OFF}: cursor is not default`,
    ])
  })
})
