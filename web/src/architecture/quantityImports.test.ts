/**
 * The Products screens write a stock figure only through `format/quantity.ts`: no file under
 * `screens/varieties/` imports `formatGrams` or `formatQuantity` from `format/money` (the gram-only
 * writers), except the files in `ALLOWED_UNTIL`, which keep it until the part that moves them ships.
 * The files in `QUANTITY_FILES` also hold no literal that is a unit abbreviation, so none writes a unit
 * of its own. Each checker is tried on input it must reject and input it must accept, then over the real files.
 */

import { describe, expect, test } from 'vitest'

/** The names `format/money` writes a quantity with, and the only ones this rule is about. */
const MONEY_QUANTITY_NAMES = ['formatGrams', 'formatQuantity']

/** Files that write a quantity only through the Product's Unit (`checkedQuantityText`, `quantityText`); the list can only grow. */
const QUANTITY_FILES = ['VarietyRows', 'VarietyStockSection', 'ProductStateBlock', 'productQuantityLines', 'VarietyRemoval', 'PriceRows']

/** Files still on the gram-only writers, each with what releases it; the list can only shrink. */
const ALLOWED_UNTIL: Record<string, string> = {}
const STARTED_WITH = new Set(['VarietyThresholdSection', 'VarietyRemoval', 'PriceRows'])

const IMPORT_RE = /import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g

/** The money quantity writers a source imports from a module ending in `format/money`, aliases included. */
function moneyQuantityImports(source: string): string[] {
  const found: string[] = []
  for (const match of source.matchAll(IMPORT_RE)) {
    const [, names = '', specifier = ''] = match
    if (!/(^|\/)format\/money$/.test(specifier)) continue
    for (const part of names.split(',')) {
      const imported = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]?.trim() ?? ''
      if (MONEY_QUANTITY_NAMES.includes(imported)) found.push(imported)
    }
  }
  return found
}

/** A unit abbreviation, alone or after a space or U+00A0, at the end of a literal. */
const UNIT_LITERAL_RE = /^(?:.*[\s\u00a0])?(?:u|g|kg|l|ml|m|cm)$/
const COMMENT_RE = /\/\*[\s\S]*?\*\/|(?<![:'"`])\/\/[^\n]*/g
const LITERAL_RE = /'([^'\\\n]*)'|"([^"\\\n]*)"|`([^`\\]*)`/g

/** The string and template literals of a source that are, or end in, a unit abbreviation. */
function unitLiterals(source: string): string[] {
  const found: string[] = []
  for (const match of source.replace(COMMENT_RE, '').matchAll(LITERAL_RE)) {
    const text = match[1] ?? match[2] ?? match[3] ?? ''
    if (UNIT_LITERAL_RE.test(text)) found.push(text)
  }
  return found
}

describe('the literal checker', () => {
  test('refuses a literal that is an abbreviation alone or after a space or U+00A0', () => {
    expect(unitLiterals("const a = 'g'")).toEqual(['g'])
    expect(unitLiterals('const a = "kg"')).toEqual(['kg'])
    expect(unitLiterals("const a = ' g'")).toEqual([' g'])
    expect(unitLiterals('const a = `${n}\u00a0ml`')).toEqual(['${n}\u00a0ml'])
    expect(unitLiterals('const a = `${n} cm`')).toEqual(['${n} cm'])
    expect(unitLiterals("const a = '1.250 u'")).toEqual(['1.250 u'])
  })

  test('accepts words and comments that merely contain or end in those letters', () => {
    expect(unitLiterals("const a = 'From '")).toEqual([])
    expect(unitLiterals("const a = 'Bulk price: '")).toEqual([])
    expect(unitLiterals("const a = 'gram'")).toEqual([])
    expect(unitLiterals("const a = 'volume'")).toEqual([])
    expect(unitLiterals("const a = 'item'")).toEqual([])
    expect(unitLiterals("// the Product's g and 'kg' stay in a comment\nconst a = 1")).toEqual([])
    expect(unitLiterals("/** 'm' in a doc comment */ const a = 1")).toEqual([])
  })
})

describe('the checker', () => {
  test('refuses formatQuantity from format/money, aliased or not, and formatGrams too', () => {
    expect(moneyQuantityImports("import { formatQuantity } from '../../format/money'")).toEqual(['formatQuantity'])
    expect(moneyQuantityImports("import { formatGrams as g } from '../../format/money'")).toEqual(['formatGrams'])
    expect(moneyQuantityImports("import {\n  type MoneyFormatter,\n  formatGrams,\n} from '../../format/money'")).toEqual(['formatGrams'])
  })

  test('accepts formatQuantity from format/quantity and the other names of format/money', () => {
    expect(moneyQuantityImports("import { formatQuantity } from '../../format/quantity'")).toEqual([])
    expect(moneyQuantityImports("import { checkedQuantityText } from '../../format/quantity'")).toEqual([])
    expect(moneyQuantityImports("import { moneyFormatter, type MoneyFormat } from '../../format/money'")).toEqual([])
  })
})

