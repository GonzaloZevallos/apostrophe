/**
 * The catch rule (`docs/product/error-records.md`): a catch that swallows a bug looks the same
 * as one that handles a refusal, so every `catch` clause and every `.catch(` call of the front
 * must show which it is. One passes when either holds:
 *
 * - it reports: its whole first statement is `reportUnexpected(x)`, `x` being its own parameter,
 *   and `reportUnexpected` is the named, unaliased import from `errorReports/report`;
 * - it throws: its last statement is a `throw` and the block has no `return`, `break` or
 *   `continue` outside nested functions (read bluntly: jump targets are not followed), so a
 *   catch that rethrows only some errors does not pass.
 *
 * A `.catch(` needs an inline function with a block body that is not a generator. A catch with
 * no binding, or with a destructured one, passes only when it throws.
 *
 * Limits: `onError` callbacks, the second argument of `.then` and a catch written with element
 * access (`p['catch'](...)`) are not covered, and a nested scope that shadows the import is not
 * resolved. The rule proves the call is written, not that a report is sent.
 *
 * `findUnreportedCatches` reads source text; `compareCatches` holds the result against the
 * exempt and pending lists of `catchReports.real.test.ts`.
 */

import ts from 'typescript'
import type { SourceFile } from './closingGuards'

const REPORT = 'reportUnexpected'
const SENDER = '/src/errorReports/report'

/** Every scanned file, with the lines of its offending catches. */
export type FoundCatches = Record<string, number[]>

/** The specifier names `src/errorReports/report` when read from the file at `path`. */
function namesTheSender(specifier: string, path: string): boolean {
  if (!specifier.startsWith('.')) return false
  const resolved = new URL(specifier, new URL(path, 'file:///')).pathname
  return resolved.replace(/\.ts$/, '') === SENDER
}

/** Whether `REPORT` in this file is the sender's own export: named, unaliased, not a type. */
function importsTheSender(file: ts.SourceFile, path: string): boolean {
  return file.statements.some((statement) => {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) return false
    const clause = statement.importClause
    if (clause === undefined || clause.isTypeOnly || clause.namedBindings === undefined) return false
    if (!ts.isNamedImports(clause.namedBindings) || !namesTheSender(statement.moduleSpecifier.text, path)) return false
    return clause.namedBindings.elements.some(
      (element) => !element.isTypeOnly && element.propertyName === undefined && element.name.text === REPORT,
    )
  })
}

/** The block's whole first statement is `reportUnexpected(<parameter>)`. */
function reportsFirst(body: ts.Block, parameter: string): boolean {
  const [first] = body.statements
  if (first === undefined || !ts.isExpressionStatement(first)) return false
  const call = first.expression
  if (!ts.isCallExpression(call) || !ts.isIdentifier(call.expression) || call.expression.text !== REPORT) return false
  const [argument, ...rest] = call.arguments
  return rest.length === 0 && argument !== undefined && ts.isIdentifier(argument) && argument.text === parameter
}

/** A `return`, `break` or `continue` of the block's own: nested functions are not looked into. */
function leaves(node: ts.Node): boolean {
  if (ts.isReturnStatement(node) || ts.isBreakStatement(node) || ts.isContinueStatement(node)) return true
  if (ts.isFunctionLike(node)) return false
  return ts.forEachChild(node, (child) => leaves(child) || undefined) ?? false
}

function alwaysThrows(body: ts.Block): boolean {
  const last = body.statements.at(-1)
  return last !== undefined && ts.isThrowStatement(last) && !leaves(body)
}

/** A catch as the rule sees it: its block and the plain name it binds, when it binds one. */
interface Catch {
  body: ts.Block
  parameter: string | undefined
}

function plainName(name: ts.BindingName | undefined): string | undefined {
  return name !== undefined && ts.isIdentifier(name) ? name.text : undefined
}

