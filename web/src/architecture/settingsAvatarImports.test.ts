/**
 * Only the shared phone header row draws the Settings avatar: `components/PhoneHeaderRow.tsx` is the
 * one non-test source that imports `SettingsAvatar`. The source is read with the TypeScript parser,
 * so a comment is never an import and a `/*` inside a string hides nothing. Only `*.test.ts` and
 * `*.test.tsx` are exempt.
 */

import ts from 'typescript'
import { describe, expect, test } from 'vitest'

const OWNER = 'src/components/PhoneHeaderRow.tsx'

interface Source {
  path: string
  content: string
}

const TEST_FILE = /\.test\.tsx?$/
const AVATAR_SPECIFIER = /\/SettingsAvatar(\.tsx)?$/

/** The module a node imports from, whichever of the import forms it is; null for any other node. */
function importedModule(node: ts.Node): ts.Node | undefined {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return node.moduleSpecifier
  if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) return node.argument.literal
  if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) return node.arguments[0]
  return undefined
}

function importsAvatar({ path, content }: Source): boolean {
  const kind = path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const visit = (node: ts.Node): true | undefined => {
    const from = importedModule(node)
    if (from !== undefined && ts.isStringLiteralLike(from) && AVATAR_SPECIFIER.test(from.text)) return true
    return ts.forEachChild(node, visit)
  }
  return visit(ts.createSourceFile(path, content, ts.ScriptTarget.Latest, false, kind)) === true
}

/** The paths of the non-test sources that import `SettingsAvatar`, in the order given. */
function settingsAvatarImporters(sources: readonly Source[]): string[] {
  return sources.filter((source) => !TEST_FILE.test(source.path) && importsAvatar(source)).map(({ path }) => path)
}

const OFFENDER = 'src/screens/inicio/Other.tsx'

describe('what the check reports', () => {
  test.each([
    ['a static import', "import SettingsAvatar from '../../components/SettingsAvatar'\n"],
    ['a static import that spells the extension', "import Avatar from '../../components/SettingsAvatar.tsx'\n"],
    ['a type import', "import type SettingsAvatar from '../../components/SettingsAvatar'\n"],
    ['an import type expression', "type Avatar = typeof import('../../components/SettingsAvatar').default\n"],
    ['an import type node', "let props: import('../../components/SettingsAvatar').Props\n"],
    ['a side-effect import', "import '../../components/SettingsAvatar'\n"],
    ['a re-export', "export { default } from '../../components/SettingsAvatar'\n"],
    ['a star re-export', "export * from '../../components/SettingsAvatar'\n"],
    ['a dynamic import', "const Avatar = lazy(() => import('../../components/SettingsAvatar'))\n"],
    ['a dynamic import with a template literal', 'const load = () => import(`../../components/SettingsAvatar`)\n'],
    [
      'an import that follows a string holding the start of a comment',
      "const accept = 'image/*'\nimport SettingsAvatar from '../../components/SettingsAvatar'\n/* the end */\n",
    ],
  ])('%s', (_form, content) => {
    expect(settingsAvatarImporters([{ path: OFFENDER, content }])).toEqual([OFFENDER])
  })

  test('a shared test helper, which is not a test file', () => {
    const path = 'src/test/renderAvatar.tsx'

    expect(settingsAvatarImporters([{ path, content: "import A from '../components/SettingsAvatar'\n" }])).toEqual([path])
  })
})

describe('what the check lets through', () => {
  const content = "import SettingsAvatar from '../../components/SettingsAvatar'\n"

  test.each(['src/shell/Other.test.ts', 'src/shell/Other.test.tsx'])('the test file %s', (path) => {
    expect(settingsAvatarImporters([{ path, content }])).toEqual([])
  })

  test('an import written only in comments, and another module with a longer name', () => {
    const source = `// ${content}/* ${content} */\nimport Other from './SettingsAvatarHelp'\n`

    expect(settingsAvatarImporters([{ path: OFFENDER, content: source }])).toEqual([])
  })
})

test('PhoneHeaderRow is the only non-test source of web/src that imports SettingsAvatar', () => {
  const modules = import.meta.glob<string>('/src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })
  const sources = Object.entries(modules).map(([path, content]) => ({ path: path.replace(/^\//, ''), content }))

  expect(settingsAvatarImporters(sources)).toEqual([OWNER])
})
