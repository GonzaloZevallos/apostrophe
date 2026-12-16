/**
 * The guard for New sale's one price result (`newSalePricingGuard.ts`). The first block feeds it
 * sources it must refuse and sources it must let through; the last reads the real `src/`.
 */

import { describe, expect, test } from 'vitest'
import { newSalePricingOffenders } from './newSalePricingGuard'

/** The cast, spelled from parts so the only file that contains the text is the module that may. */
const CAST = ['as', 'CompleteSale'].join(' ')
const LINE_CAST = ['as', 'PricedLine'].join(' ')

describe('what the guard refuses', () => {
  test('a cast to CompleteSale outside newSalePricing.ts', () => {
    expect(newSalePricingOffenders({ 'src/screens/X.tsx': `const s = x ${CAST}\n` })).toEqual([
      'src/screens/X.tsx: cast to CompleteSale',
    ])
  })

  test('a cast to CompleteSale in a test file', () => {
    expect(newSalePricingOffenders({ 'src/sales/a.test.ts': `const s = x ${CAST}\n` })).toEqual([
      'src/sales/a.test.ts: cast to CompleteSale',
    ])
  })

  test('priceSale imported under another name by a screen', () => {
    const source = "import { priceSale as p } from '../sales/pricing'\n"
    expect(newSalePricingOffenders({ 'src/screens/X.tsx': source })).toEqual(['src/screens/X.tsx: priceSale'])
  })

  test('useNewSaleReads and pricedSaleOf called by a screen', () => {
    const source = 'const r = useNewSaleReads({ date, openedOn })\nconst p = pricedSaleOf(input)\n'
    expect(newSalePricingOffenders({ 'src/screens/X.tsx': source })).toEqual([
      'src/screens/X.tsx: useNewSaleReads call',
      'src/screens/X.tsx: pricedSaleOf call',
    ])
  })

  test('pricedSaleOf called in useNewSaleReads.ts, and useNewSaleReads called in newSalePricing.ts', () => {
    expect(newSalePricingOffenders({ 'src/sales/useNewSaleReads.ts': 'pricedSaleOf(x)\n' })).toEqual([
      'src/sales/useNewSaleReads.ts: pricedSaleOf call',
    ])
    expect(newSalePricingOffenders({ 'src/sales/newSalePricing.ts': 'useNewSaleReads(x)\n' })).toEqual([
      'src/sales/newSalePricing.ts: useNewSaleReads call',
    ])
  })

  test.each(['NuevaVentaSheet', 'NuevaVentaProductos'])('%s calling useNewSalePricing', (name) => {
    const path = `src/screens/ventas/${name}.tsx`
    expect(newSalePricingOffenders({ [path]: 'const p = useNewSalePricing({ state, customer })\n' })).toEqual([
      `${path}: useNewSalePricing call`,
    ])
  })

  test('a cast to PricedLine outside saleLines.ts, in a test file too', () => {
    expect(
      newSalePricingOffenders({
        'src/sales/x.ts': `const l = y ${LINE_CAST}\n`,
        'src/sales/x.test.ts': `const l = y ${LINE_CAST}\n`,
      }),
    ).toEqual(['src/sales/x.ts: cast to PricedLine', 'src/sales/x.test.ts: cast to PricedLine'])
  })

  test('readLinesOf called by a screen, and by newSalePricing.ts', () => {
    expect(
      newSalePricingOffenders({
        'src/screens/X.tsx': 'const r = readLinesOf(lines, unitOf)\n',
        'src/sales/newSalePricing.ts': 'readLinesOf(lines, unitOf)\n',
      }),
    ).toEqual(['src/screens/X.tsx: readLinesOf call', 'src/sales/newSalePricing.ts: readLinesOf call'])
  })

  test('pricedLinesOf called in a non-test file other than the test helper, a src/test file included', () => {
    expect(
      newSalePricingOffenders({
        'src/sales/x.ts': 'pricedLinesOf(lines, unit)\n',
        'src/test/other.ts': 'pricedLinesOf(lines, unit)\n',
      }),
    ).toEqual(['src/sales/x.ts: pricedLinesOf call', 'src/test/other.ts: pricedLinesOf call'])
  })
})

