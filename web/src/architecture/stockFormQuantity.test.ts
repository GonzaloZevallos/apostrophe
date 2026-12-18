// @vitest-environment node
/**
 * The Stock entry's quantity rule (GH-1647, GH-1664): the stock form's quantity never goes through a gram-only
 * parser, label, cost wording, or the Product reads that only `stockEntryChoice` owns. This guard reads
 * `StockEntryForm.tsx` and `onboarding/StockStep.tsx` as raw text, parses them with the TypeScript compiler and
 * refuses the names in `GRAM_PATHS` in both (and `STEP_ONLY` in the step alone) wherever they appear (property
 * names included), the common-copy `grams` entry in any of its three spellings, and, in the step alone, any
 * import of `stockEntryChoice`. `ALLOWED_UNTIL` is the only way out and can only shrink.
 *
 * Known limit: there is no data-flow analysis, so an alias such as aliasing the common-copy object into another name and reading `grams` from it
 * gets through; review catches that.
 */

import { readFileSync } from 'node:fs'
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
