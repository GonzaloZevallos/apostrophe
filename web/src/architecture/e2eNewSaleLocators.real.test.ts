// @vitest-environment node
/**
 * `findNewSaleNames` over every file under `web/e2e/`: a New sale control or line name spelled in a
 * string outside `helpers/sale.ts` and the mobile check fails here. The allowlist is the specs left
 * for the flip of New sale (GH-496); it can only shrink: an entry that no longer offends fails too.
 */

import { readdirSync, readFileSync } from 'node:fs'
import * as path from 'node:path'
import { describe, expect, it } from 'vitest'
import { findNewSaleNames, isExemptFromNewSaleRule } from './e2eNewSaleLocators'

// Vitest runs with `web/` as its root (`npm --prefix web test`).
const E2E_DIR = path.join(process.cwd(), 'e2e')

const SCRATCH = '.tmp'
const HARNESS = 'charts-spike'
const HARNESS_EXTENSIONS = ['.html', '.tsx']

/** Specs that still spell a New sale name because they need a behaviour change, not a move. */
const LEFT_FOR_THE_FLIP: readonly string[] = []

function filesUnder(directory: string): string[] {
  const found: string[] = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && entry.name === SCRATCH) continue
    if (path.basename(directory) === HARNESS && HARNESS_EXTENSIONS.includes(path.extname(entry.name))) continue
    const full = path.join(directory, entry.name)
    if (entry.isDirectory()) found.push(...filesUnder(full))
    else found.push(full)
  }
  return found.sort()
}

const READ = filesUnder(E2E_DIR)
  .filter((file) => file.endsWith('.ts'))
  .map((file) => ({ name: path.relative(E2E_DIR, file), source: readFileSync(file, 'utf-8') }))
  .filter(({ name }) => !isExemptFromNewSaleRule(name))

describe('the real web/e2e sources', () => {
  it('spell no New sale control or line name outside the helper and the mobile check', () => {
    const offenders = READ.filter(({ name }) => !LEFT_FOR_THE_FLIP.includes(name)).flatMap(({ name, source }) =>
      findNewSaleNames(source).map((found) => `${name}:${found.line} spells "${found.name}": call a helper from helpers/sale.ts`),
    )
    expect(offenders).toEqual([])
  })

  it('keeps no spec on the allowlist that no longer spells one', () => {
    const stale = LEFT_FOR_THE_FLIP.filter((name) => {
      const spec = READ.find((one) => one.name === name)
      return spec === undefined || findNewSaleNames(spec.source).length === 0
    })
    expect(stale).toEqual([])
  })
})
