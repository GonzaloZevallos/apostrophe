/**
 * CustomerTypeahead is not routed (GH-1421 part 1): no non-test module under `src/` imports it, not
 * even the test harness. Fails on a static import, an `export * from` barrel, a lazy `import()` or an
 * `import.meta.glob` that reaches it from any module that is not a test.
 *
 * The `front-exclude.json` entry (D-62e6dc23) and this test stay until #1404 mounts the component:
 * #1404 removes the entry and deletes this test. #1437 (the failed-read notice) must not remove them.
 */

import { expect, test } from 'vitest'

interface Source {
  path: string
  content: string
}

/** A path separator before the name keeps `../sales/customerTypeahead` (the pure module) out. */
const IMPORT_OF_TYPEAHEAD = /(?:from|import)\s*\(?\s*['"][^'"]*\/CustomerTypeahead(?:\.tsx)?['"]/
const EXPORT_STAR_OF_TYPEAHEAD = /export\s*\*\s*(?:as\s+\w+\s+)?from\s*['"][^'"]*\/CustomerTypeahead(?:\.tsx)?['"]/
const GLOB_OF_TYPEAHEAD = /import\.meta\.glob\s*\([^)]*\/CustomerTypeahead[^)]*\)/

function isTest(path: string): boolean {
  return /\.test\.tsx?$/.test(path)
}

/** The non-test modules whose source reaches CustomerTypeahead. */
function importersOfTypeahead(files: readonly Source[]): string[] {
  return files
    .filter(
      ({ path, content }) =>
        !isTest(path) &&
        (IMPORT_OF_TYPEAHEAD.test(content) || EXPORT_STAR_OF_TYPEAHEAD.test(content) || GLOB_OF_TYPEAHEAD.test(content)),
    )
    .map(({ path }) => path)
}

const modules = import.meta.glob(['/src/**/*.ts', '/src/**/*.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

function namedBy(content: string, path = 'src/Some.tsx'): string[] {
  return importersOfTypeahead([{ path, content }])
}

test('the checker names a static import', () => {
  expect(namedBy("import CustomerTypeahead from './screens/ventas/CustomerTypeahead'")).toEqual(['src/Some.tsx'])
})

test('the checker names a static import with the extension', () => {
  expect(namedBy("import T from './CustomerTypeahead.tsx'")).toEqual(['src/Some.tsx'])
})

test('the checker names an export * barrel', () => {
  expect(namedBy("export * from './screens/ventas/CustomerTypeahead'", 'src/index.ts')).toEqual(['src/index.ts'])
})

test('the checker names a lazy import()', () => {
  expect(namedBy("const T = lazy(() => import('./screens/ventas/CustomerTypeahead'))")).toEqual(['src/Some.tsx'])
})

test('the checker names an import.meta.glob of the component', () => {
  expect(namedBy("const all = import.meta.glob('./screens/ventas/CustomerTypeahead*')")).toEqual(['src/Some.tsx'])
})

test('the checker does not name a css-only import', () => {
  expect(namedBy("import './screens/ventas/CustomerTypeahead.css'")).toEqual([])
})

test("the checker does not name the component's own test file", () => {
  expect(namedBy("import T from './CustomerTypeahead'", 'src/screens/ventas/CustomerTypeahead.test.tsx')).toEqual([])
})

test('the checker does not name an import of the pure module', () => {
  expect(namedBy("import { typeaheadOptions } from '../sales/customerTypeahead'")).toEqual([])
})

test('the checker does not name an import of the pure module with its extension', () => {
  expect(namedBy("import { typeaheadOptions } from '../sales/customerTypeahead.ts'")).toEqual([])
})

test('no non-test module under src imports CustomerTypeahead', () => {
  const files = Object.entries(modules).map(([path, content]) => ({ path: path.replace(/^\//, ''), content }))
  expect(files.some(({ path }) => path === 'src/screens/ventas/CustomerTypeahead.tsx')).toBe(true)
  expect(importersOfTypeahead(files)).toEqual([])
})
