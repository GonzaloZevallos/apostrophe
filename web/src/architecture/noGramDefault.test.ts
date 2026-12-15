/**
 * No non-test module under src/ reads a missing or unknown Unit as `gram`: a reader of `Variety.unit`
 * checks it with `isUnit` and treats a failure as no Unit (glossary: Unit). The guard looks for the
 * two defaulting forms, `?? 'gram'` and `|| 'gram'`, with either kind of quote.
 *
 * `gramDefaults` is the check; the second test feeds it input it must reject. The first runs it over
 * the real tree. The patterns are built from parts so this file does not spell what it forbids.
 */

import { expect, test } from 'vitest'

interface Source {
  path: string
  content: string
}

const OPERATOR = String.raw`(?:\?\?|\|\|)`
const GRAM_LITERAL = String.raw`(?:'gram'|"gram")`
const GRAM_DEFAULT = new RegExp(`${OPERATOR}\\s*${GRAM_LITERAL}`)

function isTestFile(path: string): boolean {
  return /\.test\.tsx?$/.test(path)
}

function gramDefaults(files: Source[]): string[] {
  return files.filter(({ path, content }) => !isTestFile(path) && GRAM_DEFAULT.test(content)).map(({ path }) => path)
}

const modules = import.meta.glob(['/src/**/*.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

test('no non-test module under src/ defaults a Unit to gram', () => {
  const files = Object.entries(modules).map(([path, content]) => ({ path, content }))
  expect(files.some(({ path }) => path === '/src/domain/units.ts')).toBe(true)
  expect(files.length).toBeGreaterThan(10)
  expect(gramDefaults(files)).toEqual([])
})

test('a default to gram with either operator and either quote is found, a test file and a check are not', () => {
  const nullish = "const unit = variety.unit ?? 'gram'"
  const files = [
    { path: '/src/screens/A.tsx', content: nullish },
    { path: '/src/screens/B.ts', content: 'const unit = variety.unit || "gram"' },
    { path: '/src/screens/C.ts', content: "const unit = variety.unit  ??  'gram'" },
    { path: '/src/screens/A.test.tsx', content: nullish },
    { path: '/src/screens/D.ts', content: "const unit = isUnit(raw) ? raw : null" },
    { path: '/src/screens/E.ts', content: "const unit: Unit = 'gram'" },
  ]
  expect(gramDefaults(files)).toEqual(['/src/screens/A.tsx', '/src/screens/B.ts', '/src/screens/C.ts'])
})
