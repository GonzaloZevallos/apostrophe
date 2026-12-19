// @vitest-environment node
/**
 * The Stock entry's quantity rule (GH-1647, GH-1664): the stock form's quantity never goes through a gram-only
 * parser, label, cost wording, or the Product reads that only `stockEntryChoice` owns. This guard reads
 * `StockEntryForm.tsx` and `onboarding/StockStep.tsx` as raw text, parses them with the TypeScript compiler and
 * refuses the names in `GRAM_PATHS` in both (and `STEP_ONLY` in the step alone) wherever they appear (property
 * names included), the common-copy `grams` entry in any of its three spellings, and, in the step alone, any
 * import of `stockEntryChoice`. `ALLOWED_UNTIL` is the only way out and can only shrink.
 *
 * Three more rules keep the quantity field's accessible name whole (D-69509906): no `<label>` wraps the
 * quantity row in `StockEntryForm.tsx` (`findLabelWrappingQuantity`), no e2e locator reads the Stock entry's
 * quantity by the old `Grams` label (`findGramsLabelLocators`; the withdrawal's `Grams 1` is another label),
 * and the `Quantity of` name is written only by the e2e helper (`findQuantityNameOutsideHelpers`).
 *
 * Known limit: there is no data-flow analysis, so an alias such as aliasing the common-copy object into another name and reading `grams` from it
 * gets through; review catches that.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import * as path from 'node:path'
import ts from 'typescript'
import { describe, expect, test } from 'vitest'

/** The gram-only paths neither the form nor the Onboarding step may use. */
const GRAM_PATHS = new Set(['gramsToHundredths', 'parseGrams', 'parseSignedGrams', 'costPerGram', 'perGramPreview', 'formatGrams'])

/** What only the form owns: the step never decides the Unit nor reads Products. */
const STEP_ONLY = new Set(['quantityUnitOf', 'useQuery'])

/** The two screens the guard reads: the step is the one that also refuses `STEP_ONLY` and `stockEntryChoice`. */
export type Scope = 'form' | 'step'

/** What is still allowed, each with what releases it; the keys can only shrink. */
const ALLOWED_UNTIL: Record<string, string> = { formatGrams: '#1376, delete confirmation' }

/** The name of the common-copy object, spelled in two parts so this guard is not itself a reader of it. */
const COMMON = ['COMMON', 'TEXT'].join('_')
const GRAMS_HIT = `${COMMON}.grams`

const FORBIDDEN_MODULE = 'stockEntryChoice'

function lastSegment(specifier: string): string {
  return /[^/]*$/.exec(specifier)?.[0] ?? ''
}

function isCommonText(node: ts.Node): boolean {
  return ts.isIdentifier(node) && node.text === COMMON
}

