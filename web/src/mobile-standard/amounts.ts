/**
 * What the Mobile check calls an amount: the whole text of an element is a quantity as
 * `format/quantity.ts` prints it, a figure (an optional minus, dot-grouped or ungrouped digits, one
 * or two decimals after a comma), a plain or no-break space, a Unit abbreviation and, optionally,
 * the sold suffix. The pattern is anchored at both ends and nothing in it is typed by hand: the
 * abbreviations and the suffix are read from the English bundles with `resolveKey` and
 * regex-escaped, so the copy stays the one place that owns them. This folder is the browserless
 * core Playwright loads, so it imports neither i18next nor `copy/`.
 *
 * The source is a plain string so the page-side collector, which cannot import, can rebuild it
 * with `new RegExp`.
 */

import { ENGLISH_STATIC } from '../i18n/englishStatic.ts'
import { resolveKey } from '../i18n/resolve.ts'

/**
 * The seven Unit keys, typed as strings: this core is compiled under `tsconfig.node.json`, which refuses the
 * `Unit` chain (`src/domain/units.ts(7,40): error TS2835`). `amounts.test.ts` pins that every key of the
 * copy's own list has an amount this source matches.
 */
const UNIT_KEYS: readonly string[] = ['unit', 'gram', 'kilogram', 'liter', 'milliliter', 'meter', 'centimeter']

/** `text` as a regex source that matches it exactly. */
function escapeSource(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** The source, resolved when called: reading a bundle is never done at module scope. */
function amountSource(suffix: 'optional' | 'required'): string {
  // Longest first, so `kg` is never cut to `g`; ties keep the list order (the sort is stable).
  const abbreviations = UNIT_KEYS.map((unit) => resolveKey(ENGLISH_STATIC, `products:unit.${unit}.abbr`))
    .sort((a, b) => b.length - a.length)
    .map(escapeSource)
    .join('|')
  const sold = escapeSource(resolveKey(ENGLISH_STATIC, 'common:gramsSold', { grams: '' }))
  const tail = suffix === 'required' ? `(?:${sold})` : `(?:${sold})?`
  return `^-?(?:\\d{1,3}(?:\\.\\d{3})+|\\d+)(?:,\\d{1,2})?[ \\u00a0](?:${abbreviations})${tail}$`
}

export const AMOUNT_SOURCES: readonly string[] = [amountSource('optional')]

/** The same amount with the sold suffix required: a whole amount followed by the suffix, and nothing else. */
export const SOLD_AMOUNT_SOURCES: readonly string[] = [amountSource('required')]
