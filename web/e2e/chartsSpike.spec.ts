/**
 * The charts spike (GH-1234, part 2): a test-only harness (`e2e/charts-spike/`, never an app
 * route and never in `dist`) built with Vite into a temporary directory and served by
 * `preview()`. It measures two things:
 *
 * - the gzip bytes of the charts chunk and of every non-entry chunk it reaches, shared chunks
 *   in full, printed to stdout for the budget part to use (`measureCharts`);
 * - the Mobile check's rules on a stacked bar at 320 px, light and dark: colour and geometry
 *   loaded, content shift on release while the chart import is held. Any violation fails the
 *   cell; no offender list is read.
 *
 * `ChartsImpl` has no line chart yet, so the bytes are a lower bound.
 */

import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { readFileSync } from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import react from '@vitejs/plugin-react'
import type { Page } from '@playwright/test'
import { build, preview, type InlineConfig, type Manifest, type PreviewServer } from 'vite'
import { E2E_HOST } from './env.js'
import { expect, test } from './fixtures.js'
import { freePort } from './freePort.js'
import { COLOUR_COLLECTOR } from './mobile/collectColour.js'
import { collect, GEOMETRY_COLLECTOR, type CellId } from './mobile/collect.js'
import { SHIFT_COLLECTOR } from './mobile/collectLoading.js'
import { newCell, THEMES } from './mobile/cells.js'
import { painted, settle } from './mobile/walk.js'

const WEB_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const HARNESS_ROOT = path.join(WEB_ROOT, 'e2e', 'charts-spike')
const CHARTS_IMPL = path.join(WEB_ROOT, 'src', 'components', 'charts', 'ChartsImpl.tsx')
const SCREEN = path.join(HARNESS_ROOT, 'screen.tsx')
const SIBLING = path.join(HARNESS_ROOT, 'sibling.tsx')

/** How long the held chart import has to show up as a request (the same wait the walk gives a held fetch). */
const FETCH_WAIT_MS = 300

const SIGNED_OUT = { cookies: [], origins: [] } as { cookies: []; origins: [] }

// ---------------------------------------------------------------------------------------
// The byte walk and the manifest readers: pure, so a literal manifest proves them.
// ---------------------------------------------------------------------------------------

interface ChunkBytes {
  readonly file: string
  readonly bytes: number
}

