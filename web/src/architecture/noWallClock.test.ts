/**
 * No vitest or e2e test file reads the real clock (ADR-0043, amendment web-wall-clock).
 * The real tree is scanned as raw text and must give zero findings; there is no allowlist.
 * A file is exempt only by pinning a literal fake instant (see `wallClock.ts`).
 *
 * The same tree shows that only `e2e/helpers/clock.ts` drives the page's clock (GH-2158).
 */

import { expect, it } from 'vitest'
import thisFile from './noWallClock.test.ts?raw'
import { findClockDriving, findWallClockReads, pinsFakeInstant } from './wallClock.js'

const files = {
  ...import.meta.glob(['../**/*.test.ts', '../**/*.test.tsx'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
  ...import.meta.glob('../../e2e/**/*.ts', { query: '?raw', import: 'default', eager: true }),
} as Record<string, string>

it('scans the test files it is meant to scan', () => {
  const paths = Object.keys(files)
  expect(paths.some((path) => path.endsWith('/api/keys.test.ts'))).toBe(true)
  expect(paths.some((path) => path.includes('/e2e/') && path.endsWith('fixtures.ts'))).toBe(true)
})

it('finds no real-clock read in any test file', () => {
  const findings = Object.entries(files).flatMap(([path, text]) =>
    findWallClockReads(text).map(({ line, pattern }) => `${path}:${line} ${pattern}`),
  )
  expect(findings).toEqual([])
})

const CLOCK_HELPER = '../../e2e/helpers/clock.ts'

it('lets only the clock helper drive the page clock in an e2e file', () => {
  const findings = Object.entries(files)
    .filter(([path]) => path.startsWith('../../e2e/') && path !== CLOCK_HELPER)
    .flatMap(([path, text]) => findClockDriving(text).map(({ line, method }) => `${path}:${line} ${method}`))
  expect(findings).toEqual([])
})

it('does find the calls of the clock helper, so the scan above is not blind', () => {
  expect(findClockDriving(files[CLOCK_HELPER] ?? '').map(({ method }) => method)).toEqual(
    expect.arrayContaining(['install', 'pauseAt', 'runFor', 'resume']),
  )
})

it('does not let the guard exempt itself by a pin of its own', () => {
  // A glob never lists the file that holds it, so this file is read by its own name.
  const own = [
    ...Object.entries(files).filter(([path]) => /(^|\/)wallClock\.test\.ts$/.test(path)),
    ['./noWallClock.test.ts', thisFile] as const,
  ]
  expect(own).toHaveLength(2)
  for (const [path, text] of own) {
    expect(pinsFakeInstant(text), path).toBe(false)
    expect(findWallClockReads(text), path).toEqual([])
  }
})
