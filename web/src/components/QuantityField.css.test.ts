/**
 * `QuantityField`'s rules as `app.css` declares them, read as raw text by selector built from
 * `QUANTITY_FIELD_CLASS` (nothing mounts the field yet, so the Mobile check cannot see it).
 */

import { describe, expect, test } from 'vitest'
import css from '../styles/app.css?raw'
import { QUANTITY_FIELD_CLASS, QUANTITY_FIELD_MIN_CH } from './QuantityField'

/** Every declaration body written for exactly `selector`, in any order and any rule list, joined. */
function bodiesOf(source: string, selector: string): string {
  const bodies: string[] = []
  for (const rule of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = (rule[1] ?? '').split(',').map((part) => part.trim())
    if (selectors.includes(selector)) bodies.push(rule[2] ?? '')
  }
  return bodies.join('\n')
}

const CLASS = {
  step: `${QUANTITY_FIELD_CLASS}__step`,
  stepEmpty: `${QUANTITY_FIELD_CLASS}__step-empty`,
  input: `${QUANTITY_FIELD_CLASS}__input`,
  suffix: `${QUANTITY_FIELD_CLASS}__suffix`,
  refusal: `${QUANTITY_FIELD_CLASS}__refusal`,
  pill: `${QUANTITY_FIELD_CLASS}__pill`,
}

const STRIPPED = css.replace(/\/\*[\s\S]*?\*\//g, '')

/** What the field's rules fail to say, as a list of problems. */
function fieldProblems(source: string): string[] {
  const problems: string[] = []
  const expectIn = (name: keyof typeof CLASS, pattern: RegExp, what: string) => {
    if (!pattern.test(bodiesOf(source, `.${CLASS[name]}`))) problems.push(`${name}: ${what}`)
  }
  expectIn('step', /min-width:\s*44px/, 'min-width is not 44px')
  expectIn('step', /min-height:\s*44px/, 'min-height is not 44px')
  expectIn('step', /touch-action:\s*manipulation/, 'has no touch-action: manipulation')
  expectIn('step', /user-select:\s*none/, 'has no user-select: none')
  expectIn('step', /-webkit-tap-highlight-color:\s*transparent/, 'has a tap highlight')
  for (const side of ['min-width', 'min-height']) {
    if (!new RegExp(`${side}:\\s*44px`).test(bodiesOf(source, `.${CLASS.stepEmpty}`))) {
      problems.push(`stepEmpty: ${side} is not 44px, the size of a step`)
    }
  }
  expectIn('input', /font-size:\s*16px/, 'font-size is not 16px')
  expectIn('input', /(^|[\s;])border:\s*0/, 'has a border')
  expectIn('input', new RegExp(`min-width:\\s*${String(QUANTITY_FIELD_MIN_CH)}ch`), `min-width is not ${String(QUANTITY_FIELD_MIN_CH)}ch`)
  expectIn('input', /font-variant-numeric:\s*tabular-nums/, 'figures are not tabular')
  const ring = bodiesOf(source, `.${CLASS.input}:focus-visible`)
  if (ring === '') problems.push('input: no focus ring')
  // The Unit starts where the input ends, so a ring drawn outside the input crosses its first letter.
  else if (!/box-shadow:\s*inset\s/.test(ring)) problems.push('input: the focus ring reaches the Unit')
  expectIn('input', /padding-right:\s*var\(--espacio-xs\)/, 'no gap before the Unit')
  const suffix = bodiesOf(source, `.${CLASS.suffix}`)
  if (/(^|[\s;])(padding|padding-left|margin|margin-left):/.test(suffix)) problems.push('suffix: adds space before the Unit')
  expectIn('suffix', /color:\s*var\(--tinta2\)/, 'color is not var(--tinta2)')
  const size = /font-size:\s*(\d+)px/.exec(bodiesOf(source, `.${CLASS.suffix}`))
  if (size === null || Number(size[1]) < 12) problems.push('suffix: font-size is under 12px')
  expectIn('refusal', /align-self:\s*stretch/, 'does not span the full width')
  const all = [QUANTITY_FIELD_CLASS, ...Object.values(CLASS)]
    .map((name) => bodiesOf(source, `.${name}`))
    .join('\n')
  if (/#[0-9a-fA-F]{3,8}\b/.test(all)) problems.push('a hex colour in the quantity-field rules')
  return problems
}

describe('QuantityField CSS', () => {
  test('the shipped stylesheet declares the field as planned', () => {
    expect(fieldProblems(STRIPPED)).toEqual([])
  })

  test('refuses a 36px step, a 14px number, a hex suffix colour and a 10px suffix', () => {
    const bad = `
      .${CLASS.step} { min-width: 36px; }
      .${CLASS.input} { font-size: 14px; border: 1px solid red; }
      .${CLASS.input}:focus-visible { box-shadow: 0 0 0 2px var(--tinta); }
      .${CLASS.suffix} { color: #888; font-size: 10px; margin-left: 4px; }
    `
    const problems = fieldProblems(bad)
    expect(problems).toContain('step: min-width is not 44px')
    expect(problems).toContain('step: has no touch-action: manipulation')
    expect(problems).toContain('input: font-size is not 16px')
    expect(problems).toContain('input: has a border')
    expect(problems).toContain('input: no gap before the Unit')
    expect(problems).toContain('input: the focus ring reaches the Unit')
    expect(problems).toContain('suffix: adds space before the Unit')
    expect(problems).toContain('suffix: color is not var(--tinta2)')
    expect(problems).toContain('suffix: font-size is under 12px')
    expect(problems).toContain('a hex colour in the quantity-field rules')
  })

  test('the empty slot is as wide and as high as a step, and a 40px slot is refused', () => {
    const sizeOf = (source: string, name: 'step' | 'stepEmpty') => {
      const body = bodiesOf(source, `.${CLASS[name]}`)
      return [/min-width:\s*(\d+px)/.exec(body)?.[1], /min-height:\s*(\d+px)/.exec(body)?.[1]]
    }
    expect(sizeOf(STRIPPED, 'stepEmpty')).toEqual(sizeOf(STRIPPED, 'step'))
    expect(fieldProblems(`.${CLASS.stepEmpty} { min-width: 40px; }`)).toEqual(
      expect.arrayContaining([
        'stepEmpty: min-width is not 44px, the size of a step',
        'stepEmpty: min-height is not 44px, the size of a step',
      ]),
    )
  })
})
