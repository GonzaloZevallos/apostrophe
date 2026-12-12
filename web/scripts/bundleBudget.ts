/**
 * The charts bundle budget (GH-1234). Every fact about Vite's manifest lives here: the chunk
 * group that holds the charts vendor code, the chunk walk, the byte sum and the ceiling. The
 * command line (`bundle-budget.mjs`) and the charts spike spec are thin callers.
 *
 * Run under Node's type stripping (like `checkWorkers.ts`): no enums, no parameter properties.
 */

import { readFileSync } from 'node:fs'
import * as path from 'node:path'
import { gzipSync } from 'node:zlib'

// ---------------------------------------------------------------------------------------
// The chunk group.
// ---------------------------------------------------------------------------------------

export const CHARTS_VENDOR_CHUNK = 'charts-vendor'

/**
 * The modules only the charts chunk may pull in: Recharts, its `d3-*` packages and Redux Toolkit, and
 * the rest of Recharts' own runtime dependencies (`npm ls recharts`, React excluded: the entry shares it).
 * Those must sit in the same chunk: with `includeDependenciesRecursively: false` a dependency left outside
 * ends up in the `ChartsImpl` chunk, and then the two chunks import each other.
 * `use-sync-external-store` is matched only through its `with-selector` files (`react-redux`'s): its shim is
 * `react-i18next`'s too (the entry), and in the vendor chunk it would make the entry import Recharts. The
 * harness entry uses the shim as the app's does, so the shim sits in the entry chunk in both builds.
 */
export const CHARTS_VENDOR_TEST =
  /node_modules[\\/](recharts|d3-[^\\/]+|internmap|victory-vendor|@reduxjs[\\/]toolkit|@standard-schema[\\/][^\\/]+|immer|redux|redux-thunk|react-redux|reselect|decimal\.js-light|es-toolkit|eventemitter3|tiny-invariant|react-is)[\\/]|node_modules[\\/]use-sync-external-store[\\/](?:[^\\/]+[\\/])*[^\\/]*with-selector/

/**
 * The rolldown code-splitting group for the charts vendor code, spread
 * into `build.rolldownOptions.output.codeSplitting.groups`. `includeDependenciesRecursively: false` is
 * load-bearing: left on (rolldown's default) the group also captures React and React DOM, which the
 * entry shares, and the entry then imports the whole vendor chunk.
 */
export const CHARTS_VENDOR_GROUP = {
  name: CHARTS_VENDOR_CHUNK,
  test: CHARTS_VENDOR_TEST,
  includeDependenciesRecursively: false,
}

// ---------------------------------------------------------------------------------------
// The measure and the ceiling.
// ---------------------------------------------------------------------------------------

/** The manifest key of the one module that imports Recharts: what `load.ts` dynamically imports. */
export const CHARTS_ANCHOR_KEY = 'src/components/charts/ChartsImpl.tsx'

/** A kB is 1000 bytes here. */
const CAP_BYTES = 120_000

/**
 * The ceiling for a measurement: measured + 10%, capped at 120 kB gzip. When the measurement alone is
 * over the cap the ceiling is still measured + 10%, for the reason "lazy, phone-only, outside the
 * initial load".
 */
export function ceilingFor(measured: number): number {
  const withMargin = Math.ceil((measured * 11) / 10)
  return measured > CAP_BYTES ? withMargin : Math.min(withMargin, CAP_BYTES)
}

/**
 * The spike's measurement (`e2e/chartsSpike.spec.ts`): gzip bytes of the charts chunk and every
 * non-entry chunk it reaches, shared chunks in full. Re-measured when `ChartsImpl` gained the bare
 * line (GH-1260): the first figure, 100 968, was a bar-only lower bound.
 */
export const CHARTS_SPIKE_MEASURED_GZIP_BYTES = 111_099

/** `ceilingFor(CHARTS_SPIKE_MEASURED_GZIP_BYTES)`, written out; a test keeps the two equal. */
export const CHARTS_CHUNK_GZIP_CEILING_BYTES = 120_000

/** The one place a file's bytes become a gzip size: level 9. */
export function gzipBytes(bytes: Uint8Array): number {
  return gzipSync(bytes, { level: 9 }).byteLength
}

// ---------------------------------------------------------------------------------------
// The manifest and the rules.
// ---------------------------------------------------------------------------------------

