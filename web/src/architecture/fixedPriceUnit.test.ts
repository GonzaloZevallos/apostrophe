/**
 * A price names its own Unit (`DESIGN_STANDARDS.md`, Visual bar, rule 20). Two scans, both over
 * the real tree and over samples they must reject:
 *
 * - `fixedUnitProblems`: no English copy text fixes the Unit of a price, as `x g` or `per gram`.
 *   It reads the string leaves of `copy/locales/en/*.json` and the literals of the non-test
 *   `.ts` files of `copy/`, never a comment; a template hole reads as `{{}}`. The one exemption
 *   is the initializer of the `PRICE_PER_GRAM_HELP` declaration, and it must still match.
 * - `readerProblems`: only `copy/readers/priceWithUnit.ts` reads the six price-Unit keys, and it
 *   reads all six.
 *
 * Known limits: neither scan sees a text joined from separate literals, a key built at run time,
 * or a key written as `t('priceWithUnit', { ns: 'products' })`.
 */

import ts from 'typescript'
import { describe, expect, test } from 'vitest'

interface Source {
  path: string
  content: string
}

const ABBREVIATIONS = 'u|g|kg|l|ml|m|cm'
const UNIT_WORDS = 'unit|gram|kilo|kilogram|liter|milliliter|meter|centimeter'
/** `\s` counts U+00A0; the boundaries are Unicode-aware, which `\b` is not. */
const FIXED_UNIT = new RegExp(String.raw`(?<!\p{L})(?:x\s+(?:${ABBREVIATIONS})|per\s+(?:${UNIT_WORDS}))(?![\p{L}\p{N}])`, 'iu')

const EXEMPT_FILE = '/src/copy/varieties.ts'
const EXEMPT_NAME = 'PRICE_PER_GRAM_HELP'

interface Text {
  /** The line of a `.ts` literal, or the key path of a JSON leaf. */
  at: string
  text: string
  exempt: boolean
}

function parse({ path, content }: Source): ts.SourceFile {
  return ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true, path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
}

/** True for the initializer of the top-level declaration of the exempt name, in its file. */
function isExempt(path: string, node: ts.Node): boolean {
  const declaration = node.parent
  return (
    path === EXEMPT_FILE &&
    ts.isVariableDeclaration(declaration) &&
    declaration.initializer === node &&
    declaration.name.getText() === EXEMPT_NAME &&
    ts.isSourceFile(declaration.parent.parent.parent)
  )
}

/** Every string literal and template of a `.ts` source, those inside template holes included. */
function literals(source: Source): Text[] {
  const file = parse(source)
  const found: Text[] = []
  const visit = (node: ts.Node): void => {
    let text: string | undefined
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) text = node.text
    else if (ts.isTemplateExpression(node)) text = node.head.text + node.templateSpans.map((span) => `{{}}${span.literal.text}`).join('')
    if (text !== undefined) {
      const line = file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1
      found.push({ at: String(line), text, exempt: isExempt(source.path, node) })
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}

/** Every string leaf of a JSON value, with its key path. */
function leaves(value: unknown, at: string): Text[] {
  if (typeof value === 'string') return [{ at, text: value, exempt: false }]
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([key, item]) => leaves(item, at === '' ? key : `${at}.${key}`))
}

/** The texts that fix a Unit, then whether the exemption no longer matches any of them. */
function fixedUnitProblems(files: Source[]): string[] {
  const hits = files.flatMap((source) => {
    const texts = source.path.endsWith('.json') ? leaves(JSON.parse(source.content), '') : literals(source)
    return texts.filter(({ text }) => FIXED_UNIT.test(text)).map((hit) => ({ ...hit, path: source.path }))
  })
  const problems = hits.filter(({ exempt }) => !exempt).map(({ path, at }) => `${path}:${at}: a fixed Unit`)
  if (!hits.some(({ exempt }) => exempt)) problems.push(`the exemption of ${EXEMPT_NAME} matches nothing`)
  return problems
}

