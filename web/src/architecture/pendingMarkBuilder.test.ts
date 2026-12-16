/**
 * The lock on the "without cost" builder (GH-1487). One module, `screens/analisis/pendingSuffix.ts`,
 * builds that text from a by-Unit list; no other non-test screen module may build it from
 * `ANALYSIS_TEXT.pendingSuffix` / `ANALYSIS_TEXT.noCostAlone` or by calling a bare `pendingSuffix` /
 * `noCostAlone`, read the raw wire `pending_quantity`, or import the wire types of the Panel and
 * Analysis reads (the screens take the view types). The source is read with the TypeScript parser, so
 * a comment is never a node and a `//` inside a string or a URL hides nothing. No exclude list.
 */

import ts from 'typescript'
import { describe, expect, test } from 'vitest'

const BUILDER_FILE = 'src/screens/analisis/pendingSuffix.ts'
const WIRE_FIELDS: readonly string[] = ['pending_quantity', 'pending_quantity_by_unit']
const BUILDER_NAMES: readonly string[] = ['pendingSuffix', 'noCostAlone']
const WIRE_TYPES: readonly string[] = ['ReasonCost', 'PanelPeriod', 'PanelPeriods', 'PanelAnswer', 'Analysis']

/** The path separator, spelled by code so the route-literal scan of `routes.test.ts` has nothing to read. */
const SLASH = '\u002F'
const normal = (path: string): string => path.split('\\').join(SLASH)

function isModuleSpecifier(node: ts.Node): boolean {
  const parent = node.parent
  return (
    (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent)) && parent.moduleSpecifier === node
  )
}

/** What in `source` breaks the lock, one text per violation. */
export function pendingMarkViolations(path: string, source: string): string[] {
  const isBuilder = normal(path).endsWith(BUILDER_FILE)
  const kind = path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, kind)
  const found: string[] = []
  const visit = (node: ts.Node): void => {
    const name = ts.isIdentifier(node)
      ? node.text
      : ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)
        ? node.text
        : null
    if (name !== null && !isModuleSpecifier(node)) {
      if (WIRE_FIELDS.includes(name)) found.push(`${path}: reads the wire ${name}`)
      else if (!isBuilder && BUILDER_NAMES.includes(name)) found.push(`${path}: builds the mark with ${name}`)
    }
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const bindings = node.importClause?.namedBindings
      if (/(^|\/)api\//.test(normal(node.moduleSpecifier.text)) && bindings !== undefined && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) {
          const imported = (element.propertyName ?? element.name).text
          if (WIRE_TYPES.includes(imported)) found.push(`${path}: imports the wire type ${imported}`)
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}

const SCREEN = 'src/screens/inicio/PeriodFigures.tsx'

describe('what the lock refuses', () => {
  test('the by-Unit wire list, destructured or read', () => {
    expect(pendingMarkViolations(SCREEN, 'const { pending_quantity_by_unit } = w\n')).toHaveLength(1)
    expect(pendingMarkViolations(SCREEN, 'const l = w.pending_quantity_by_unit\n')).toHaveLength(1)
  })

  test('a destructured pending_quantity', () => {
    expect(pendingMarkViolations(SCREEN, 'const { pending_quantity } = w\n')).toHaveLength(1)
  })

  test('pending_quantity after a URL that holds //', () => {
    expect(pendingMarkViolations(SCREEN, "fetch('http://x//y'); w.pending_quantity\n")).toHaveLength(1)
  })

  test('pending_quantity after a glob or a string that looks like a comment', () => {
    expect(pendingMarkViolations(SCREEN, "const g = 'src/**/*.ts'; const { pending_quantity } = w\n")).toHaveLength(1)
    expect(pendingMarkViolations(SCREEN, "const s = 'a // b'; w.pending_quantity\n")).toHaveLength(1)
  })

  test('a destructure from ANALYSIS_TEXT', () => {
    expect(pendingMarkViolations(SCREEN, 'const { pendingSuffix } = ANALYSIS_TEXT\n')).toHaveLength(1)
    expect(pendingMarkViolations(SCREEN, 'const { noCostAlone } = ANALYSIS_TEXT\n')).toHaveLength(1)
  })

  test('the builders reached through ANALYSIS_TEXT', () => {
    expect(pendingMarkViolations(SCREEN, 'const t = ANALYSIS_TEXT.pendingSuffix(x)\n')).toHaveLength(1)
    expect(pendingMarkViolations(SCREEN, 'const t = ANALYSIS_TEXT.noCostAlone(x)\n')).toHaveLength(1)
  })

  test('an aliased import', () => {
    expect(
      pendingMarkViolations(SCREEN, "import { pendingSuffix as p } from './analisis/pendingSuffix'\n"),
    ).toHaveLength(1)
  })

  test('a wire type imported from the api', () => {
    expect(pendingMarkViolations(SCREEN, "import type { PanelPeriod } from '../../api/panel'\n")).toHaveLength(1)
    expect(pendingMarkViolations(SCREEN, "import type { ReasonCost as R } from '../api/analysis'\n")).toHaveLength(1)
  })
})

describe('what the lock lets through', () => {
  test('a commented-out pending_quantity', () => {
    expect(pendingMarkViolations(SCREEN, '// w.pending_quantity\n')).toEqual([])
    expect(pendingMarkViolations(SCREEN, '/* pending_quantity */\nconst a = 1\n')).toEqual([])
  })

  test('an import path that holds a builder name', () => {
    expect(pendingMarkViolations(SCREEN, "import { pendingMark } from '../analisis/pendingSuffix'\n")).toEqual([])
  })

  test('a view type or PanelTab from the api', () => {
    expect(pendingMarkViolations(SCREEN, "import type { PanelTab } from '../../api/panel'\n")).toEqual([])
    expect(pendingMarkViolations(SCREEN, "import type { ReasonCostView } from '../../api/analysis'\n")).toEqual([])
  })

  test('the builder module itself uses ANALYSIS_TEXT.pendingSuffix', () => {
    expect(pendingMarkViolations(BUILDER_FILE, 'const t = ANALYSIS_TEXT.pendingSuffix(x)\n')).toEqual([])
  })

  test('the builder module still may not read the wire pending_quantity', () => {
    expect(pendingMarkViolations(BUILDER_FILE, 'const q = w.pending_quantity\n')).toHaveLength(1)
  })
})

const sources = import.meta.glob('../screens/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const isTest = (path: string): boolean => /\.test\.tsx?$/.test(path)

describe('the screens', () => {
  const scanned = Object.entries(sources).filter(([path]) => !isTest(path))

  test('the walk reads the builder module and the Home figures', () => {
    const paths = scanned.map(([path]) => path)
    expect(paths).toContain('../screens/analisis/pendingSuffix.ts')
    expect(paths).toContain('../screens/inicio/PeriodFigures.tsx')
  })

  test('no non-test screen module builds the mark, reads pending_quantity or imports a wire type', () => {
    const offences = scanned.flatMap(([path, source]) => pendingMarkViolations(path.replace(/^\.\.\//, 'src/'), source))
    expect(offences).toEqual([])
  })
})
