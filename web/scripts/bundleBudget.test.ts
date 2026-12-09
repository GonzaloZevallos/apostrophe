import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'
import {
  CHARTS_ANCHOR_KEY,
  CHARTS_CHUNK_GZIP_CEILING_BYTES,
  CHARTS_SPIKE_MEASURED_GZIP_BYTES,
  CHARTS_VENDOR_CHUNK,
  CHARTS_VENDOR_GROUP,
  CHARTS_VENDOR_TEST,
  ceilingFor,
  checkBundle,
  gzipBytes,
  isChartsVendorChunk,
  passes,
  readManifest,
  runBudget,
  type BundleManifest,
} from './bundleBudget.ts'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const FIXTURE: unknown = JSON.parse(readFileSync(path.join(HERE, 'fixtures', 'bundle-manifest.json'), 'utf-8'))
const CLI = path.join(HERE, 'bundle-budget.mjs')

const SIZES = new Map<string, number>([
  ['assets/index-ENTRY.js', 9_000_000],
  ['assets/Analysis-SCREEN.js', 7_000_000],
  ['assets/ChartsImpl-CHARTS.js', 20_000],
  ['assets/shared-HASH.js', 5_000],
  ['assets/charts-vendor-HASH.js', 70_000],
  ['assets/other-HASH.js', 1_000],
])

function fixture(): Record<string, Record<string, unknown>> {
  return structuredClone(FIXTURE) as Record<string, Record<string, unknown>>
}

function manifestOf(edit: (manifest: Record<string, Record<string, unknown>>) => void): BundleManifest {
  const manifest = fixture()
  edit(manifest)
  return readManifest(manifest)
}

const CEILING = 100_000

