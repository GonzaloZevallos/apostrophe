/**
 * The rule for the screens that show a Sold quantity: they write it only through `soldText` /
 * `SoldQuantity`. In a listed file, found by walking the syntax tree (comments are never visited):
 *
 *   1. an import specifier named `formatGrams`;
 *   2. the identifier `quantity_sold_by_unit` or `product_units`, as a name or a property;
 *   3. a word, split on whitespace, equal to a Unit abbreviation inside a string literal, the text of a
 *      template or JSX text. The abbreviations are read from `UNIT_TEXT` at run time: this file holds none.
 *
 * Module specifiers and literal types are not text a person reads, so they are skipped.
 */

import ts from 'typescript'
import { UNIT_TEXT } from '../copy/units'

const FORBIDDEN_NAMES: ReadonlySet<string> = new Set(['quantity_sold_by_unit', 'product_units'])

const abbreviations = (): ReadonlySet<string> => new Set(Object.values(UNIT_TEXT).map((unit) => unit.abbr()))

function isReadText(node: ts.Node): node is ts.StringLiteral | ts.NoSubstitutionTemplateLiteral | ts.TemplateLiteralToken | ts.JsxText {
  return (
    ts.isStringLiteral(node) ||
    ts.isNoSubstitutionTemplateLiteral(node) ||
    ts.isTemplateHead(node) ||
    ts.isTemplateMiddle(node) ||
    ts.isTemplateTail(node) ||
    ts.isJsxText(node)
  )
}

/** Whether a string literal is a module specifier or sits in a literal type: not text anyone reads. */
function isSkipped(node: ts.Node): boolean {
  const parent = node.parent
  if (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent)) return true
  if (ts.isExternalModuleReference(parent) || ts.isImportTypeNode(parent)) return true
  return ts.isLiteralTypeNode(parent)
}

/** One line per break of the rule in a source, each naming the line it is on. */
export function findSoldScreenBreaks(path: string, content: string): string[] {
  const kind = path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const file = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true, kind)
  const units = abbreviations()
  const out: string[] = []
  const report = (node: ts.Node, what: string) => {
    const line = file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1
    out.push(`${path}:${line}: ${what}`)
  }

  function visit(node: ts.Node): void {
    if (ts.isImportSpecifier(node) && (node.name.text === 'formatGrams' || node.propertyName?.text === 'formatGrams')) {
      report(node, 'imports formatGrams; a Sold amount is written only through SoldQuantity')
    } else if (ts.isIdentifier(node) && FORBIDDEN_NAMES.has(node.text)) {
      report(node, `names ${node.text}; the screen reads the Sold only through SoldQuantity`)
    } else if (isReadText(node) && !isSkipped(node)) {
      const word = node.text.split(/\s+/).find((candidate) => units.has(candidate))
      if (word !== undefined) report(node, `holds the Unit abbreviation ${word}; the Unit text comes from SoldQuantity`)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return out
}
