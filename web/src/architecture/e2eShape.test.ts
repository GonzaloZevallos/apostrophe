// @vitest-environment node
/**
 * The shape of the e2e run (GH-251, ADR-0040 amendment): one Playwright phase, every spec
 * in exactly one project, the browser zone and locale pinned once, and the evidence of a
 * red run written to a directory the config reads from `PLAYWRIGHT_OUTPUT_DIR`.
 *
 * The real `playwright.config.ts` is imported, and the patterns tested are the `RegExp`s it
 * holds, never a copy of them. Nothing here spawns Playwright.
 */

import { existsSync, readdirSync } from 'node:fs'
import * as path from 'node:path'
import type { PlaywrightTestConfig } from '@playwright/test'
import { afterEach, describe, expect, it, vi } from 'vitest'
import config from '../../playwright.config'

// Vitest runs with `web/` as its root (`npm --prefix web test`).
const E2E_DIR = path.join(process.cwd(), 'e2e')
const OUTPUT_DIR_VARIABLE = 'PLAYWRIGHT_OUTPUT_DIR'
const DEFAULT_OUTPUT_DIR = 'test-results/local'

type Project = NonNullable<PlaywrightTestConfig['projects']>[number]
type Pattern = NonNullable<Project['testMatch']>

/** The `RegExp`s of a `testMatch`/`testIgnore` value; anything else is returned as `bad`. */
function patternsOf(value: Pattern | undefined): { regexps: RegExp[]; bad: unknown[] } {
  if (value === undefined) return { regexps: [], bad: [] }
  const items: unknown[] = Array.isArray(value) ? value : [value]
  return {
    regexps: items.filter((item): item is RegExp => item instanceof RegExp),
    bad: items.filter((item) => !(item instanceof RegExp)),
  }
}

/** The projects of `cfg` that would run `specFile`, by the config's own patterns. */
function projectsRunning(cfg: PlaywrightTestConfig, specFile: string): string[] {
  return (cfg.projects ?? [])
    .filter((project) => {
      const match = patternsOf(project.testMatch)
      const ignore = patternsOf(project.testIgnore)
      const matched = match.regexps.length === 0 || match.regexps.some((re) => re.test(specFile))
      const ignored = ignore.regexps.some((re) => re.test(specFile))
      return matched && !ignored
    })
    .map((project) => project.name ?? '')
}

function specFiles(): string[] {
  return readdirSync(E2E_DIR).filter((name) => name.endsWith('.spec.ts'))
}

async function loadConfig(
  outputDir: string | undefined,
  ci?: string,
): Promise<PlaywrightTestConfig> {
  vi.resetModules()
  if (outputDir === undefined) vi.stubEnv(OUTPUT_DIR_VARIABLE, undefined)
  else vi.stubEnv(OUTPUT_DIR_VARIABLE, outputDir)
  if (ci === undefined) vi.stubEnv('CI', undefined)
  else vi.stubEnv('CI', ci)
  const loaded = await import('../../playwright.config')
  return loaded.default
}

function junitPathOf(cfg: PlaywrightTestConfig): unknown {
  const reporters = Array.isArray(cfg.reporter) ? cfg.reporter : []
  const junit = reporters.find((entry) => Array.isArray(entry) && entry[0] === 'junit')
  if (!Array.isArray(junit)) return undefined
  const options: unknown = junit[1]
  if (typeof options !== 'object' || options === null) return undefined
  return 'outputFile' in options ? options.outputFile : undefined
}

