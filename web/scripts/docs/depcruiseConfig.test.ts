// @vitest-environment node
/**
 * The exclusions `web/.dependency-cruiser.cjs` hands depcruise. The config reads them from paths
 * next to itself, so each case loads a copy of the real file from a scratch directory.
 */

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, expect, test } from 'vitest'

const CONFIG = '.dependency-cruiser.cjs'
const WEB = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const scratch: string[] = []

afterEach(() => {
  for (const dir of scratch.splice(0)) rmSync(dir, { recursive: true, force: true })
})

/** The exclusions of the config copied next to `entries` (file name to pattern). */
function excludedBy(entries: Record<string, string>): unknown {
  const root = mkdtempSync(join(tmpdir(), 'depcruise-config-'))
  scratch.push(root)
  const directory = join(root, 'scripts/docs/front-exclude')
  mkdirSync(directory, { recursive: true })
  for (const [name, pattern] of Object.entries(entries)) {
    writeFileSync(join(directory, name), `${JSON.stringify(pattern)}\n`)
  }
  writeFileSync(join(root, CONFIG), readFileSync(join(WEB, CONFIG), 'utf8'))
  const config = createRequire(join(root, CONFIG))(join(root, CONFIG)) as { options: { exclude: { path: unknown } } }
  return config.options.exclude.path
}

test('the exclusions are the entries by file name', () => {
  expect(excludedBy({ 'b.json': '^src/b/', 'a.json': '^src/z/' })).toEqual(['^src/z/', '^src/b/'])
})

test('an empty directory is refused', () => {
  expect(() => excludedBy({})).toThrow(/^no front exclusion in scripts\/docs\/front-exclude\/$/)
})