/** The refused names `source` uses, in order of appearance (an allowed name is left out). */
export function findRefusedNames(source: string, scope: Scope): string[] {
  const file = ts.createSourceFile('input.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const found: string[] = []

  function visit(node: ts.Node): void {
    if (ts.isIdentifier(node) && (GRAM_PATHS.has(node.text) || (scope === 'step' && STEP_ONLY.has(node.text)))) {
      found.push(node.text)
    }
    if (ts.isPropertyAccessExpression(node) && isCommonText(node.expression) && node.name.text === 'grams') {
      found.push(GRAMS_HIT)
    }
    if (
      ts.isElementAccessExpression(node) &&
      isCommonText(node.expression) &&
      ts.isStringLiteralLike(node.argumentExpression) &&
      node.argumentExpression.text === 'grams'
    ) {
      found.push(GRAMS_HIT)
    }
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer !== undefined &&
      isCommonText(node.initializer) &&
      ts.isObjectBindingPattern(node.name)
    ) {
      for (const element of node.name.elements) {
        const read = element.propertyName ?? element.name
        if ((ts.isIdentifier(read) || ts.isStringLiteralLike(read)) && read.text === 'grams') {
          found.push(GRAMS_HIT)
        }
      }
    }
    if (
      scope === 'step' &&
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier !== undefined &&
      ts.isStringLiteralLike(node.moduleSpecifier) &&
      lastSegment(node.moduleSpecifier.text) === FORBIDDEN_MODULE
    ) {
      found.push(FORBIDDEN_MODULE)
    }
    if (scope === 'step' && ts.isCallExpression(node)) {
      const callee = node.expression
      const loads = callee.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(callee) && callee.text === 'require')
      const [argument] = node.arguments
      if (loads && argument !== undefined && ts.isStringLiteralLike(argument) && lastSegment(argument.text) === FORBIDDEN_MODULE) {
        found.push(FORBIDDEN_MODULE)
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(file)
  return found.filter((name) => !Object.hasOwn(ALLOWED_UNTIL, name))
}

function parse(source: string): ts.SourceFile {
  return ts.createSourceFile('input.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
}

function tagOf(node: ts.Node): string | null {
  if (ts.isJsxElement(node)) return node.openingElement.tagName.getText()
  if (ts.isJsxSelfClosingElement(node)) return node.tagName.getText()
  return null
}

/** The `label` elements of `source` that have a `QuantityField` somewhere inside, one entry per label. */
export function findLabelWrappingQuantity(source: string): string[] {
  const found: string[] = []
  function visit(node: ts.Node): void {
    if (ts.isJsxElement(node) && tagOf(node) === 'label') {
      let holdsField = false
      const look = (inner: ts.Node): void => {
        if (tagOf(inner) === 'QuantityField') holdsField = true
        ts.forEachChild(inner, look)
      }
      ts.forEachChild(node, look)
      if (holdsField) found.push('<label> around QuantityField')
    }
    ts.forEachChild(node, visit)
  }
  visit(parse(source))
  return found
}

/** The `getByLabel('Grams')` calls of an e2e file, with or without options; `Grams 1` and kin are other labels. */
export function findGramsLabelLocators(source: string): string[] {
  const found: string[] = []
  function visit(node: ts.Node): void {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'getByLabel') {
      const [label] = node.arguments
      if (label !== undefined && ts.isStringLiteralLike(label) && label.text === 'Grams') found.push("getByLabel('Grams')")
    }
    ts.forEachChild(node, visit)
  }
  visit(parse(source))
  return found
}

const QUANTITY_NAME = 'Quantity of'

/** The strings, templates and regular expressions of a file that spell the quantity field's name `Quantity of`. */
export function findQuantityNameOutsideHelpers(source: string): string[] {
  const found: string[] = []
  function visit(node: ts.Node): void {
    const spells =
      (ts.isStringLiteralLike(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) ||
        ts.isTemplateTail(node) ||
        ts.isRegularExpressionLiteral(node)) &&
      node.text.includes(QUANTITY_NAME)
    if (spells) found.push(QUANTITY_NAME)
    ts.forEachChild(node, visit)
  }
  visit(parse(source))
  return found
}

/** Every `.ts` file under `web/e2e`, as a path relative to it. */
function e2eFiles(): string[] {
  const root = path.join(process.cwd(), 'e2e')
  return readdirSync(root, { recursive: true, encoding: 'utf-8' })
    .filter((file) => file.endsWith('.ts'))
    .map((file) => file.split(path.sep).join(path.posix.sep))
}

describe('the allowance list', () => {
  test('only shrinks: its keys are a subset of formatGrams', () => {
    const allowedKeys = new Set(['formatGrams'])
    expect(Object.keys(ALLOWED_UNTIL).filter((key) => !allowedKeys.has(key))).toEqual([])
  })
})

describe('findRefusedNames', () => {
  test.each([
    ['useQuery(', 'const a = useQuery({ queryKey: [] })', ['useQuery']],
    ['a member call of useQuery', 'const a = c.useQuery({ queryKey: [] })', ['useQuery']],
    ['a dotted grams', `const a = ${COMMON}.grams`, [GRAMS_HIT]],
    ['a bracketed grams', `const a = ${COMMON}['grams']`, [GRAMS_HIT]],
    ['a destructured grams', `const { grams } = ${COMMON}`, [GRAMS_HIT]],
    ['a renamed destructured grams', `const { grams: g } = ${COMMON}`, [GRAMS_HIT]],
    ['a static import of stockEntryChoice', "import { quantityOf } from '../stockEntryChoice'", ['stockEntryChoice']],
    ['an export from stockEntryChoice', "export { x } from '../stockEntryChoice'", ['stockEntryChoice']],
    ['a dynamic import of stockEntryChoice', "const m = import('../stockEntryChoice')", ['stockEntryChoice']],
    ['a require of stockEntryChoice', "const m = require('../stockEntryChoice')", ['stockEntryChoice']],
    ['parseGrams(', 'const n = parseGrams(text)', ['parseGrams']],
    ['quantityUnitOf as a property name', 'const a = { quantityUnitOf: 1 }', ['quantityUnitOf']],
  ])('refuses %s', (_label, source, expected) => {
    expect(findRefusedNames(source, 'step')).toEqual(expected)
  })

  test.each([
    ['useQueryClient only', "import { useQueryClient } from '@tanstack/react-query'\nconst q = useQueryClient()"],
    [
      'the names inside comments and strings',
      "// parseGrams useQuery\n/* common grams quantityUnitOf */\nconst a = 'parseGrams useQuery stockEntryChoice'",
    ],
    ['a longer entry name', `const a = ${COMMON}.gramsHelp`],
    ["another object's ['grams']", "const a = obj['grams']"],
    ['formatGrams alone, which ALLOWED_UNTIL allows', 'const a = formatGrams(1)'],
    ['an import of another module', "import { x } from '../stockEntryForm'"],
  ])('accepts %s', (_label, source) => {
    expect(findRefusedNames(source, 'step')).toEqual([])
  })
})

describe('the form scope', () => {
  test.each([
    ['parseGrams', 'const n = parseGrams(text)', ['parseGrams']],
    ['parseSignedGrams', 'const n = parseSignedGrams(text)', ['parseSignedGrams']],
    ['gramsToHundredths', 'const n = gramsToHundredths(1)', ['gramsToHundredths']],
    ['costPerGram', 'const n = costPerGram(1, 2)', ['costPerGram']],
    ['perGramPreview', 'const n = perGramPreview(1)', ['perGramPreview']],
    ['the common-copy grams', `const a = ${COMMON}.grams`, [GRAMS_HIT]],
  ])('refuses %s', (_label, source, expected) => {
    expect(findRefusedNames(source, 'form')).toEqual(expected)
  })

  test.each([
    ['quantityUnitOf', 'const unit = quantityUnitOf(rows, id)'],
    ['useQuery', 'const q = useQuery({ queryKey: [] })'],
    ['an import of stockEntryChoice', "import { quantityUnitOf } from './stockEntryChoice'"],
    ['formatGrams, which ALLOWED_UNTIL allows', 'const a = formatGrams(1)'],
  ])('lets the form use %s', (_label, source) => {
    expect(findRefusedNames(source, 'form')).toEqual([])
  })
})

describe.each([
  ['StockEntryForm.tsx', ['screens', 'StockEntryForm.tsx'], 'form'],
  ['onboarding/StockStep.tsx', ['screens', 'onboarding', 'StockStep.tsx'], 'step'],
] as const)('%s', (_name, segments, scope) => {
  test('uses none of the refused names', () => {
    const file = path.join(process.cwd(), 'src', ...segments)
    expect(findRefusedNames(readFileSync(file, 'utf-8'), scope)).toEqual([])
  })
})

describe('findLabelWrappingQuantity', () => {
  test('refuses a label that wraps the quantity field', () => {
    const source = '<label><span>Grams</span><QuantityField unit="gram" /></label>'
    expect(findLabelWrappingQuantity(source)).toEqual(['<label> around QuantityField'])
  })

  test('refuses a label that wraps it deeper down', () => {
    expect(findLabelWrappingQuantity('<label><div><QuantityField /></div></label>')).toEqual(['<label> around QuantityField'])
  })

  test('accepts a div row beside the field and a label around another control', () => {
    const source = '<div><span>Grams</span><QuantityField /></div><label>Total cost<input /></label>'
    expect(findLabelWrappingQuantity(source)).toEqual([])
  })

  test('StockEntryForm.tsx wraps its quantity row in no label', () => {
    const file = path.join(process.cwd(), 'src', 'screens', 'StockEntryForm.tsx')
    expect(findLabelWrappingQuantity(readFileSync(file, 'utf-8'))).toEqual([])
  })
})

describe('findGramsLabelLocators', () => {
  test.each([
    ['getByLabel with the bare label', "await page.getByLabel('Grams')"],
    ['getByLabel with exact', "await page.getByLabel('Grams', { exact: true })"],
  ])('refuses %s', (_label, source) => {
    expect(findGramsLabelLocators(source)).toEqual(["getByLabel('Grams')"])
  })

  test.each([
    ["the withdrawal's Grams 1", "await page.getByLabel('Grams 1', { exact: true })"],
    ['a Grams role name', "await page.getByRole('columnheader', { name: 'Grams' })"],
    ['a quantity locator', "await page.getByLabel('Total cost')"],
  ])('accepts %s', (_label, source) => {
    expect(findGramsLabelLocators(source)).toEqual([])
  })

  test('no e2e file reads the quantity by the Grams label', () => {
    const offenders = e2eFiles().filter((file) => findGramsLabelLocators(readFileSync(path.join(process.cwd(), 'e2e', file), 'utf-8')).length > 0)
    expect(offenders).toEqual([])
  })
})

describe('findQuantityNameOutsideHelpers', () => {
  test.each([
    ['a string', "page.getByRole('textbox', { name: 'Quantity of Sir Jack in grams' })"],
    ['a template', 'page.getByLabel(`Quantity of ${product} in grams`)'],
    ['a regular expression', 'page.getByRole("textbox", { name: /^Quantity of Sir Jack / })'],
  ])('refuses %s', (_label, source) => {
    expect(findQuantityNameOutsideHelpers(source)).toEqual([QUANTITY_NAME])
  })

  test('accepts code that never spells the name', () => {
    expect(findQuantityNameOutsideHelpers("const q = await stockEntryQuantity(page, 'Sir Jack')")).toEqual([])
  })

  test('only e2e/helpers spells the name', () => {
    const offenders = e2eFiles()
      .filter((file) => !file.startsWith('helpers/'))
      .filter((file) => findQuantityNameOutsideHelpers(readFileSync(path.join(process.cwd(), 'e2e', file), 'utf-8')).length > 0)
    expect(offenders).toEqual([])
  })
})

/** The deleted per-gram preview reader (GH-1666): nothing under `src` declares, imports, exports or keys it again. */
const PER_GRAM_PREVIEW = 'perGramPreview'

/** Where the deleted grams-only cost helper lived (GH-1664), relative to `web/`. */
const DELETED_PATHS = ['src/domain/costPerGram.ts', 'src/domain/costPerGram.test.ts']

/** The places `source` defines, imports, exports or keys `perGramPreview`; strings and comments are never hits. */
export function findPerGramPreviewUses(source: string): string[] {
  const file = ts.createSourceFile('input.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const found: string[] = []

  function visit(node: ts.Node): void {
    if (
      (ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node) || ts.isVariableDeclaration(node)) &&
      node.name !== undefined &&
      ts.isIdentifier(node.name) &&
      node.name.text === PER_GRAM_PREVIEW
    ) {
      found.push(`declaration of ${PER_GRAM_PREVIEW}`)
    }
    if ((ts.isImportSpecifier(node) || ts.isExportSpecifier(node)) && (node.name.text === PER_GRAM_PREVIEW || node.propertyName?.text === PER_GRAM_PREVIEW)) {
      found.push(`${ts.isImportSpecifier(node) ? 'import' : 'export'} of ${PER_GRAM_PREVIEW}`)
    }
    if ((ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node)) && ts.isIdentifier(node.name) && node.name.text === PER_GRAM_PREVIEW) {
      found.push(`property ${PER_GRAM_PREVIEW}`)
    }
    ts.forEachChild(node, visit)
  }

  visit(file)
  return found
}

/** The paths of `paths` for which `exists` answers true. */
export function presentOf(paths: readonly string[], exists: (candidate: string) => boolean): string[] {
  return paths.filter((candidate) => exists(candidate))
}

describe('findPerGramPreviewUses', () => {
  test.each([
    ['a function', 'export function perGramPreview(x: string) { return x }'],
    ['a const', 'const perGramPreview = (x: string) => x'],
    ['an import', "import { perGramPreview } from '../stock'"],
    ['a renamed import', "import { perGramPreview as p } from '../stock'"],
    ['an export', 'export { perGramPreview }'],
    ['an object key', 'const args = { perGramPreview: [[M]] }'],
  ])('finds %s', (_label, source) => {
    expect(findPerGramPreviewUses(source)).toHaveLength(1)
  })

  test.each([
    ['a string', "const text = 'perGramPreview'"],
    ['a comment', '// perGramPreview was deleted\n/* perGramPreview */\nconst a = 1'],
  ])('does not find %s', (_label, source) => {
    expect(findPerGramPreviewUses(source)).toEqual([])
  })

  test('no file under web/src defines, imports or keys perGramPreview', () => {
    const root = path.join(process.cwd(), 'src')
    const self = path.join(root, 'architecture', 'stockFormQuantity.test.ts')
    const offenders = readdirSync(root, { recursive: true, encoding: 'utf-8' })
      .filter((file) => file.endsWith('.ts') || file.endsWith('.tsx'))
      .map((file) => path.join(root, file))
      .filter((file) => file !== self)
      .filter((file) => findPerGramPreviewUses(readFileSync(file, 'utf-8')).length > 0)
      .map((file) => path.relative(root, file))
    expect(offenders).toEqual([])
  })
})

describe('the deleted grams-only cost helper', () => {
  test('presentOf reports every path when everything exists', () => {
    expect(presentOf(DELETED_PATHS, () => true)).toEqual(DELETED_PATHS)
  })

  test('presentOf reports nothing when nothing exists', () => {
    expect(presentOf(DELETED_PATHS, () => false)).toEqual([])
  })

  test('costPerGram.ts and costPerGram.test.ts do not exist', () => {
    expect(presentOf(DELETED_PATHS, (candidate) => existsSync(path.join(process.cwd(), candidate)))).toEqual([])
  })

  test('the domain folder is the right one: unitCost.ts exists', () => {
    expect(existsSync(path.join(process.cwd(), 'src/domain/unitCost.ts'))).toBe(true)
  })
})