interface Measurement {
  readonly chunks: readonly ChunkBytes[]
  readonly total: number
  /** Walked chunks that a chunk outside the walk also imports. */
  readonly shared: number
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

/** Reads the manifest Vite wrote, keeping only what the walk uses; a malformed entry throws. */
function parseManifest(raw: unknown): Manifest {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('the manifest is not an object')
  const manifest: Manifest = {}
  for (const [key, chunk] of Object.entries(raw)) {
    const file: unknown = Reflect.get(Object(chunk), 'file')
    const imports: unknown = Reflect.get(Object(chunk), 'imports')
    const isEntry: unknown = Reflect.get(Object(chunk), 'isEntry')
    if (typeof file !== 'string') throw new Error(`manifest entry ${key} has no file`)
    if (imports !== undefined && !isStringList(imports)) throw new Error(`manifest entry ${key} has bad imports`)
    manifest[key] = { file, ...(imports === undefined ? {} : { imports }), ...(isEntry === true ? { isEntry: true } : {}) }
  }
  return manifest
}

/** The one manifest key whose source is `target`, keys being relative to `root`; anything else throws and lists the keys. */
function findEntry(manifest: Manifest, root: string, target: string): string {
  const keys = Object.keys(manifest)
  const matches = keys.filter((key) => path.resolve(root, key) === target)
  const [only] = matches
  if (only === undefined || matches.length !== 1) {
    throw new Error(`expected exactly one manifest entry for ${target}, found ${matches.length}; keys: ${keys.join(', ')}`)
  }
  return only
}

/**
 * From `startKey` follows `imports` recursively, never counting an entry chunk, each chunk once
 * and in full, as gzip (level 9) of the emitted file's bytes.
 */
function measureCharts(manifest: Manifest, startKey: string, read: (file: string) => Uint8Array): Measurement {
  const walked = new Map<string, ChunkBytes>()
  const visit = (key: string): void => {
    if (walked.has(key)) return
    const chunk = manifest[key]
    if (chunk === undefined) throw new Error(`the manifest has no entry ${key}`)
    if (chunk.isEntry === true) return
    walked.set(key, { file: chunk.file, bytes: gzipSync(read(chunk.file), { level: 9 }).byteLength })
    for (const dependency of chunk.imports ?? []) visit(dependency)
  }
  visit(startKey)
  const outside = Object.entries(manifest).filter(([key]) => !walked.has(key))
  const shared = [...walked.keys()].filter((key) => outside.some(([, chunk]) => chunk.imports?.includes(key) === true)).length
  const chunks = [...walked.values()]
  return { chunks, total: chunks.reduce((sum, chunk) => sum + chunk.bytes, 0), shared }
}

/** A non-entry chunk both `first` and `second` import, if the build made one. */
function sharedBetween(manifest: Manifest, first: string, second: string): string[] {
  const a = manifest[first]?.imports ?? []
  const b = manifest[second]?.imports ?? []
  return a.filter((key) => b.includes(key) && manifest[key]?.isEntry !== true)
}

function printMeasurement(measured: Measurement): void {
  const lines = [
    'charts spike: gzip bytes of the charts chunk and the non-entry chunks it reaches (bar only, no line chart: lower bound)',
    ...measured.chunks.map((chunk) => `  ${chunk.file}  ${chunk.bytes}`),
    `  total  ${measured.total}`,
    `  shared chunks counted: ${measured.shared}`,
  ]
  console.log(lines.join('\n'))
}

test.describe('the byte walk', () => {
  const contents: Record<string, string> = {
    'entry.js': 'export const entry = "the entry chunk, never counted"; '.repeat(40),
    'charts.js': 'export const charts = "the charts chunk"; '.repeat(60),
    'mid.js': 'export const mid = "a chunk the charts chunk reaches"; '.repeat(50),
    'common.js': 'export const common = "a chunk two chunks reach"; '.repeat(70),
    'screen.js': 'export const screen = "outside the walk"; '.repeat(30),
  }
  const read = (file: string): Uint8Array => Buffer.from(contents[file] ?? '')
  const gzipped = (file: string): number => gzipSync(read(file), { level: 9 }).byteLength
  const manifest: Manifest = {
    'src/entry.ts': { file: 'entry.js', isEntry: true },
    'src/charts.ts': { file: 'charts.js', imports: ['src/entry.ts', 'src/mid.ts', 'src/common.ts'] },
    'src/mid.ts': { file: 'mid.js', imports: ['src/common.ts', 'src/entry.ts'] },
    'src/common.ts': { file: 'common.js' },
    'src/screen.ts': { file: 'screen.js', imports: ['src/entry.ts', 'src/common.ts'] },
  }

  test('counts a shared chunk once and in full, and an entry chunk never', () => {
    const measured = measureCharts(manifest, 'src/charts.ts', read)
    expect(measured.chunks.map((chunk) => chunk.file)).toEqual(['charts.js', 'mid.js', 'common.js'])
    expect(measured.chunks.map((chunk) => chunk.bytes)).toEqual([gzipped('charts.js'), gzipped('mid.js'), gzipped('common.js')])
    expect(measured.total).toBe(gzipped('charts.js') + gzipped('mid.js') + gzipped('common.js'))
    expect(measured.shared).toBe(1)
  })

  test('refuses a manifest that does not name the chunk it walks to', () => {
    const broken: Manifest = { 'src/charts.ts': { file: 'charts.js', imports: ['src/gone.ts'] } }
    expect(() => measureCharts(broken, 'src/charts.ts', read)).toThrow('the manifest has no entry src/gone.ts')
  })

  test('finds the one chunk whose source is the target, and refuses none or two', () => {
    const root = path.join(WEB_ROOT, 'e2e', 'charts-spike')
    const target = path.join(WEB_ROOT, 'src', 'one.tsx')
    const one: Manifest = { '../../src/one.tsx': { file: 'one.js' }, 'other.tsx': { file: 'other.js' } }
    expect(findEntry(one, root, target)).toBe('../../src/one.tsx')
    expect(() => findEntry({ 'other.tsx': { file: 'other.js' } }, root, target)).toThrow(
      `expected exactly one manifest entry for ${target}, found 0; keys: other.tsx`,
    )
    const twice: Manifest = { '../../src/one.tsx': { file: 'a.js' }, '../charts-spike/../../src/one.tsx': { file: 'b.js' } }
    expect(() => findEntry(twice, root, target)).toThrow(`expected exactly one manifest entry for ${target}, found 2`)
  })

  test('refuses a manifest entry without a file', () => {
    expect(() => parseManifest({ 'a.ts': { imports: [] } })).toThrow('manifest entry a.ts has no file')
    expect(() => parseManifest({ 'a.ts': { file: 'a.js', imports: [1] } })).toThrow('manifest entry a.ts has bad imports')
  })

  test('finds a non-entry chunk two chunks share', () => {
    expect(sharedBetween(manifest, 'src/mid.ts', 'src/screen.ts')).toEqual(['src/common.ts'])
    expect(sharedBetween(manifest, 'src/entry.ts', 'src/screen.ts')).toEqual([])
  })
})

// ---------------------------------------------------------------------------------------
// The built harness, served.
// ---------------------------------------------------------------------------------------

test.describe('the charts harness at 320 px', () => {
  test.describe.configure({ mode: 'serial' })

  let outDir = ''
  let server: PreviewServer | null = null
  let pageUrl = ''
  let manifest: Manifest = {}
  let chartsKey = ''

  const baseConfig = (): InlineConfig => ({
    configFile: false,
    root: HARNESS_ROOT,
    publicDir: false,
    logLevel: 'warn',
    plugins: [react()],
    build: { outDir, manifest: true, emptyOutDir: true },
  })

  async function startPreview(): Promise<PreviewServer> {
    const attempt = async (): Promise<PreviewServer> =>
      preview({ ...baseConfig(), preview: { host: E2E_HOST, port: await freePort(E2E_HOST), strictPort: true } })
    try {
      return await attempt()
    } catch (error) {
      const taken = error instanceof Error && (Reflect.get(error, 'code') === 'EADDRINUSE' || /already in use/.test(error.message))
      if (!taken) throw error
      return attempt()
    }
  }

  test.beforeAll(async () => {
    outDir = await mkdtemp(path.join(os.tmpdir(), 'charts-spike-'))
    await build(baseConfig())
    manifest = parseManifest(JSON.parse(await readFile(path.join(outDir, '.vite', 'manifest.json'), 'utf-8')))
    chartsKey = findEntry(manifest, HARNESS_ROOT, CHARTS_IMPL)
    printMeasurement(measureCharts(manifest, chartsKey, (file) => readFileSync(path.join(outDir, file))))
    server = await startPreview()
    const [local] = server.resolvedUrls?.local ?? []
    if (local === undefined) throw new Error('the preview server reported no local URL')
    pageUrl = local
  })

  test.afterAll(async () => {
    await server?.close()
    if (outDir !== '') await rm(outDir, { recursive: true, force: true })
  })

  test('the build splits a chunk the screen and the sibling share', () => {
    const screen = findEntry(manifest, HARNESS_ROOT, SCREEN)
    const sibling = findEntry(manifest, HARNESS_ROOT, SIBLING)
    expect(sharedBetween(manifest, screen, sibling).length).toBeGreaterThan(0)
  })

  for (const theme of THEMES) {
    test(`the stacked bar holds the Mobile rules at 320x568, ${theme}`, async ({ browser }) => {
      const cell: CellId = { screen: 'charts-spike', size: '320x568', theme }
      const chartsFile = manifest[chartsKey]?.file
      if (chartsFile === undefined) throw new Error('the charts chunk has no file')
      const chartsUrl = new URL(chartsFile, pageUrl).href
      const context = await newCell(browser, cell.size, cell.theme, SIGNED_OUT)
      try {
        const page = await context.newPage()
        let held = 0
        let release: () => void = () => {}
        const gate = new Promise<void>((resolve) => {
          release = resolve
        })
        await page.route(chartsUrl, async (route) => {
          held += 1
          await gate
          await route.fallback()
        })

        await page.goto(pageUrl)
        await expect(page.locator('[aria-busy="true"]')).toBeVisible()
        await expect.poll(() => held, { timeout: FETCH_WAIT_MS }).toBeGreaterThan(0)
        await painted(page)

        await page.evaluate(() => {
          if (window.__phone !== undefined) window.__phone.releasedAt = performance.now()
        })
        release()
        await expect(page.locator('main svg path[fill^="var(--grafico"]').first()).toBeVisible()
        await settle(page)

        const violations = [
          ...(await collect(page, 'released', cell, [SHIFT_COLLECTOR])),
          ...(await collect(page, 'loaded', cell, [COLOUR_COLLECTOR, GEOMETRY_COLLECTOR])),
        ]
        expect(violations).toEqual([])

        await expectSegmentsStrokedWithTheBackground(page)
      } finally {
        await context.close()
      }
    })
  }
})

interface SegmentFacts {
  readonly stroke: string
  readonly strokeWidth: number
  readonly fill: string
}

/** What the page says: the segments drawn and the chart background token resolved to rgb through a probe's colour, and the page's own background. */
async function readSegments(page: Page): Promise<{ rows: number; segments: SegmentFacts[]; chartBackground: string; background: string }> {
  return page.evaluate(() => {
    const resolve = (scope: Element, name: string): string => {
      const probe = document.createElement('span')
      probe.style.color = `var(${name})`
      scope.append(probe)
      const colour = getComputedStyle(probe).color
      probe.remove()
      return colour
    }
    const box = document.querySelector('[style*="alto-grafico-barra"]')
    if (box === null) throw new Error('the page has no chart box')
    const segments = Array.from(box.querySelectorAll('svg path[fill^="var(--grafico"]')).map((path) => {
      const style = getComputedStyle(path)
      return { stroke: style.stroke, strokeWidth: Number.parseFloat(style.strokeWidth), fill: style.fill }
    })
    return {
      rows: document.querySelectorAll('main li').length,
      segments,
      chartBackground: resolve(box, '--fondo-grafico'),
      background: getComputedStyle(document.documentElement).backgroundColor,
    }
  })
}

async function expectSegmentsStrokedWithTheBackground(page: Page): Promise<void> {
  const facts = await readSegments(page)
  console.log(`charts spike: --fondo-grafico equals the page background: ${facts.chartBackground === facts.background}`)
  expect(facts.segments).toHaveLength(facts.rows)
  expect(facts.rows).toBeGreaterThan(0)
  for (const segment of facts.segments) {
    expect(segment.stroke).toBe(facts.chartBackground)
    expect(segment.strokeWidth).toBeGreaterThan(0)
    expect(segment.fill).not.toBe(segment.stroke)
  }
}