const sources = import.meta.glob('../screens/varieties/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>

function baseName(path: string): string {
  return (path.split(String.fromCharCode(47)).pop() ?? path).replace(/\.tsx?$/, '')
}

const files = Object.entries(sources)
  .filter(([path]) => !/\.test\.tsx?$/.test(path))
  .map(([path, source]) => ({ name: baseName(path), imports: moneyQuantityImports(source), literals: unitLiterals(source) }))

describe('screens/varieties', () => {
  test('QUANTITY_FILES names at least the Unit-aware files, each present and importing no money writer', () => {
    expect(QUANTITY_FILES).toEqual(expect.arrayContaining(['VarietyRows', 'VarietyStockSection', 'ProductStateBlock', 'productQuantityLines', 'VarietyRemoval', 'PriceRows']))
    for (const name of QUANTITY_FILES) {
      const file = files.find((candidate) => candidate.name === name)
      expect(file, `${name} is under screens/varieties`).toBeDefined()
      expect(file?.imports, `${name} imports a gram-only writer from format/money`).toEqual([])
    }
  })

  test('QUANTITY_FILES hold no literal that is a unit abbreviation', () => {
    for (const name of QUANTITY_FILES) {
      expect(files.find((candidate) => candidate.name === name)?.literals, `${name} writes a unit literal`).toEqual([])
    }
  })

  test('no file outside ALLOWED_UNTIL imports formatGrams or formatQuantity from format/money', () => {
    const offenders = files.filter((file) => file.imports.length > 0 && !(file.name in ALLOWED_UNTIL)).map((file) => file.name)
    expect(offenders).toEqual([])
  })

  test('ALLOWED_UNTIL only shrinks, and each entry still imports a writer (else remove it)', () => {
    for (const name of Object.keys(ALLOWED_UNTIL)) {
      expect(STARTED_WITH.has(name), `${name} is not an entry the list started with`).toBe(true)
      const file = files.find((candidate) => candidate.name === name)
      expect(file?.imports.length ?? 0, `${name} no longer imports one: remove it from ALLOWED_UNTIL`).toBeGreaterThan(0)
    }
  })
})

describe('the withdrawal screens', () => {
  const withdrawalSources = import.meta.glob(
    '../screens/withdrawals/{WithdrawalDetail,WithdrawalFacts,WithdrawalDetailBehind}.tsx',
    { query: '?raw', import: 'default', eager: true },
  ) as Record<string, string>

  test('WithdrawalDetail, WithdrawalFacts and WithdrawalDetailBehind import no money quantity writer', () => {
    expect(Object.keys(withdrawalSources).map(baseName).sort()).toEqual([
      'WithdrawalDetail',
      'WithdrawalDetailBehind',
      'WithdrawalFacts',
    ])
    for (const [path, source] of Object.entries(withdrawalSources)) {
      expect(moneyQuantityImports(source), `${baseName(path)} imports a gram-only writer from format/money`).toEqual([])
      expect(source, `${baseName(path)} names formatGrams`).not.toContain('formatGrams')
    }
  })
})

describe('EntriesList', () => {
  const source = (import.meta.glob('../screens/EntriesList.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)[
    '../screens/EntriesList.tsx'
  ]

  test('imports no money quantity writer, formatGrams or perGram (GH-1466)', () => {
    expect(source).toBeDefined()
    expect(moneyQuantityImports(source ?? '')).toEqual([])
    expect(source).not.toContain('formatGrams')
    expect(source).not.toMatch(/\bperGram\b/)
  })
})

describe('VentaDetalle', () => {
  const sources = import.meta.glob(['../screens/ventas/VentaDetalle.tsx', '../sales/VoidSaleConfirm.tsx'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>

  test('the delete confirmation reads no money quantity writer and never total_quantity', () => {
    expect(Object.keys(sources).map(baseName).sort()).toEqual(['VentaDetalle', 'VoidSaleConfirm'])
    for (const [path, source] of Object.entries(sources)) {
      expect(moneyQuantityImports(source), `${baseName(path)} imports a gram-only writer from format/money`).toEqual([])
      expect(source, `${baseName(path)} names formatGrams`).not.toContain('formatGrams')
      expect(source, `${baseName(path)} reads total_quantity`).not.toMatch(/total_quantity\b/)
    }
  })

  test('the guard refuses a source that reads total_quantity', () => {
    expect('sale.total_quantity').toMatch(/total_quantity\b/)
    expect('sale.total_quantity_by_unit').not.toMatch(/total_quantity\b/)
  })
})

describe('the e2e NBSP', () => {
  const NO_BREAK_SPACE = new RegExp(String.fromCharCode(0xa0))
  const sources = import.meta.glob(['../../e2e/helpers/text.ts', '../../e2e/sales.spec.ts', '../../e2e/payments.spec.ts'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>

  test('the checker refuses the character itself and accepts the escape', () => {
    expect(`export const NBSP = '${String.fromCharCode(0xa0)}'`).toMatch(NO_BREAK_SPACE)
    expect("export const NBSP = '\\u00A0'").not.toMatch(NO_BREAK_SPACE)
  })

  test('the helper and the specs that use it write the no-break space as an escape, never as the character', () => {
    expect(Object.entries(sources)).toHaveLength(3)
    for (const [path, source] of Object.entries(sources)) {
      expect(source, `${path} holds a literal no-break space`).not.toMatch(NO_BREAK_SPACE)
    }
    expect(sources['../../e2e/helpers/text.ts']).toContain("NBSP = '\\u00A0'")
  })
})