/** What keeps the run from being judged on its Content-Security-Policy violations. */
function teardownProblems(cfg: PlaywrightTestConfig): string[] {
  const registered = cfg.globalTeardown
  if (registered === undefined) return ['no globalTeardown is registered']
  if (registered !== './e2e/cspTeardown.ts') return [`globalTeardown is ${String(registered)}`]
  return existsSync(path.join(process.cwd(), registered)) ? [] : [`${registered} does not exist`]
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("the run's verdict on the Content-Security-Policy", () => {
  it('registers a globalTeardown that exists', () => {
    expect(teardownProblems(config)).toEqual([])
  })

  it('rejects a config that registers none, or another', () => {
    expect(teardownProblems({})).toEqual(['no globalTeardown is registered'])
    expect(teardownProblems({ globalTeardown: './e2e/other.ts' })).toEqual(['globalTeardown is ./e2e/other.ts'])
  })
})

describe('the projects of the e2e run', () => {
  it('has no timed project: the run is one phase', () => {
    const names = (config.projects ?? []).map((project) => project.name)
    expect(names).not.toContain('timed')
    // The phone check's two projects (GH-80) run in the same single phase. They are listed first
    // on purpose: Playwright queues projects in this order, and the eight phone cells are the
    // longest tests (about 4 min alone, 6 under load), so queued last they left workers idle
    // and the run crossed the gate's 1500 s with every test green.
    expect(names).toEqual(['mobile-setup', 'mobile', 'secure-origin', 'phone-country-uy', 'dates-en-us', 'insecure-origin'])
  })

  it('selects specs only with RegExp values taken from the config', () => {
    for (const project of config.projects ?? []) {
      expect(patternsOf(project.testMatch).bad).toEqual([])
      expect(patternsOf(project.testIgnore).bad).toEqual([])
    }
  })

  it('puts every spec file in exactly one project', () => {
    const files = specFiles()
    expect(files.length).toBeGreaterThan(20)
    const misplaced = files
      .map((file) => ({ file, projects: projectsRunning(config, file) }))
      .filter(({ projects }) => projects.length !== 1)
    expect(misplaced).toEqual([])
  })

  it('runs sales.spec.ts in secure-origin and the insecure-origin spec in its own project', () => {
    expect(projectsRunning(config, 'sales.spec.ts')).toEqual(['secure-origin'])
    expect(projectsRunning(config, 'catalogInsecureOrigin.spec.ts')).toEqual(['insecure-origin'])
  })

  it('runs the charts spike spec in the mobile project only', () => {
    expect(projectsRunning(config, 'chartsSpike.spec.ts')).toEqual(['mobile'])
  })

  it('runs the Sale detail figure spec in the mobile project only', () => {
    expect(projectsRunning(config, 'saleDetailFigure.spec.ts')).toEqual(['mobile'])
  })

  it('runs the sold figure-split spec in the mobile project only', () => {
    expect(projectsRunning(config, 'soldFigureSplit.spec.ts')).toEqual(['mobile'])
  })

  it('runs the layout rules spec in the mobile project only', () => {
    expect(projectsRunning(config, 'layoutRules.spec.ts')).toEqual(['mobile'])
  })

  it('rejects a config that keeps a spec out of every project, or in two', () => {
    const none = { projects: [{ name: 'a', testMatch: /^nothing$/ }] }
    const twice = { projects: [{ name: 'a' }, { name: 'b' }] }
    expect(projectsRunning(none, 'sales.spec.ts')).toEqual([])
    expect(projectsRunning(twice, 'sales.spec.ts')).toEqual(['a', 'b'])
  })

  it('names a pattern that is not a RegExp instead of trusting it', () => {
    expect(patternsOf('sales.spec.ts' as Pattern).bad).toEqual(['sales.spec.ts'])
    expect(patternsOf([/a/, 'b'] as Pattern).bad).toEqual(['b'])
  })

  it('pins the browser zone and locale once, in the top-level use', () => {
    expect(config.use?.timezoneId).toBe('America/Argentina/Buenos_Aires')
    expect(config.use?.locale).toBe('es-AR')
    // A non-default device is a project (GH-686, invariant: a spec never sets its own).
    for (const project of config.projects ?? []) {
      if (project.name === 'phone-country-uy') continue
      expect(project.use?.timezoneId).toBeUndefined()
      if (project.name === 'dates-en-us') continue
      expect(project.use?.locale).toBeUndefined()
    }
  })

  it('runs the en-US date spec only in its own project, in the Argentine zone', () => {
    expect(projectsRunning(config, 'datesEnUs.spec.ts')).toEqual(['dates-en-us'])
    const enUs = (config.projects ?? []).find((project) => project.name === 'dates-en-us')
    expect(enUs?.use?.locale).toBe('en-US')
    expect(enUs?.use?.timezoneId).toBeUndefined()
    expect(enUs?.use?.viewport).toEqual({ width: 390, height: 844 })
  })

  it('runs the Phone country spec only in its own Uruguayan project', () => {
    expect(projectsRunning(config, 'phoneCountry.spec.ts')).toEqual(['phone-country-uy'])
    const uy = (config.projects ?? []).find((project) => project.name === 'phone-country-uy')
    expect(uy?.use?.locale).toBe('es-UY')
    expect(uy?.use?.timezoneId).toBe('America/Montevideo')
    expect(uy?.use?.viewport).toEqual({ width: 390, height: 844 })
  })

  it('keeps a trace and a screenshot of a failing test only', () => {
    expect(config.use?.trace).toBe('retain-on-failure')
    expect(config.use?.screenshot).toBe('only-on-failure')
  })

  it('keeps the load settings: three workers, and no retries with CI unset', async () => {
    expect(config.workers).toBe(3)
    const local = await loadConfig(undefined, undefined)
    expect(local.retries).toBe(0)
  })

  it('retries a failed test exactly once when CI is set (GH-563, ADR-0040)', async () => {
    const ci = await loadConfig(undefined, 'true')
    expect(ci.retries).toBe(1)
  })
})

describe('where a run leaves its evidence', () => {
  it('uses the fixed default directory when PLAYWRIGHT_OUTPUT_DIR is unset', async () => {
    const cfg = await loadConfig(undefined)
    expect(cfg.outputDir).toBe(DEFAULT_OUTPUT_DIR)
    expect(junitPathOf(cfg)).toBe(`${DEFAULT_OUTPUT_DIR}/junit.xml`)
  })

  it('uses PLAYWRIGHT_OUTPUT_DIR for the output and the junit file when it is set', async () => {
    const cfg = await loadConfig('test-results/abc1234-20261016T120000Z')
    expect(cfg.outputDir).toBe('test-results/abc1234-20261016T120000Z')
    expect(junitPathOf(cfg)).toBe('test-results/abc1234-20261016T120000Z/junit.xml')
  })

  it('keeps the list reporter beside the junit one, and the json one that feeds the flaky report', async () => {
    const cfg = await loadConfig(undefined)
    const names = (Array.isArray(cfg.reporter) ? cfg.reporter : []).map((entry) =>
      Array.isArray(entry) ? entry[0] : entry,
    )
    expect(names).toEqual(['list', 'junit', 'json'])
  })
})
