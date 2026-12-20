/**
 * The e2e New sale rule (GH-1738): a spec outside the mobile check never spells a New sale control
 * or line name in a string. It goes through a helper exported by `web/e2e/helpers/sale.ts`, so the
 * flip of New sale (GH-496) rewrites that one file and the specs whose behaviour changes.
 *
 * It is a syntactic check of one source, on string and template literals only (a comment may name
 * a control): `Save sale`, `Discard the sale?`, `New sale to`, `Line N product|grams|gift|special
 * price` and a closed row's `Line N:`. A template is read whole, each substitution standing for a
 * digit (`Line ${n} grams` is `Line 0 grams`); a regex literal is read as the text it matches, `\d`
 * as a digit and `^`, `$` and escapes dropped (`/^Line 1:/` is `Line 1:`). A regex that spells the
 * name only through a group or an alternation (`Line \d+ (?:grams|gift)`) is not read.
 *
 * `helpers/sale.ts`, `mobile.spec.ts` and `mobile/**` may spell them (`isExemptFromNewSaleRule`);
 * anything else is on a shrink-only allowlist, kept in the real scan, of specs left for the flip.
 */

import ts from 'typescript'

export interface NewSaleName {
  /** 1-based line of the literal. */
  line: number
  /** The name found in it. */
  name: string
}

const NAMES: readonly RegExp[] = [
  /Save sale/,
  /Discard the sale\?/,
  /New sale to/,
  /Line \d+ (?:product|grams|gift|special price)/,
  /^Line \d+:/,
]

/** Files that spell New sale names on purpose: the helper, and the mobile check's own (path relative to `web/e2e`, POSIX). */
export function isExemptFromNewSaleRule(relativePath: string): boolean {
  return relativePath === 'helpers/sale.ts' || relativePath === 'mobile.spec.ts' || relativePath.startsWith('mobile/')
}

function nameIn(text: string): string | undefined {
  for (const pattern of NAMES) {
    const match = pattern.exec(text)
    if (match !== null) return match[0]
  }
  return undefined
}

/** The text a regex literal (as written, with slashes and flags) matches, for the plain parts of it. */
function regexText(literal: string): string {
  const body = literal.slice(1, literal.lastIndexOf('/'))
  return body
    .replace(/\\d\+?/g, '0')
    .replace(/\\s\+?/g, ' ')
    .replace(/\\(.)/g, '$1')
    .replace(/[\^$]/g, '')
}

/** Every New sale name spelled in a string or template literal of one source, in reading order. */
export function findNewSaleNames(source: string): NewSaleName[] {
  const file = ts.createSourceFile('spec.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const found: NewSaleName[] = []
  const report = (node: ts.Node, text: string): void => {
    const name = nameIn(text)
    if (name !== undefined) {
      found.push({ line: file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1, name })
    }
  }
  const visit = (node: ts.Node): void => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) report(node, node.text)
    else if (ts.isTemplateExpression(node)) {
      report(node, node.head.text + node.templateSpans.map((span) => '0' + span.literal.text).join(''))
    } else if (ts.isRegularExpressionLiteral(node)) report(node, regexText(node.text))
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}