describe('the pure budget over the app-shaped fixture', () => {
  it('passes when nothing reaches the charts chunk, with nothing to sum', () => {
    const unreached = manifestOf((m) => {
      delete m['src/screens/Analysis.tsx']?.dynamicImports
      delete m['src/components/charts/ChartsImpl.tsx']
      delete m['_charts-vendor-HASH.js']
    })
    const verdict = checkBundle(unreached, SIZES, CEILING, CHARTS_ANCHOR_KEY)
    expect(verdict).toEqual({ kind: 'unreached' })
    expect(passes(verdict)).toBe(true)
  })

  it('passes when reached and within budget, counting the charts chunk, the shared chunk and the vendor chunk once and the entry never', () => {
    const verdict = checkBundle(readManifest(FIXTURE), SIZES, CEILING, CHARTS_ANCHOR_KEY)
    expect(verdict).toEqual({
      kind: 'within',
      bytes: 20_000 + 5_000 + 70_000,
      ceiling: CEILING,
      chunks: [
        { file: 'assets/ChartsImpl-CHARTS.js', bytes: 20_000 },
        { file: 'assets/shared-HASH.js', bytes: 5_000 },
        { file: 'assets/charts-vendor-HASH.js', bytes: 70_000 },
      ],
    })
    expect(passes(verdict)).toBe(true)
  })

  it('fails when reached and over budget', () => {
    const verdict = checkBundle(readManifest(FIXTURE), SIZES, 94_999, CHARTS_ANCHOR_KEY)
    expect(verdict).toMatchObject({ kind: 'over', bytes: 95_000, ceiling: 94_999 })
    expect(passes(verdict)).toBe(false)
  })

  it('is within when the total equals the ceiling', () => {
    expect(checkBundle(readManifest(FIXTURE), SIZES, 95_000, CHARTS_ANCHOR_KEY).kind).toBe('within')
  })

  it('fails when reached but the manifest has no chunk for it', () => {
    const noChunk = manifestOf((m) => {
      delete m[CHARTS_ANCHOR_KEY]
    })
    const verdict = checkBundle(noChunk, SIZES, CEILING, CHARTS_ANCHOR_KEY)
    expect(verdict).toEqual({ kind: 'no-chunk', anchor: CHARTS_ANCHOR_KEY })
    expect(passes(verdict)).toBe(false)
  })

  it('counts a chunk reached twice once and in full, and leaves out the entry graph', () => {
    const twice = manifestOf((m) => {
      m['src/components/charts/ChartsImpl.tsx'] = {
        ...m['src/components/charts/ChartsImpl.tsx'],
        dynamicImports: ['_shared-HASH.js', '_charts-vendor-HASH.js'],
      }
    })
    const verdict = checkBundle(twice, SIZES, CEILING, CHARTS_ANCHOR_KEY)
    expect(verdict).toMatchObject({ kind: 'within', bytes: 95_000 })
    if (verdict.kind === 'within') expect(verdict.chunks.map((chunk) => chunk.file).sort()).toEqual([
      'assets/ChartsImpl-CHARTS.js',
      'assets/charts-vendor-HASH.js',
      'assets/shared-HASH.js',
    ])
  })

  it('leaves out a chunk the entry imports statically even when the charts chunk reaches it', () => {
    const shared = manifestOf((m) => {
      m['index.html'] = { ...m['index.html'], imports: ['_shared-HASH.js'] }
    })
    expect(checkBundle(shared, SIZES, CEILING, CHARTS_ANCHOR_KEY)).toMatchObject({ kind: 'within', bytes: 90_000 })
  })

  it.each([
    ['recharts', 'node_modules/recharts/es6/index.js'],
    ['a d3 package', 'node_modules/d3-scale/src/index.js'],
    ['@reduxjs/toolkit', 'node_modules/@reduxjs/toolkit/dist/index.js'],
  ])('fails when %s is in the entry graph', (_family, modulePath) => {
    expect(CHARTS_VENDOR_TEST.test(modulePath)).toBe(true)
    const polluted = manifestOf((m) => {
      m['index.html'] = { ...m['index.html'], imports: ['_charts-vendor-HASH.js'] }
    })
    const verdict = checkBundle(polluted, SIZES, CEILING, CHARTS_ANCHOR_KEY)
    expect(verdict).toEqual({ kind: 'entry-graph', chunk: '_charts-vendor-HASH.js' })
    expect(passes(verdict)).toBe(false)
  })

  it('fails on the entry graph even when nothing reaches the charts chunk', () => {
    const polluted = manifestOf((m) => {
      m['index.html'] = { ...m['index.html'], imports: ['_charts-vendor-HASH.js'] }
      delete m['src/screens/Analysis.tsx']?.dynamicImports
    })
    expect(checkBundle(polluted, SIZES, CEILING, CHARTS_ANCHOR_KEY).kind).toBe('entry-graph')
  })

  it('fails when the manifest has no entry chunk', () => {
    const noEntry = manifestOf((m) => {
      delete m['index.html']?.isEntry
    })
    const verdict = checkBundle(noEntry, SIZES, CEILING, CHARTS_ANCHOR_KEY)
    expect(verdict).toEqual({ kind: 'no-entry' })
    expect(passes(verdict)).toBe(false)
  })

  it('takes the entry graph as the union of every entry chunk\'s closure', () => {
    const several = manifestOf((m) => {
      m['second.html'] = { file: 'assets/other-HASH.js', isEntry: true, imports: ['_charts-vendor-HASH.js'] }
    })
    expect(checkBundle(several, SIZES, CEILING, CHARTS_ANCHOR_KEY)).toEqual({ kind: 'entry-graph', chunk: '_charts-vendor-HASH.js' })
  })

  it('refuses a manifest that names a chunk it does not have', () => {
    const broken = manifestOf((m) => {
      m['index.html'] = { ...m['index.html'], imports: ['_gone.js'] }
    })
    expect(() => checkBundle(broken, SIZES, CEILING, CHARTS_ANCHOR_KEY)).toThrow('the manifest has no entry _gone.js')
  })
})

