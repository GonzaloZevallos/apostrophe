/**
 * `--paid` and `--total` are the payment bar's two custom properties: `paymentBarStyle` in
 * `screens/ventas/salePayment.ts` is the only code that names them, so no screen computes a ratio
 * or sets them by hand.
 */

import { expect, test } from 'vitest'

const OWNER = 'src/screens/ventas/salePayment.ts'
const PROPERTY = /['"`]--(?:paid|total)['"`]/

interface Source {
  path: string
  content: string
}

/** The files, other than the owner, that write one of the two property names as a string. */
export function findBarPropertyWriters(files: readonly Source[]): string[] {
  return files.filter((file) => file.path !== OWNER && PROPERTY.test(file.content)).map((file) => file.path)
}

test('a file other than the owner that writes the property is found', () => {
  const files = [
    { path: OWNER, content: "return { '--paid': 1, '--total': 2 }" },
    { path: 'src/screens/ventas/Other.tsx', content: "const style = { '--paid': 3 }" },
    { path: 'src/screens/ventas/Third.tsx', content: 'const total = "--total"' },
    { path: 'src/screens/ventas/Fine.tsx', content: 'const paid = 1' },
  ]
  expect(findBarPropertyWriters(files)).toEqual(['src/screens/ventas/Other.tsx', 'src/screens/ventas/Third.tsx'])
})

test('only salePayment.ts names --paid and --total in web/src', () => {
  const modules = import.meta.glob<string>(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'], {
    query: '?raw',
    import: 'default',
    eager: true,
  })
  const files = Object.entries(modules).map(([path, content]) => ({ path: path.replace(/^\//, ''), content }))
  expect(files.map((file) => file.path)).toContain(OWNER)
  expect(findBarPropertyWriters(files)).toEqual([])
})