/** The handler of a `.catch(`, or `undefined` when it is not an inline function whose block runs. */
function inlineHandler(handler: ts.Expression | undefined): Catch | undefined {
  if (handler === undefined || (!ts.isArrowFunction(handler) && !ts.isFunctionExpression(handler))) return undefined
  // Calling a generator only builds it: its block never runs.
  if (!ts.isBlock(handler.body) || handler.asteriskToken !== undefined) return undefined
  const [first] = handler.parameters
  const parameter = first?.dotDotDotToken === undefined ? plainName(first?.name) : undefined
  return { body: handler.body, parameter }
}

function isCatchCall(node: ts.Node): node is ts.CallExpression & { expression: ts.PropertyAccessExpression } {
  return ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'catch'
}

function offendingLines({ path, content }: SourceFile): number[] {
  const file = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true)
  const imported = importsTheSender(file, path)
  const passes = (clause: Catch | undefined): boolean => {
    if (clause === undefined) return false
    if (alwaysThrows(clause.body)) return true
    return imported && clause.parameter !== undefined && reportsFirst(clause.body, clause.parameter)
  }
  const lines: number[] = []
  const offend = (node: ts.Node): void => {
    lines.push(file.getLineAndCharacterOfPosition(node.getStart()).line + 1)
  }
  const visit = (node: ts.Node): void => {
    if (ts.isCatchClause(node)) {
      if (!passes({ body: node.block, parameter: plainName(node.variableDeclaration?.name) })) offend(node)
    } else if (isCatchCall(node)) {
      if (!passes(inlineHandler(node.arguments[0]))) offend(node.expression.name)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return lines
}

export function findUnreportedCatches(files: readonly SourceFile[]): FoundCatches {
  return Object.fromEntries(files.map((file) => [file.path, offendingLines(file)]))
}

export interface CatchLists {
  /** Single files that stay silent on purpose, each with its reason and exact count. */
  exemptFiles: Readonly<Record<string, { count: number; reason: string }>>
  /** Whole directories, ending in a slash, with the reason. */
  exemptDirectories: Readonly<Record<string, string>>
  /** Catches not fixed yet: one record per area, a file and its exact count. */
  pending: readonly Readonly<Record<string, number>>[]
}

const WAYS_OUT = 'Report the error (`reportUnexpected` first, or rethrow), or correct the list.'

/** One readable line per way the tree and the lists disagree; empty when they agree. */
export function compareCatches(found: FoundCatches, lists: CatchLists): string[] {
  const failures: string[] = []
  const directories = Object.entries(lists.exemptDirectories)
  const scanned = Object.entries(found)
  const isExemptByDirectory = (path: string): boolean => directories.some(([directory]) => path.startsWith(directory))

  for (const [directory, reason] of directories) {
    if (reason.trim() === '') failures.push(`${directory}: is exempt without a reason`)
    if (!scanned.some(([path]) => path.startsWith(directory))) failures.push(`${directory}: is exempt but holds no scanned file`)
  }
  for (const [path, { reason }] of Object.entries(lists.exemptFiles)) {
    if (reason.trim() === '') failures.push(`${path}: is exempt without a reason`)
  }

  const expected = new Map<string, number>()
  const entries = [
    ...Object.entries(lists.exemptFiles).map(([path, { count }]) => [path, count] as const),
    ...lists.pending.flatMap((area) => Object.entries(area)),
  ]
  for (const [path, count] of entries) {
    if (expected.has(path) || isExemptByDirectory(path)) failures.push(`${path}: is listed more than once`)
    else if (found[path] === undefined) failures.push(`${path}: is listed but was not scanned`)
    expected.set(path, count)
  }

  for (const [path, lines] of scanned) {
    const count = expected.get(path) ?? 0
    if (isExemptByDirectory(path) || lines.length === count) continue
    failures.push(`${path}: expected ${count} offending catches, found ${lines.length} (lines ${lines.join(', ')})`)
  }
  return failures.map((failure) => `${failure}. ${WAYS_OUT}`)
}