describe('formatQuantityFigure', () => {
  test('the hook of sales naming it', () => {
    expect(newSalePricingOffenders({ 'src/sales/useNewSalePricing.ts': 'productUnitOf(p)\nconst f = formatQuantityFigure(h)\n' })).toEqual([
      'src/sales/useNewSalePricing.ts: formatQuantityFigure',
    ])
  })

  test('in a sales or ventas non-test file other than saleLines.ts', () => {
    expect(
      newSalePricingOffenders({
        'src/sales/saleDraft.ts': 'formatQuantityFigure(h)\n',
        'src/sales/useNewSalePricing.ts': 'productUnitOf(p)\nformatQuantityFigure(h)\n',
        'src/screens/ventas/X.tsx': "import { formatQuantityFigure } from '../../format/quantity'\n",
      }),
    ).toEqual([
      'src/sales/saleDraft.ts: formatQuantityFigure',
      'src/sales/useNewSalePricing.ts: formatQuantityFigure',
      'src/screens/ventas/X.tsx: formatQuantityFigure',
    ])
  })

  test('in saleLines.ts, in test files, outside sales and ventas, and in a comment', () => {
    expect(
      newSalePricingOffenders({
        'src/sales/saleLines.ts': 'formatQuantityFigure(h)\n',
        'src/sales/a.test.ts': 'formatQuantityFigure(h)\n',
        'src/format/quantity.ts': 'export function formatQuantityFigure() {}\n',
        'src/sales/b.ts': '// formatQuantityFigure\nexport const B = 1\n',
      }),
    ).toEqual([])
  })
})

describe('saleDraft.ts and the quantity modules', () => {
  const DRAFT = 'src/sales/saleDraft.ts'
  const OFFENDER = `${DRAFT}: quantity module import in saleDraft`

  test.each([
    ['an import', "import { formatQuantityFigure } from '../format/quantity'\n"],
    ['an import type', "import type { Unit } from '../domain/units'\n"],
    ['an export from', "export { quantityRefusal } from '../copy/readers/quantityRefusal'\n"],
    ['a multi-line import', "import {\n  formatQuantityFigure,\n} from '../format/quantity'\n"],
    ['a dynamic import', "const u = await import('../domain/units')\n"],
    ['the readers folder itself', 'import { x } from "../copy/readers"\n'],
    ['a require', "const q = require('../format/quantity')\n"],
  ])('%s is refused', (_name, source) => {
    expect(newSalePricingOffenders({ [DRAFT]: source })).toContain(OFFENDER)
  })

  test('the real saleDraft source is clean', () => {
    const source = modules['/src/sales/saleDraft.ts']
    expect(source).toBeDefined()
    expect(newSalePricingOffenders({ [DRAFT]: source ?? '' })).toEqual([])
  })

  test('a comment, another module and another file are clean', () => {
    expect(
      newSalePricingOffenders({
        [DRAFT]: "// from '../domain/units'\nimport { x } from './saleLines'\n",
        'src/sales/other.ts': "import type { Unit } from '../domain/units'\n",
      }),
    ).toEqual([])
  })
})

describe('parseQuantityInput and stepQuantity', () => {
  test('a screen of ventas calling stepQuantity', () => {
    expect(
      newSalePricingOffenders({ 'src/screens/ventas/NuevaVentaProductos.tsx': 'const s = stepQuantity(p, floor)\n' }),
    ).toEqual(['src/screens/ventas/NuevaVentaProductos.tsx: parseQuantityInput or stepQuantity'])
  })

  test('the hook of sales naming parseQuantityInput', () => {
    expect(
      newSalePricingOffenders({ 'src/sales/useNewSalePricing.ts': "productUnitOf(p)\nimport { parseQuantityInput } from '../format/quantity'\n" }),
    ).toEqual(['src/sales/useNewSalePricing.ts: parseQuantityInput or stepQuantity'])
  })

  test('saleLines.ts, test files, src/test/, other folders and a comment are clean', () => {
    expect(
      newSalePricingOffenders({
        'src/sales/saleLines.ts': 'stepQuantity(p, floor)\nparseQuantityInput(t, u)\nformatQuantityFigure(h)\n',
        'src/sales/saleLines.test.ts': 'stepQuantity(p, floor)\nparseQuantityInput(t, u)\n',
        'src/test/x.ts': 'stepQuantity(p, floor)\nparseQuantityInput(t, u)\n',
        'src/stock/StockForm.tsx': 'stepQuantity(p, floor)\n',
        'src/sales/c.ts': '// stepQuantity parseQuantityInput\nexport const C = 1\n',
      }),
    ).toEqual([])
  })
})