const READER = '/src/copy/readers/priceWithUnit.ts'
const PRICE_UNIT_KEYS = [
  'products:priceWithUnit',
  'products:returnsTo',
  'products:returnsToNoUnit',
  'products:costPerUnit',
  'products:todayPrices.listLabel',
  'products:todayPrices.listLabelNoUnit',
]

const isProduction = (path: string): boolean => !/(\.test\.tsx?|\.d\.ts)$/.test(path) && !path.startsWith('/src/test/')

/** The price-Unit keys a source writes whole, as a literal or a template with no hole. A
 * template with a hole reads as `…{{}}…`, so it never equals one. */
function keysRead(source: Source): Set<string> {
  return new Set(literals(source).map(({ text }) => text).filter((text) => PRICE_UNIT_KEYS.includes(text)))
}

function readerProblems(files: Source[]): string[] {
  const foreign = files
    .filter(({ path }) => path !== READER && isProduction(path))
    .flatMap((source) => [...keysRead(source)].map((key) => `${source.path}: reads ${key}, which only priceWithUnit.ts reads`))
  const own = files.find(({ path }) => path === READER)
  const read = own === undefined ? new Set<string>() : keysRead(own)
  return [...foreign, ...PRICE_UNIT_KEYS.filter((key) => !read.has(key)).map((key) => `${READER}: no longer reads ${key}`)]
}

