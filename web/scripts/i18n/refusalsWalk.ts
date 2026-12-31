/**
 * The permanent proof that English refusals are unchanged: `baselineKeys/refusals.json` walked
 * against `en.baseline.json` and `locales/en/refusals.json`. It reads the baseline, never the
 * copy module, so it outlives `copy/refusals.ts`. Problems name a source or a leaf, never a text.
 *
 * - a `refusals.ts:*` baseline source with no mapping;
 * - a top-level entry of `refusals.json` that no mapping points at and that is not in `bornAsKeys`;
 * - a mapped row whose `en` text is not byte-equal to its baseline text.
 *
 * A group (an entry whose value is an object) is outside the baseline: its texts never lived in
 * the old `copy/refusals.ts`. Neither did a text born as a key; its copy module registers it, and
 * the caller passes those keys in `bornAsKeys`.
 */

import { resolveKey, type Bundle } from '../../src/i18n/resolve.ts'
import type { Entry } from './baseline.ts'
import { isRowsMapping, type Mappings } from './baselineKeys.ts'

const SOURCE_PREFIX = 'refusals.ts:'
const KEY_PREFIX = 'refusals:'

export function refusalWalkProblems(
  committed: readonly Entry[],
  mappings: Mappings,
  en: Bundle,
  bornAsKeys: ReadonlySet<string> = new Set(),
): string[] {
  const problems: string[] = []
  const sources = new Set(
    committed.filter((entry) => entry.source.startsWith(SOURCE_PREFIX)).map((entry) => entry.source),
  )
  for (const source of sources) {
    if (!Object.hasOwn(mappings, source)) problems.push(`${source}: not mapped`)
  }
  const used = new Set<string>()
  for (const [source, mapping] of Object.entries(mappings)) {
    if (isRowsMapping(mapping)) {
      problems.push(`${source}: mapped by rows, which the walk does not prove`)
      for (const item of mapping.rows) {
        if ('key' in item) used.add(item.key)
      }
    } else used.add(mapping.key)
  }
  const bundle = en['refusals']
  const entries: [string, unknown][] = typeof bundle === 'object' && bundle !== null ? Object.entries(bundle) : []
  const leaves = entries.filter(([, value]) => typeof value !== 'object' || value === null).map(([leaf]) => leaf)
  for (const leaf of leaves) {
    const name = `${KEY_PREFIX}${leaf}`
    if (!used.has(name) && !bornAsKeys.has(name)) problems.push(`${name}: no source uses it`)
  }
  for (const entry of committed) {
    const mapping = Object.hasOwn(mappings, entry.source) ? mappings[entry.source] : undefined
    // A rows source is already reported above.
    if (mapping === undefined || isRowsMapping(mapping)) continue
    try {
      if (resolveKey(en, mapping.key) !== entry.text) problems.push(`${entry.source}: not byte-equal to its baseline text`)
    } catch {
      problems.push(`${entry.source}: ${mapping.key} cannot be resolved`)
    }
  }
  return problems.sort()
}