export interface ManifestChunk {
  readonly file: string
  readonly name?: string
  readonly isEntry?: boolean
  readonly isDynamicEntry?: boolean
  readonly imports?: readonly string[]
  readonly dynamicImports?: readonly string[]
}

export type BundleManifest = Readonly<Record<string, ManifestChunk>>

export interface ChunkBytes {
  readonly file: string
  readonly bytes: number
}

export type BundleVerdict =
  | { readonly kind: 'no-entry' }
  | { readonly kind: 'entry-graph'; readonly chunk: string }
  | { readonly kind: 'unreached' }
  | { readonly kind: 'no-chunk'; readonly anchor: string }
  | {
      readonly kind: 'within' | 'over'
      readonly bytes: number
      readonly ceiling: number
      readonly chunks: readonly ChunkBytes[]
    }

/** Whether a manifest chunk is the charts vendor group's: its `name`, else the file's basename prefix. */
export function isChartsVendorChunk(chunk: Pick<ManifestChunk, 'file' | 'name'>): boolean {
  if (chunk.name !== undefined) return chunk.name === CHARTS_VENDOR_CHUNK
  return path.posix.basename(chunk.file).startsWith(`${CHARTS_VENDOR_CHUNK}-`)
}

function chunkOf(manifest: BundleManifest, key: string): ManifestChunk {
  const chunk = manifest[key]
  if (chunk === undefined) throw new Error(`the manifest has no entry ${key}`)
  return chunk
}

/** The keys of every entry chunk and of everything they import statically, directly or not. */
function entryGraph(manifest: BundleManifest, entries: readonly string[]): Set<string> {
  const seen = new Set<string>()
  const pending = [...entries]
  for (let key = pending.pop(); key !== undefined; key = pending.pop()) {
    if (seen.has(key)) continue
    seen.add(key)
    pending.push(...(chunkOf(manifest, key).imports ?? []))
  }
  return seen
}

/**
 * The budget's two arms over a manifest, the gzip size of each emitted file (keyed by `file`) and a
 * ceiling:
 * - the entry graph (the union of every entry chunk's static imports closure) never holds the charts
 *   vendor chunk, and a manifest with no entry chunk never passes;
 * - when some chunk lists `anchorKey` in its `imports` or `dynamicImports` (that is how reaching
 *   `load.ts` shows, since `load.ts` holds the only `import()` of the anchor), the sum of every chunk
 *   reachable from it through both lists, shared chunks in full and each once, the entry graph left
 *   out, stays within the ceiling. Reached but with no chunk of its own fails; unreached passes.
 */
export function checkBundle(
  manifest: BundleManifest,
  gzipSizes: ReadonlyMap<string, number>,
  ceiling: number,
  anchorKey: string,
): BundleVerdict {
  const entries = Object.entries(manifest)
    .filter(([, chunk]) => chunk.isEntry === true)
    .map(([key]) => key)
  if (entries.length === 0) return { kind: 'no-entry' }

  const inEntryGraph = entryGraph(manifest, entries)
  for (const key of inEntryGraph) {
    if (isChartsVendorChunk(chunkOf(manifest, key))) return { kind: 'entry-graph', chunk: key }
  }

  const reached = Object.values(manifest).some(
    (chunk) => chunk.imports?.includes(anchorKey) === true || chunk.dynamicImports?.includes(anchorKey) === true,
  )
  if (!reached) return { kind: 'unreached' }
  if (manifest[anchorKey] === undefined) return { kind: 'no-chunk', anchor: anchorKey }

  const walked = new Map<string, ChunkBytes>()
  const pending = [anchorKey]
  for (let key = pending.pop(); key !== undefined; key = pending.pop()) {
    if (walked.has(key) || inEntryGraph.has(key)) continue
    const chunk = chunkOf(manifest, key)
    const bytes = gzipSizes.get(chunk.file)
    if (bytes === undefined) throw new Error(`no gzip size for ${chunk.file}`)
    walked.set(key, { file: chunk.file, bytes })
    pending.push(...(chunk.dynamicImports ?? []).toReversed(), ...(chunk.imports ?? []).toReversed())
  }
  const chunks = [...walked.values()]
  const total = chunks.reduce((sum, chunk) => sum + chunk.bytes, 0)
  return { kind: total > ceiling ? 'over' : 'within', bytes: total, ceiling, chunks }
}