describe('the group, the ceiling and the readers', () => {
  it('knows the vendor chunk by its name, else by its file prefix', () => {
    expect(isChartsVendorChunk({ file: 'assets/x.js', name: CHARTS_VENDOR_CHUNK })).toBe(true)
    expect(isChartsVendorChunk({ file: 'assets/charts-vendor-AbC.js' })).toBe(true)
    expect(isChartsVendorChunk({ file: 'assets/ChartsImpl-AbC.js', name: 'ChartsImpl' })).toBe(false)
    expect(isChartsVendorChunk({ file: 'assets/charts-vendor-AbC.js', name: 'index' })).toBe(false)
    expect(CHARTS_VENDOR_GROUP).toMatchObject({ name: CHARTS_VENDOR_CHUNK, test: CHARTS_VENDOR_TEST })
    expect(CHARTS_VENDOR_TEST.test('node_modules/react/index.js')).toBe(false)
    expect(CHARTS_VENDOR_TEST.test('node_modules/use-sync-external-store/shim/index.js')).toBe(false)
    expect(CHARTS_VENDOR_TEST.test('node_modules/use-sync-external-store/cjs/use-sync-external-store-with-selector.production.js')).toBe(true)
    expect(CHARTS_VENDOR_TEST.test('node_modules/react-dom/client.js')).toBe(false)
    expect(CHARTS_VENDOR_TEST.test('node_modules/react-router/dist/index.js')).toBe(false)
    for (const dependency of ['redux', 'immer', 'reselect', 'react-redux', 'es-toolkit', 'react-is', 'victory-vendor']) {
      expect(CHARTS_VENDOR_TEST.test(`node_modules/${dependency}/index.js`)).toBe(true)
    }
  })

  it('takes measured + 10%, capped at 120 kB, unless the measurement alone is over it', () => {
    expect(ceilingFor(100_000)).toBe(110_000)
    expect(ceilingFor(110_000)).toBe(120_000)
    expect(ceilingFor(120_000)).toBe(120_000)
    expect(ceilingFor(120_001)).toBe(132_002)
    expect(ceilingFor(150_000)).toBe(165_000)
  })

  it('keeps the literal ceiling equal to the rule over the measured bytes', () => {
    expect(CHARTS_CHUNK_GZIP_CEILING_BYTES).toBe(ceilingFor(CHARTS_SPIKE_MEASURED_GZIP_BYTES))
  })

  it('gzips at level 9', () => {
    const bytes = Buffer.from('the same words, again and again. '.repeat(200))
    expect(gzipBytes(bytes)).toBeGreaterThan(0)
    expect(gzipBytes(bytes)).toBeLessThan(bytes.byteLength)
  })

  it('refuses a malformed manifest', () => {
    expect(() => readManifest([])).toThrow('the manifest is not an object')
    expect(() => readManifest({ 'a.ts': { imports: [] } })).toThrow('manifest entry a.ts has no file')
    expect(() => readManifest({ 'a.ts': { file: 'a.js', imports: [1] } })).toThrow('manifest entry a.ts has bad imports')
    expect(() => readManifest({ 'a.ts': { file: 'a.js', dynamicImports: 'b' } })).toThrow('manifest entry a.ts has bad dynamicImports')
  })
})

