/**
 * Which top-level declaration encloses a position of a source file. A source map never says it, so the
 * source is parsed with the TypeScript compiler. Pure: text in, names out.
 *
 * Run under Node's type stripping: no enums, no parameter properties.
 */

import ts from 'typescript'

/** A destructuring pattern is named after its first bound identifier. */
function boundName(binding: ts.BindingName): string | undefined {
  if (ts.isIdentifier(binding)) return binding.text
  for (const element of binding.elements) {
    if (ts.isBindingElement(element)) return boundName(element.name)
  }
  return undefined
}

function topLevelName(statement: ts.Statement, position: number, file: ts.SourceFile): string {
  if (ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) return statement.name?.text ?? 'default'
  if (ts.isEnumDeclaration(statement)) return statement.name.text
  if (ts.isModuleDeclaration(statement) && ts.isIdentifier(statement.name)) return statement.name.text
  if (ts.isExportAssignment(statement)) return 'default'
  if (ts.isVariableStatement(statement)) {
    const { declarations } = statement.declarationList
    // The last declarator that starts at or before the position; on the keyword, the first one.
    const holder = declarations.findLast((each) => each.getStart(file) <= position) ?? declarations[0]
    return (holder && boundName(holder.name)) ?? 'module'
  }
  return 'module'
}

/** Parses `source` once; the answer takes a 0-based line and column, as a source map gives them. */
export function createPlaceNamer(fileName: string, source: string): (line: number, column: number) => string {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true)
  return (line, column) => {
    const position = file.getPositionOfLineAndCharacter(line, column)
    const statement = file.statements.find((each) => each.getStart(file) <= position && position < each.end)
    return statement === undefined ? 'module' : topLevelName(statement, position, file)
  }
}