/** A verdict passes only when the entry graph is clean and the charts chunk is unreached or within budget. */
export function passes(verdict: BundleVerdict): boolean {
  return verdict.kind === 'unreached' || verdict.kind === 'within'
}

// ---------------------------------------------------------------------------------------
// Reading the manifest and the built files.
// ---------------------------------------------------------------------------------------

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

/** Reads the manifest Vite wrote, keeping only what the rules use; a malformed entry throws. */
export function readManifest(raw: unknown): BundleManifest {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('the manifest is not an object')
  const manifest: Record<string, ManifestChunk> = {}
  for (const [key, value] of Object.entries(raw)) {
    const chunk = Object(value)
    const file: unknown = Reflect.get(chunk, 'file')
    const name: unknown = Reflect.get(chunk, 'name')
    const imports: unknown = Reflect.get(chunk, 'imports')
    const dynamicImports: unknown = Reflect.get(chunk, 'dynamicImports')
    if (typeof file !== 'string') throw new Error(`manifest entry ${key} has no file`)
    if (imports !== undefined && !isStringList(imports)) throw new Error(`manifest entry ${key} has bad imports`)
    if (dynamicImports !== undefined && !isStringList(dynamicImports)) {
      throw new Error(`manifest entry ${key} has bad dynamicImports`)
    }
    manifest[key] = {
      file,
      ...(typeof name === 'string' ? { name } : {}),
      ...(Reflect.get(chunk, 'isEntry') === true ? { isEntry: true } : {}),
      ...(Reflect.get(chunk, 'isDynamicEntry') === true ? { isDynamicEntry: true } : {}),
      ...(imports === undefined ? {} : { imports }),
      ...(dynamicImports === undefined ? {} : { dynamicImports }),
    }
  }
  return manifest
}

export function manifestPath(distDir: string): string {
  return path.join(distDir, '.vite', 'manifest.json')
}

/** Reads `<distDir>/.vite/manifest.json` and the gzip size (level 9) of every file it names. */
export function measureDist(distDir: string): { manifest: BundleManifest; gzipSizes: Map<string, number> } {
  const manifest = readManifest(JSON.parse(readFileSync(manifestPath(distDir), 'utf-8')))
  const gzipSizes = new Map<string, number>()
  for (const chunk of Object.values(manifest)) {
    if (!gzipSizes.has(chunk.file)) gzipSizes.set(chunk.file, gzipBytes(readFileSync(path.join(distDir, chunk.file))))
  }
  return { manifest, gzipSizes }
}

/** The verdict as printed lines: its kind, each chunk's file and bytes, the total and the ceiling. */
export function formatVerdict(verdict: BundleVerdict): string[] {
  switch (verdict.kind) {
    case 'no-entry':
      return ['bundle budget: no-entry: the manifest has no entry chunk, so the entry graph cannot be checked']
    case 'entry-graph':
      return [
        `bundle budget: entry-graph: ${verdict.chunk} is in the entry chunk's static imports`,
        `  forbidden modules there: ${CHARTS_VENDOR_TEST.source}`,
      ]
    case 'unreached':
      return ['bundle budget: unreached: no chunk reaches the charts chunk, nothing to sum']
    case 'no-chunk':
      return [`bundle budget: no-chunk: ${verdict.anchor} is reached but the manifest has no chunk for it`]
    case 'within':
    case 'over':
      return [
        `bundle budget: ${verdict.kind}: gzip bytes of the charts chunk and the non-entry chunks it reaches`,
        ...verdict.chunks.map((chunk) => `  ${chunk.file}  ${chunk.bytes}`),
        `  total  ${verdict.bytes}`,
        `  ceiling  ${verdict.ceiling}`,
      ]
  }
}

/** Checks the built `distDir`; the lines to print and the exit code (0 only when the verdict passes). */
export function runBudget(distDir: string): { exitCode: number; lines: string[] } {
  try {
    const { manifest, gzipSizes } = measureDist(distDir)
    const verdict = checkBundle(manifest, gzipSizes, CHARTS_CHUNK_GZIP_CEILING_BYTES, CHARTS_ANCHOR_KEY)
    return { exitCode: passes(verdict) ? 0 : 1, lines: formatVerdict(verdict) }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return {
      exitCode: 1,
      lines: [
        `bundle budget: cannot read the build in ${distDir}: ${reason}`,
        `  expected ${manifestPath(distDir)}: build with build.manifest: true in web/vite.config.ts`,
      ],
    }
  }
}