describe('the Unit of a Product in useNewSalePricing.ts', () => {
  const HOOK = 'src/sales/useNewSalePricing.ts'

  test('reading .unit off a Product is refused', () => {
    expect(newSalePricingOffenders({ [HOOK]: 'productUnitOf(p)\nconst u = byId.get(id)?.unit ?? null\n' })).toEqual([
      `${HOOK}: reads .unit`,
    ])
  })

  test('a hook with no productUnitOf call is refused', () => {
    expect(newSalePricingOffenders({ [HOOK]: 'readLinesOf(lines, unitOf)\n' })).toEqual([
      `${HOOK}: no productUnitOf call`,
    ])
  })

  test('productUnitOf with no .unit, and .unit in a comment or another file, are clean', () => {
    expect(
      newSalePricingOffenders({
        [HOOK]: '// the .unit field\nproductUnitOf(byId.get(id))\n',
        'src/sales/other.ts': 'const u = p.unit\n',
      }),
    ).toEqual([])
  })
})

describe('what the guard lets through', () => {
  test('the PricedLine cast and the readLinesOf definition in saleLines.ts, the call in the hook', () => {
    expect(
      newSalePricingOffenders({
        'src/sales/saleLines.ts': `export function readLinesOf() { return x ${LINE_CAST} }\n`,
        'src/sales/useNewSalePricing.ts': 'readLinesOf(lines, (id) => productUnitOf(byId.get(id)))\n',
      }),
    ).toEqual([])
  })

  test('readLinesOf and pricedLinesOf in test files and src/test/, the helper itself, and a comment', () => {
    expect(
      newSalePricingOffenders({
        'src/sales/a.test.ts': 'readLinesOf(l, u)\npricedLinesOf(l, u)\n',
        'src/test/pricedLines.ts': 'readLinesOf(l, u)\nexport function pricedLinesOf() {}\n',
        'src/screens/Y.tsx': `// readLinesOf(x) pricedLinesOf(x) ${LINE_CAST}\nexport const A = 1\n`,
      }),
    ).toEqual([])
  })

  test('the calls in useNewSalePricing.ts, and each one in its own definition file', () => {
    expect(
      newSalePricingOffenders({
        'src/sales/useNewSalePricing.ts': 'useNewSaleReads(x)\npricedSaleOf(y)\nproductUnitOf(p)\n',
        'src/sales/useNewSaleReads.ts': 'export function useNewSaleReads(x) {}\n',
        'src/sales/newSalePricing.ts': 'export function pricedSaleOf(x) {}\n',
      }),
    ).toEqual([])
  })

  test('the hook called by a host, and the calls in a test file or an import', () => {
    expect(
      newSalePricingOffenders({
        'src/screens/ventas/NewSaleSheetHost.tsx': 'useNewSalePricing({ state, customer })\n',
        'src/screens/X.test.tsx': 'useNewSaleReads(x)\npricedSaleOf(y)\n',
        'src/screens/Y.tsx': "import { pricedSaleOf, useNewSaleReads } from '../sales'\n",
      }),
    ).toEqual([])
  })

  test('the names in a comment', () => {
    const source = `// ${CAST}\n/** priceSale */\nexport const A = 1\n`
    expect(newSalePricingOffenders({ 'src/screens/X.tsx': source })).toEqual([])
  })

  test('the cast and the call in newSalePricing.ts, and the definition in pricing.ts', () => {
    expect(
      newSalePricingOffenders({
        'src/sales/newSalePricing.ts': `const c = sale ${CAST}\nconst s = priceSale(x)\n`,
        'src/sales/pricing.ts': 'export function priceSale() {}\n',
      }),
    ).toEqual([])
  })

  test('a test file that names priceSale', () => {
    expect(newSalePricingOffenders({ 'src/sales/pricing.test.ts': 'priceSale(x)\n' })).toEqual([])
  })

  test('a file of src/architecture', () => {
    expect(newSalePricingOffenders({ 'src/architecture/g.ts': `x ${CAST}; priceSale\n` })).toEqual([])
  })
})

const modules = import.meta.glob(['/src/**/*.{ts,tsx}'], { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>

describe('the tree', () => {
  test('reads the pricing modules', () => {
    expect(Object.keys(modules)).toContain('/src/sales/newSalePricing.ts')
  })

  test('only newSalePricing.ts casts, only pricing.ts and newSalePricing.ts name priceSale, only the hook calls the reads', () => {
    expect(newSalePricingOffenders(modules)).toEqual([])
  })
})
