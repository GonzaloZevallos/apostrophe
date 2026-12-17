/** The Sold leaf import rules, on input they must reject and input they must accept, then over the real `src/`. */

import { expect, test } from 'vitest'
import { findSoldLeafBreaks } from './soldLeaves'

const SOLD = 'src/api/soldReaders.ts'
const PENDING = 'src/api/pendingReaders.ts'

test('a reader importing ./analysis, or import("../api/panel"), is found', () => {
  expect(findSoldLeafBreaks([{ path: SOLD, content: "import { readPendingList } from './analysis'" }])).toEqual([
    `${SOLD}: imports ./analysis; a reader imports neither analysis nor panel`,
  ])
  expect(findSoldLeafBreaks([{ path: PENDING, content: "const m = await import('../api/panel')" }])).toEqual([
    `${PENDING}: imports ../api/panel; a reader imports neither analysis nor panel`,
  ])
})

test('a reader importing only domain modules is accepted', () => {
  const content = "import { isUnit } from '../domain/units'\nimport type { Sold } from '../domain/sold'"
  expect(findSoldLeafBreaks([{ path: SOLD, content }, { path: PENDING, content }])).toEqual([])
})

test('a screen importing soldReaders is found, and so is a value import of pendingReaders', () => {
  const screen = 'src/screens/analisisCost.ts'
  expect(findSoldLeafBreaks([{ path: screen, content: "import { readSold } from '../api/soldReaders'" }])).toEqual([
    `${screen}: imports soldReaders; no screen reads the wire`,
  ])
  expect(findSoldLeafBreaks([{ path: screen, content: "import { readPendingList } from '../api/pendingReaders'" }])).toEqual([
    `${screen}: imports pendingReaders as a value; a screen imports it with import type only`,
  ])
})

test('a screen importing pendingReaders with import type is accepted', () => {
  const content = "import type { PendingByUnit } from '../api/pendingReaders'"
  expect(findSoldLeafBreaks([{ path: 'src/screens/analisisCost.ts', content }])).toEqual([])
})

const modules = import.meta.glob(['/src/**/*.{ts,tsx}'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const sources = Object.entries(modules).map(([path, content]) => ({ path: path.replace(/^\//, ''), content }))

test('the real sources keep the Sold leaf rules', () => {
  expect(sources.some(({ path }) => path === SOLD)).toBe(true)
  expect(findSoldLeafBreaks(sources.filter(({ path }) => !/\.test\.tsx?$/.test(path)))).toEqual([])
})
