/**
 * The charts spike (GH-1234, part 2): a test-only harness (`e2e/charts-spike/`, never an app
 * route and never in `dist`) built with Vite into a temporary directory and served by
 * `preview()`. It measures two things:
 *
 * - the gzip bytes of the charts chunk and of every non-entry chunk it reaches, shared chunks
 *   in full, checked by `checkBundle` (`scripts/bundleBudget.ts`) against the ceiling and printed to stdout;
 * - the Mobile check's rules on a stacked bar at 320 px, light and dark: colour and geometry
 *   loaded, content shift on release while the chart import is held. Any violation fails the
 *   cell; no offender list is read.
 *
 * `ChartsImpl` has no line chart yet, so the bytes are a lower bound.
 */

import { mkdtemp, rm } from 'node:fs/promises'
import * as os from 'node:os'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import type { Page } from '@playwright/test'
import { build, preview, type InlineConfig, type PreviewServer } from 'vite'
import {
  CHARTS_CHUNK_GZIP_CEILING_BYTES,
  CHARTS_VENDOR_GROUP,
  checkBundle,
  formatVerdict,
  isChartsVendorChunk,
  measureDist,
  type BundleManifest,
  type BundleVerdict,
} from '../scripts/bundleBudget.ts'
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

/** The one manifest key whose source is `target`, keys being relative to `root`; anything else throws and lists the keys. */
function findEntry(manifest: BundleManifest, root: string, target: string): string {
  const keys = Object.keys(manifest)
  const matches = keys.filter((key) => path.resolve(root, key) === target)
  const [only] = matches
  if (only === undefined || matches.length !== 1) {
    throw new Error(`expected exactly one manifest entry for ${target}, found ${matches.length}; keys: ${keys.join(', ')}`)
  }
  return only
}

/** A non-entry chunk both `first` and `second` import, if the build made one. */
function sharedBetween(manifest: BundleManifest, first: string, second: string): string[] {
  const a = manifest[first]?.imports ?? []
  const b = manifest[second]?.imports ?? []
  return a.filter((key) => b.includes(key) && manifest[key]?.isEntry !== true)
}

test.describe('the manifest readers', () => {
  const manifest: BundleManifest = {
    'src/entry.ts': { file: 'entry.js', isEntry: true },
    'src/mid.ts': { file: 'mid.js', imports: ['src/common.ts', 'src/entry.ts'] },
    'src/common.ts': { file: 'common.js' },
    'src/screen.ts': { file: 'screen.js', imports: ['src/entry.ts', 'src/common.ts'] },
  }

  test('finds the one chunk whose source is the target, and refuses none or two', () => {
    const root = path.join(WEB_ROOT, 'e2e', 'charts-spike')
    const target = path.join(WEB_ROOT, 'src', 'one.tsx')
    const one: BundleManifest = { '../../src/one.tsx': { file: 'one.js' }, 'other.tsx': { file: 'other.js' } }
    expect(findEntry(one, root, target)).toBe('../../src/one.tsx')
    expect(() => findEntry({ 'other.tsx': { file: 'other.js' } }, root, target)).toThrow(
      `expected exactly one manifest entry for ${target}, found 0; keys: other.tsx`,
    )
    const twice: BundleManifest = { '../../src/one.tsx': { file: 'a.js' }, '../charts-spike/../../src/one.tsx': { file: 'b.js' } }
    expect(() => findEntry(twice, root, target)).toThrow(`expected exactly one manifest entry for ${target}, found 2`)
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
  let manifest: BundleManifest = {}
  let verdict: BundleVerdict = { kind: 'no-entry' }
  let chartsKey = ''

  const baseConfig = (): InlineConfig => ({
    configFile: false,
    root: HARNESS_ROOT,
    publicDir: false,
    logLevel: 'warn',
    plugins: [react()],
    build: {
      outDir,
      manifest: true,
      emptyOutDir: true,
      rolldownOptions: { output: { codeSplitting: { groups: [CHARTS_VENDOR_GROUP] } } },
    },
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
    const built = measureDist(outDir)
    manifest = built.manifest
    chartsKey = findEntry(manifest, HARNESS_ROOT, CHARTS_IMPL)
    verdict = checkBundle(manifest, built.gzipSizes, CHARTS_CHUNK_GZIP_CEILING_BYTES, chartsKey)
    console.log(['charts spike (bar only, no line chart: lower bound)', ...formatVerdict(verdict)].join('\n'))
    server = await startPreview()
    const [local] = server.resolvedUrls?.local ?? []
    if (local === undefined) throw new Error('the preview server reported no local URL')
    pageUrl = local
  })

  test.afterAll(async () => {
    await server?.close()
    if (outDir !== '') await rm(outDir, { recursive: true, force: true })
  })

  test('the charts chunk and what it reaches are within the budget, and the entry graph is clean', () => {
    expect(verdict.kind).toBe('within')
    if (verdict.kind === 'within') expect(verdict.bytes).toBeGreaterThan(0)
  })

  test('the build makes exactly one charts vendor chunk', () => {
    expect(Object.values(manifest).filter((chunk) => isChartsVendorChunk(chunk))).toHaveLength(1)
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
