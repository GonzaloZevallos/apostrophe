/**
 * The New sale register, its Products table and its Customer typeahead are not routed (GH-1630): the
 * table and the typeahead are imported only by NewSaleRegister, NewSaleRegister only by NewSaleSheetHost,
 * and NewSaleSheetHost by no non-test module. `importersOf` counts a static import, an `export * from`
 * barrel, a lazy `import()` and an `import.meta.glob` that names the module; a glob that reaches it only
 * through a wildcard does not count. A CSS import never counts.
 *
 * The `front-exclude.json` entries of CustomerTypeahead and NewSaleRegister, and this test, stay until the
 * part that mounts the register removes them. The `src/test/` harnesses are exempt on purpose.
 */

import { expect, test } from 'vitest'

import { withoutComments } from './closingGuards'

interface Source {
  path: string
  content: string
}

const REGISTER = 'src/screens/ventas/NewSaleRegister.tsx'
const HOST = 'src/screens/ventas/NewSaleSheetHost.tsx'

function isTestOnly(path: string): boolean {
  return /\.test\.tsx?$/.test(path) || path.startsWith('src/test/')
}

/** A path separator must come right before the name: `../sales/customerTypeahead` is not CustomerTypeahead. */
function reaches(moduleName: string): RegExp[] {
  const name = `\\/${moduleName}(?:\\.tsx?)?`
  return [
    new RegExp(`(?:from|import)\\s*\\(?\\s*['"][^'"]*${name}['"]`),
    new RegExp(`import\\.meta\\.glob\\s*\\([^)]*${name}(?=['"*{])[^)]*\\)`),
  ]
}

/** The non-test modules whose source (comments removed) reaches `moduleName`. */
function importersOf(moduleName: string, files: readonly Source[]): string[] {
  const patterns = reaches(moduleName)
  return files
    .filter(
      ({ path, content }) =>
        !isTestOnly(path) && patterns.some((pattern) => pattern.test(withoutComments(content))),
    )
    .map(({ path }) => path)
}

const modules = import.meta.glob(['/src/**/*.ts', '/src/**/*.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const realFiles: Source[] = Object.entries(modules).map(([path, content]) => ({
  path: path.replace(/^\//, ''),
  content,
}))

function namedBy(content: string, path = 'src/Some.tsx'): string[] {
  return importersOf('CustomerTypeahead', [{ path, content }])
}

test('the checker names a static import', () => {
  expect(namedBy("import CustomerTypeahead from './screens/ventas/CustomerTypeahead'")).toEqual(['src/Some.tsx'])
})

test('the checker names a static import with the extension', () => {
  expect(namedBy("import T from './CustomerTypeahead.tsx'")).toEqual(['src/Some.tsx'])
})

test('the checker names an export * barrel', () => {
  expect(namedBy("export * from './screens/ventas/CustomerTypeahead'", 'src/index.ts')).toEqual(['src/index.ts'])
  expect(namedBy("export * as all from './screens/ventas/CustomerTypeahead'", 'src/index.ts')).toEqual(['src/index.ts'])
})

test('the checker names a lazy import()', () => {
  expect(namedBy("const T = lazy(() => import('./screens/ventas/CustomerTypeahead'))")).toEqual(['src/Some.tsx'])
})

test('the checker names an import.meta.glob naming the module', () => {
  expect(namedBy("const all = import.meta.glob('./screens/ventas/CustomerTypeahead.tsx')")).toEqual(['src/Some.tsx'])
})

test('the checker does not name a css-only import', () => {
  expect(namedBy("import './screens/ventas/CustomerTypeahead.css'")).toEqual([])
})

test("the checker does not name the module's own test file", () => {
  expect(namedBy("import T from './CustomerTypeahead'", 'src/screens/ventas/CustomerTypeahead.test.tsx')).toEqual([])
})

test('the checker does not name a src/test harness', () => {
  expect(namedBy("import T from '../screens/ventas/CustomerTypeahead'", 'src/test/newSaleHost.tsx')).toEqual([])
})

test('the checker does not name the pure sales/customerTypeahead module', () => {
  expect(namedBy("import { typeaheadOptions } from '../sales/customerTypeahead'")).toEqual([])
  expect(namedBy("import { typeaheadOptions } from '../sales/customerTypeahead.ts'")).toEqual([])
})

test('the checker does not name the module in a comment', () => {
  expect(namedBy("// import T from './CustomerTypeahead'\nconst a = 1")).toEqual([])
  expect(namedBy("/* import T from './CustomerTypeahead' */\nconst a = 1")).toEqual([])
})

test('the checker does not name a glob that reaches the module only through a wildcard', () => {
  expect(namedBy("const all = import.meta.glob('./screens/ventas/*.tsx')")).toEqual([])
})

test('only NewSaleRegister imports ProductResultsTable', () => {
  expect(realFiles.some(({ path }) => path === 'src/screens/ventas/ProductResultsTable.tsx')).toBe(true)
  expect(importersOf('ProductResultsTable', realFiles)).toEqual([REGISTER])
})

test('only NewSaleRegister imports CustomerTypeahead', () => {
  expect(realFiles.some(({ path }) => path === 'src/screens/ventas/CustomerTypeahead.tsx')).toBe(true)
  expect(importersOf('CustomerTypeahead', realFiles)).toEqual([REGISTER])
})

test('no non-test module other than NewSaleSheetHost imports NewSaleRegister', () => {
  expect(realFiles.some(({ path }) => path === REGISTER)).toBe(true)
  expect(importersOf('NewSaleRegister', realFiles).filter((path) => path !== HOST)).toEqual([])
})

test('NewSaleSheetHost has no non-test importer', () => {
  expect(realFiles.some(({ path }) => path === HOST)).toBe(true)
  expect(importersOf('NewSaleSheetHost', realFiles)).toEqual([])
})
