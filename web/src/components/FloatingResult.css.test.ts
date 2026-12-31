/**
 * The floating result's rules in `app.css`, read as text: jsdom lays nothing out. They are keyed to
 * the layer's own class, so no other floating notice changes; only a capped one scrolls and takes
 * taps; a long text is never cut.
 */

import { expect, test } from 'vitest'
import css from '../styles/app.css?raw'

const LAYER = '.resultado-flotante'
const CAPPED = `${LAYER}[data-capped]`

/** Every rule that names the layer's class, as each of its selectors with its declarations. */
function layerRules(source: string): { selector: string; body: string }[] {
  const rules = source.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)
  return Array.from(rules)
    .filter((rule) => (rule[1] ?? '').includes(LAYER))
    .flatMap((rule) => (rule[1] ?? '').split(',').map((part) => ({ selector: part.trim(), body: rule[2] ?? '' })))
}

function layerProblems(source: string): string[] {
  const problems: string[] = []
  const rules = layerRules(source)
  const declared = (selector: string, declaration: string) =>
    rules.some((rule) => rule.selector === selector && rule.body.split(';').some((line) => line.trim() === declaration))
  for (const declaration of ['overflow-y: auto', 'overscroll-behavior: contain', 'pointer-events: auto']) {
    if (!declared(CAPPED, declaration)) problems.push(`${CAPPED} lacks ${declaration}`)
  }
  for (const { selector, body } of rules) {
    if (!selector.startsWith(LAYER)) problems.push(`${selector}: is not keyed to the layer`)
    if (selector !== CAPPED && /(^|[;\s])(pointer-events|overflow(-y)?):/.test(body)) problems.push(`${selector}: taps or scroll uncapped`)
    if (/ellipsis|nowrap|line-clamp/.test(body)) problems.push(`${selector}: cuts the text`)
    if (/#[0-9a-f]{3}|\d(px|rem|em)\b|rgb/i.test(body)) problems.push(`${selector}: a value that is not a token`)
  }
  return problems
}

const CAPPED_RULE = `${CAPPED} { overflow-y: auto; overscroll-behavior: contain; pointer-events: auto; }`

test('the layer scrolls and takes taps only when capped, and never cuts its text', () => {
  expect(layerProblems(css)).toEqual([])
  expect(layerRules(css).some(({ selector, body }) => selector === LAYER && /overflow-wrap:\s*anywhere/.test(body))).toBe(true)
})

test.each([
  ['', [`${CAPPED} lacks overflow-y: auto`, `${CAPPED} lacks overscroll-behavior: contain`, `${CAPPED} lacks pointer-events: auto`]],
  [`${CAPPED_RULE} .aviso-flotante, ${LAYER} { margin: 0; }`, ['.aviso-flotante: is not keyed to the layer']],
  [`${CAPPED_RULE} .disposicion ${LAYER} { margin: 0; }`, [`.disposicion ${LAYER}: is not keyed to the layer`]],
  [`${CAPPED_RULE} ${LAYER} { pointer-events: auto; }`, [`${LAYER}: taps or scroll uncapped`]],
  [`${CAPPED_RULE} ${LAYER} { text-overflow: ellipsis; }`, [`${LAYER}: cuts the text`]],
  [`${CAPPED_RULE} ${LAYER} { padding: 12px; }`, [`${LAYER}: a value that is not a token`]],
])('refuses %s', (source, problems) => {
  expect(layerProblems(source)).toEqual(problems)
})