describe('the command line', () => {
  const dirs: string[] = []
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
  })

  /** A dist directory holding `manifest` and a file per chunk, sized so the gzip total is `kb` kB of noise. */
  function dist(manifest: unknown, raw?: string): string {
    const dir = mkdtempSync(path.join(tmpdir(), 'bundle-budget-'))
    dirs.push(dir)
    mkdirSync(path.join(dir, '.vite'), { recursive: true })
    mkdirSync(path.join(dir, 'assets'), { recursive: true })
    if (manifest !== null) {
      writeFileSync(path.join(dir, '.vite', 'manifest.json'), raw ?? JSON.stringify(manifest))
      for (const chunk of Object.values(readManifest(manifest))) writeFileSync(path.join(dir, chunk.file), 'x')
    } else if (raw !== undefined) {
      writeFileSync(path.join(dir, '.vite', 'manifest.json'), raw)
    }
    return dir
  }

  function run(dir: string): { status: number | null; output: string } {
    const result = spawnSync(process.execPath, [CLI, dir], { encoding: 'utf-8' })
    return { status: result.status, output: result.stdout + result.stderr }
  }

  /** Random bytes do not compress, so a file of `size` random bytes gzips to about `size`. */
  function withBigChartsChunk(size: number): string {
    const dir = dist(FIXTURE)
    const random = Buffer.alloc(size)
    for (let i = 0; i < size; i += 1) random[i] = Math.floor(Math.random() * 256)
    writeFileSync(path.join(dir, 'assets', 'charts-vendor-HASH.js'), random)
    return dir
  }

  it('exits 0 and says unreached when nothing reaches the charts chunk', () => {
    const unreached = manifestOf((m) => {
      delete m['src/screens/Analysis.tsx']?.dynamicImports
      delete m['src/components/charts/ChartsImpl.tsx']
      delete m['_charts-vendor-HASH.js']
    })
    const result = run(dist(unreached))
    expect(result.status).toBe(0)
    expect(result.output).toContain('unreached')
  })

  it('exits 0 and prints the total and the ceiling when within budget', () => {
    const result = run(dist(FIXTURE))
    expect(result.status).toBe(0)
    expect(result.output).toContain('within')
    expect(result.output).toContain(`ceiling  ${CHARTS_CHUNK_GZIP_CEILING_BYTES}`)
  })

  it('exits non-zero when over budget', () => {
    const result = run(withBigChartsChunk(CHARTS_CHUNK_GZIP_CEILING_BYTES + 5_000))
    expect(result.status).not.toBe(0)
    expect(result.output).toContain('over')
  })

  it('exits non-zero when reached with no chunk', () => {
    const result = run(
      dist(
        manifestOf((m) => {
          delete m[CHARTS_ANCHOR_KEY]
        }),
      ),
    )
    expect(result.status).not.toBe(0)
    expect(result.output).toContain(`no-chunk: ${CHARTS_ANCHOR_KEY} is reached but the manifest has no chunk for it`)
  })

  it('exits non-zero and names the forbidden pattern when the entry graph holds the vendor chunk', () => {
    const result = run(
      dist(
        manifestOf((m) => {
          m['index.html'] = { ...m['index.html'], imports: ['_charts-vendor-HASH.js'] }
        }),
      ),
    )
    expect(result.status).not.toBe(0)
    expect(result.output).toContain('entry-graph: _charts-vendor-HASH.js is in the entry chunk')
    expect(result.output).toContain(CHARTS_VENDOR_TEST.source)
  })

  it('exits non-zero when the manifest has no entry chunk', () => {
    const result = run(
      dist(
        manifestOf((m) => {
          delete m['index.html']?.isEntry
        }),
      ),
    )
    expect(result.status).not.toBe(0)
    expect(result.output).toContain('no-entry: the manifest has no entry chunk')
  })

  it('exits non-zero, naming build.manifest, when the manifest is missing', () => {
    const result = run(dist(null))
    expect(result.status).not.toBe(0)
    expect(result.output).toContain('build.manifest: true in web/vite.config.ts')
  })

  it('exits non-zero, naming build.manifest, when the manifest is not JSON or not a manifest', () => {
    const notJson = run(dist(null, '{ not json'))
    expect(notJson.status).not.toBe(0)
    expect(notJson.output).toContain('build.manifest: true in web/vite.config.ts')
    const notManifest = run(dist(null, '[]'))
    expect(notManifest.status).not.toBe(0)
    expect(notManifest.output).toContain('the manifest is not an object')
  })

  it('reports the same lines through runBudget', () => {
    const missing = runBudget(path.join(tmpdir(), 'bundle-budget-no-such-dist'))
    expect(missing.exitCode).toBe(1)
    expect(missing.lines.join('\n')).toContain('build.manifest')
  })
})