const english = import.meta.glob(['/src/copy/locales/en/*.json', '/src/copy/**/*.ts', '!/src/copy/**/*.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const asSources = (modules: Record<string, string>): Source[] => Object.entries(modules).map(([path, content]) => ({ path, content }))

/** The exempt declaration, so a sample list is judged on its own texts alone. */
const exemption: Source = { path: EXEMPT_FILE, content: "export const PRICE_PER_GRAM_HELP = 'Per gram, in whole pesos'" }
const STALE = 'the exemption of PRICE_PER_GRAM_HELP matches nothing'
const code = (content: string): Source => ({ path: '/src/copy/sample.ts', content })
const problemsOf = (...files: Source[]): string[] => fixedUnitProblems([exemption, ...files])

describe('fixed Unit texts', () => {
  test('no English copy text fixes the Unit of a price', () => {
    const files = asSources(english)
    const paths = files.map(({ path }) => path)

    expect(paths).toContain('/src/copy/locales/en/common.json')
    expect(paths).toContain('/src/copy/common.ts')
    expect(paths.filter((path) => path.includes('en-XA') || path.includes('baseline_') || path.includes('en.baseline'))).toEqual([])
    expect(fixedUnitProblems(files)).toEqual([])
  })

  test.each([
    'x u', 'per unit', 'x g', 'per gram', 'x kg', 'per kilo', 'per kilogram', 'x l', 'per liter', 'x ml', 'per milliliter', 'x m', 'per meter', 'x cm', 'per centimeter',
    'X KG', 'Per Gram', 'x g', 'per unit',
  ])('refuses %j', (unit) => {
    expect(problemsOf(code(`const a = '$ 1.000 ${unit}'`))).toEqual(['/src/copy/sample.ts:1: a fixed Unit'])
  })

  test.each([
    ['a template with a hole', 'const a = `${amount} x g`'],
    ['a template with no hole', 'const a = `5 per gram`'],
    ['a literal inside a template hole', "const a = `${ok ? ' x g' : ''}`"],
  ])('refuses %s', (_name, content) => {
    expect(problemsOf(code(content))).toEqual(['/src/copy/sample.ts:1: a fixed Unit'])
  })

  test('refuses a nested leaf of a locale file, naming its key', () => {
    const json: Source = { path: '/src/copy/locales/en/x.json', content: '{"a":{"b":"{{amount}} x g","c":"Price"}}' }

    expect(problemsOf(json)).toEqual(['/src/copy/locales/en/x.json:a.b: a fixed Unit'])
  })

  test.each([
    ['a Unit from a placeholder', "const a = '{{amount}} x {{unitAbbr}}'"],
    ['a Unit word from a placeholder', "const a = 'Price per {{name}}'"],
    ['a word that starts like an abbreviation', "const a = ' x large'"],
    ['a comment', '// x u, per gram\nconst a = 1'],
    ['a template whose Unit is a hole', 'const a = `${amount} x ${unit} per ${name}`'],
    ['a letter before, beyond ASCII', "const a = 'éx g, éper gram'"],
    ['a letter or digit after, beyond ASCII', "const a = 'x gé, per grams, x m2'"],
  ])('passes %s', (_name, content) => {
    expect(problemsOf(code(content))).toEqual([])
  })

  test('refuses a second per gram in varieties.ts outside the exempt declaration', () => {
    const varieties: Source = { path: EXEMPT_FILE, content: `${exemption.content}\nexport const OTHER = 'Per gram, in whole pesos'` }

    expect(fixedUnitProblems([varieties])).toEqual(['/src/copy/varieties.ts:2: a fixed Unit'])
  })

  test.each([
    ['in another file', { path: '/src/copy/sample.ts', content: exemption.content }],
    ['nested in another scope', { path: EXEMPT_FILE, content: `function f() { ${exemption.content.replace('export ', '')} }` }],
  ])('does not exempt the declaration %s', (_name, source) => {
    expect(fixedUnitProblems([source])).toEqual([`${source.path}:1: a fixed Unit`, STALE])
  })

  test.each([
    ['renamed', "export const PRICE_HELP = 'Whole pesos'"],
    ['without a Unit', "export const PRICE_PER_GRAM_HELP = 'In whole pesos'"],
  ])('fails when the exempt declaration is %s', (_name, content) => {
    expect(fixedUnitProblems([{ path: EXEMPT_FILE, content }])).toEqual([STALE])
  })
})

const production = import.meta.glob(['/src/**/*.{ts,tsx}'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>

/** A `priceWithUnit.ts` that reads all six keys. */
const reader: Source = { path: READER, content: PRICE_UNIT_KEYS.map((name) => `t('${name}')`).join('\n') }
const foreignFile = (content: string, path = '/src/screens/A.tsx'): Source => ({ path, content })

describe('readers of the price-Unit keys', () => {
  test('only priceWithUnit.ts reads them, and it reads all six', () => {
    const files = asSources(production)

    expect(files.map(({ path }) => path)).toContain(READER)
    expect(files.length).toBeGreaterThan(10)
    expect(readerProblems(files)).toEqual([])
  })

  test.each(PRICE_UNIT_KEYS)('refuses a foreign reader of %s', (name) => {
    expect(readerProblems([reader, foreignFile(`const a = t('${name}')`)])).toEqual([`/src/screens/A.tsx: reads ${name}, which only priceWithUnit.ts reads`])
  })

  test('refuses a foreign reader that writes the key as a template with no hole', () => {
    expect(readerProblems([reader, foreignFile('const a = <p>{t(`products:returnsTo`)}</p>')])).toEqual([
      '/src/screens/A.tsx: reads products:returnsTo, which only priceWithUnit.ts reads',
    ])
  })

  test.each(PRICE_UNIT_KEYS)('refuses priceWithUnit.ts when it stops reading %s', (name) => {
    const short: Source = { path: READER, content: reader.content.replace(`t('${name}')`, `// ${name}`) }

    expect(readerProblems([short])).toEqual([`${READER}: no longer reads ${name}`])
  })

  test.each([
    ['a comment naming a key', foreignFile('// products:returnsTo\nconst a = 1')],
    ['a longer key that starts with a listed one', foreignFile("const a = t('products:returnsToLater')")],
    ['a test file', foreignFile("const a = t('products:returnsTo')", '/src/screens/A.test.tsx')],
    ['a declaration file', foreignFile("type A = 'products:returnsTo'", '/src/i18n/a.d.ts')],
    ['the test folder', foreignFile("const a = t('products:returnsTo')", '/src/test/a.ts')],
  ])('passes %s', (_name, source) => {
    expect(readerProblems([reader, source])).toEqual([])
  })
})
