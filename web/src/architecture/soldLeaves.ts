/**
 * The import rules of the Sold readers: `api/pendingReaders.ts` and `api/soldReaders.ts` import neither
 * `./analysis` nor `./panel` (the readers sit under both), no screen imports `soldReaders`, and a screen
 * imports `pendingReaders` only with `import type`, which is erased at build.
 */

import { posix } from 'node:path'
import type { Source } from './productsFiles'

const IMPORT = /(?:^[ \t]*(?:import|export)\s+(type\s+)?(?:[^'";]*?\sfrom\s+)?|\bimport\s*\(\s*)['"]([^'"]+)['"]/gm
const READERS = ['src/api/pendingReaders.ts', 'src/api/soldReaders.ts']
const FORBIDDEN_TARGET = /(?:^|\/)(?:analysis|panel)$/

interface Edge {
  readonly module: string
  readonly typeOnly: boolean
}

/** The module specifiers a file imports, as written, each with whether its statement is `import type`. */
function edgesOf(content: string): Edge[] {
  return [...content.matchAll(IMPORT)].map((match) => ({ module: match[2] ?? '', typeOnly: match[1] !== undefined }))
}

/** The `src/` path a relative specifier of `from` names, without an extension; null when not relative. */
function resolve(from: string, module: string): string | null {
  return module.startsWith('.') ? posix.join(posix.dirname(from), module) : null
}

/** One line per rule a source breaks. */
export function findSoldLeafBreaks(sources: Source[]): string[] {
  const out: string[] = []
  for (const { path, content } of sources) {
    for (const { module, typeOnly } of edgesOf(content)) {
      const target = resolve(path, module)
      if (target === null) continue
      if (READERS.includes(path) && FORBIDDEN_TARGET.test(target)) {
        out.push(`${path}: imports ${module}; a reader imports neither analysis nor panel`)
      }
      if (!path.startsWith('src/screens/')) continue
      if (/(?:^|\/)soldReaders$/.test(target)) out.push(`${path}: imports soldReaders; no screen reads the wire`)
      if (/(?:^|\/)pendingReaders$/.test(target) && !typeOnly) {
        out.push(`${path}: imports pendingReaders as a value; a screen imports it with import type only`)
      }
    }
  }
  return out
}
