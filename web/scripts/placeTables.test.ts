// @vitest-environment node
/**
 * Real `vite build`s over sources written into a temporary directory: nothing here builds the app or
 * touches `web/dist` or `web/place-tables`.
 */

import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import * as path from 'node:path'
import { build, createLogger, type InlineConfig, type Plugin, type PluginOption } from 'vite'
import { afterEach, describe, expect, it } from 'vitest'
import config from '../vite.config.ts'
import { PLACE_TABLES_PLUGIN, placeTables, type PlaceTable } from './placeTables.ts'

const RELEASE = 'a1b2c3d4e5f6a7b8c9d0a1b2c3d4e5f6a7b8c9d0'

/** An entry whose two dynamic imports share a module, so Vite writes its preload list into it. */
const SOURCES: Record<string, string> = {
  'index.html': '<script type="module" src="/src/main.ts"></script>',
  'src/main.ts': [
    "import { vendor } from '../lib/vendor.ts'",
    'export function start(): void {',
    '  vendor()',
    "  void import('./note.ts?raw').then((note) => console.log(note.default))",
    "  console.log('mark-start', __APP_RELEASE__)",
    "  void import('./lazy.ts').then((lazy) => lazy.open())",
    "  void import('./other.ts').then((other) => other.close())",
    "  void import('./data.json').then((data) => console.log(data))",
    '}',
    "console.log('mark-module')",
    'start()',
  ].join('\n'),
  'src/lazy.ts': [
    "import { shared } from './shared.ts'",
    "import './lazy.css'",
    "export const open = (): void => console.log('mark-open', shared())",
  ].join('\n'),
  'src/other.ts': [
    "import { shared } from './shared.ts'",
    'export class Door {',
    '  shut(): void {',
    "    console.log('mark-shut', shared())",
    '  }',
    '}',
    'export const close = (): void => new Door().shut()',
  ].join('\n'),
  'src/shared.ts': "export function shared(): string {\n  return 'mark-shared'\n}\n",
  'src/lazy.css': '.door { color: red }\n',
  'src/data.json': '{ "mark": "mark-json" }\n',
  'src/note.ts': "export const note = 'mark-note'\n",
  'lib/vendor.ts': "export const vendor = (): void => console.log('mark-outside')\n",
}

const roots: string[] = []

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

function fixture(extra: Record<string, string> = {}): string {
  const root = mkdtempSync(path.join(tmpdir(), 'place-tables-'))
  roots.push(root)
  for (const [name, text] of Object.entries({ ...SOURCES, ...extra })) {
    mkdirSync(path.dirname(path.join(root, name)), { recursive: true })
    writeFileSync(path.join(root, name), text)
  }
  return root
}

async function buildFixture(root: string, config: InlineConfig = {}): Promise<string[]> {
  const lines: string[] = []
  const logger = createLogger('silent')
  logger.info = (line) => void lines.push(line)
  await build({
    configFile: false,
    root,
    customLogger: logger,
    logLevel: 'silent',
    plugins: [placeTables(), config.plugins],
    define: { __APP_RELEASE__: JSON.stringify(RELEASE) },
    build: config.build,
  })
  return lines
}

function chunks(root: string): string[] {
  return readdirSync(path.join(root, 'dist', 'assets')).filter((name) => name.endsWith('.js'))
}

function tableOf(root: string, chunk: string): PlaceTable {
  return JSON.parse(readFileSync(path.join(root, 'place-tables', `${chunk}.json`), 'utf-8')) as PlaceTable
}

/** The place the tables give for the built position of the string `mark`, in the one chunk that has it. */
function placeOf(root: string, mark: string): string | undefined {
  const found = chunks(root).flatMap((chunk) => {
    const lines = readFileSync(path.join(root, 'dist', 'assets', chunk), 'utf-8').split('\n')
    const line = lines.findIndex((text) => text.includes(mark))
    return line < 0 ? [] : [{ chunk, line, column: (lines[line] ?? '').indexOf(mark) - 1 }]
  })
  const [at, ...rest] = found
  if (at === undefined || rest.length > 0) throw new Error(`${mark} is in ${found.length} chunks`)
  const table = tableOf(root, at.chunk)
  const pair = table.lines[at.line + 1]?.findLast(([start]) => start <= at.column)
  return pair && table.places[pair[1]]
}

describe('the tables of a build', () => {
  it('resolve a minified position to its source file and declaration', async () => {
    const root = fixture()
    const printed = await buildFixture(root)
    const tables = chunks(root).map((chunk) => tableOf(root, chunk))

    const entry = chunks(root).find((name) => name.startsWith('index-')) ?? ''
    expect(readFileSync(path.join(root, 'dist', 'assets', entry), 'utf-8')).toContain('__vite__mapDeps')
    expect(placeOf(root, 'mark-start')).toBe('src/main.ts#start')
    expect(placeOf(root, 'mark-module')).toBe('src/main.ts#module')
    expect(placeOf(root, 'mark-open')).toBe('src/lazy.ts#open')
    expect(placeOf(root, 'mark-shut')).toBe('src/other.ts#Door')
    expect(placeOf(root, 'mark-shared')).toBe('src/shared.ts#shared')
    expect(placeOf(root, 'mark-outside')).toBeUndefined()
    expect(['src/data.json#module', undefined]).toContain(placeOf(root, 'mark-json'))
    expect(readFileSync(path.join(root, 'dist', 'assets', entry), 'utf-8')).toContain(RELEASE)
    for (const place of tables.flatMap((table) => table.places)) {
      expect(place).toMatch(/^src\/[^\\#]+#[\p{ID_Start}$_][\p{ID_Continue}$]*$/u)
    }
    for (const pairs of tables.flatMap((table) => Object.values(table.lines))) {
      expect(pairs[0]?.[0]).toBe(0)
      expect(pairs.map(([column]) => column)).toEqual(pairs.map(([column]) => column).toSorted((a, b) => a - b))
    }
    const total = chunks(root).reduce((sum, chunk) => sum + statSync(path.join(root, 'place-tables', `${chunk}.json`)).size, 0)
    expect(printed).toContain(`place tables: ${tables.length} tables, ${total} bytes in total`)
  })
})

const DAY_MS = 24 * 60 * 60 * 1000

function age(file: string, days: number): void {
  const then = new Date(Date.now() - days * DAY_MS)
  utimesSync(file, then, then)
}

describe('the pruning of old tables', () => {
  it('deletes the tables older than 30 days and nothing else', async () => {
    const left = ['recent.js.json', 'notes.txt', 'nested/old.js.json']
    const files = ['old.js.json', ...left]
    const root = fixture(Object.fromEntries(files.map((name) => [`place-tables/${name}`, '{}'])))
    for (const name of files) age(path.join(root, 'place-tables', name), name === 'recent.js.json' ? 29 : 31)

    await buildFixture(root)

    expect(files.filter((name) => existsSync(path.join(root, 'place-tables', name)))).toEqual(left)
  })

  it('never prunes the tables of its own chunks: a rebuild writes them anew', async () => {
    const root = fixture()
    await buildFixture(root)
    const tables = chunks(root).map((chunk) => path.join(root, 'place-tables', `${chunk}.json`))
    for (const table of tables) age(table, 40)

    await buildFixture(root)

    for (const table of tables) expect(Date.now() - statSync(table).mtimeMs).toBeLessThan(DAY_MS)
  })
})

describe('the output directory', () => {
  function outputFiles(root: string): string[] {
    return readdirSync(path.join(root, 'dist'), { recursive: true, encoding: 'utf-8' })
  }

  it.each([false, true, 'inline' as const])('holds no map, table or map comment when sourcemap is %s', async (sourcemap) => {
    const root = fixture()
    await buildFixture(root, { build: { sourcemap } })

    const files = outputFiles(root)
    expect(files.filter((name) => name.endsWith('.map') || name.endsWith('.js.json'))).toEqual([])
    for (const name of files.filter((each) => /\.(js|css)$/.test(each))) {
      expect(readFileSync(path.join(root, 'dist', name), 'utf-8')).not.toContain('sourceMappingURL')
    }
  })

  it.each([
    ['a source map', 'stray.js.map', '{}', 'stray.js.map is a source map'],
    ['a table', 'tables/x.js.json', '{}', 'tables/x.js.json is a place table'],
    ['a line comment', 'a.js', '//# sourceMappingURL=a.js.map\n', 'a.js names a source map'],
    ['an old line comment', 'a.js', '//@ sourceMappingURL=a.js.map\n', 'a.js names a source map'],
    ['a block comment', 'b.css', '/*# sourceMappingURL=b.css.map */\n', 'b.css names a source map'],
  ])('fails the build on %s', async (_case, name, text, refusal) => {
    const root = fixture({ [`public/${name}`]: text })
    await expect(buildFixture(root)).rejects.toThrow(refusal)
  })

  it('accepts the bare word, which a library may carry in a string', async () => {
    const root = fixture({ 'public/a.js': 'const key = "sourceMappingURL"\n' })
    await expect(buildFixture(root)).resolves.toBeDefined()
  })

  it.each(['dist', 'dist/place-tables'])('refuses %s as the table directory', async (tableDir) => {
    const root = fixture()
    await expect(build({ configFile: false, root, logLevel: 'silent', plugins: [placeTables({ tableDir })] })).rejects.toThrow(
      'is inside the output directory',
    )
  })
})

describe('a build whose tables would be wrong', () => {
  /** A source map with no segment at all, as a plugin that drops its map would leave. */
  const unmapped: Plugin = { name: 'unmapped', renderChunk: (code) => ({ code, map: { mappings: '' } }) }
  const noMap: Plugin = {
    name: 'no-map',
    generateBundle(_output, bundle) {
      for (const name in bundle) if (name.endsWith('.map')) delete bundle[name]
    },
  }

  it.each([
    ['a chunk of its own code maps to none of it', { plugins: [unmapped] }, 'reaches none of its sources'],
    ['a chunk has no source map', { plugins: [noMap] }, 'no source map for'],
    ['a map has no source text', { build: { rolldownOptions: { output: { sourcemapExcludeSources: true } } } }, 'has no text for'],
  ])('fails when %s', async (_case, broken: InlineConfig, refusal) => {
    await expect(buildFixture(fixture(), broken)).rejects.toThrow(refusal)
  })
})

describe('a chunk with no source map and no code of its own to map', () => {
  it('gets an empty table', async () => {
    const root = fixture()
    const noDataMap: Plugin = {
      name: 'no-data-map',
      generateBundle(_output, bundle) {
        for (const name in bundle) if (name.startsWith('assets/data-') && name.endsWith('.map')) delete bundle[name]
      },
    }

    await buildFixture(root, { plugins: [noDataMap] })

    const data = chunks(root).find((name) => name.startsWith('data-')) ?? ''
    expect(tableOf(root, data)).toEqual({ places: [], lines: {} })
  })
})

describe('the table the API reads in its own tests', () => {
  /** `tests/error_records/test_place_table_files.py` reads it too: the two hold one format. */
  const SHARED = new URL('./fixtures/place-tables/', import.meta.url)
  const CHUNK = 'shared-table.js'

  /**
   * In place of the bundler's map, so that an upgrade that minifies another way changes nothing.
   * Line 1: `getStock` from column 10, nothing from column 20. Line 2: `request` from column 0.
   */
  const FIXED_MAP = JSON.stringify({
    version: 3,
    sources: ['../../src/api/stock.ts', '../../src/api/client.ts'],
    sourcesContent: ['export function getStock(): void {}\n', 'export function request(): void {}\n'],
    mappings: 'UAAgB,U;ACAA',
  })
  const fixedMap: Plugin = {
    name: 'fixed-map',
    generateBundle(_output, bundle) {
      const map = bundle[`assets/${CHUNK}.map`]
      if (map?.type === 'asset') map.source = FIXED_MAP
    },
  }

  it('is what the plugin writes for that chunk', async () => {
    const root = fixture({ 'src/main.ts': "console.log('mark-shared-table')\n" })

    await buildFixture(root, { plugins: [fixedMap], build: { rolldownOptions: { output: { entryFileNames: `assets/${CHUNK}` } } } })

    const written = path.join(root, 'place-tables')
    expect(readdirSync(written)).toEqual(readdirSync(SHARED))
    expect(tableOf(root, CHUNK)).toEqual(JSON.parse(readFileSync(new URL(`${CHUNK}.json`, SHARED), 'utf-8')))
  })
})

describe('the config of the front', () => {
  async function pluginNames(option: PluginOption): Promise<string[]> {
    const resolved = await option
    if (Array.isArray(resolved)) return (await Promise.all(resolved.map(pluginNames))).flat()
    return resolved ? [resolved.name] : []
  }

  it('writes the place tables and bakes in the release', async () => {
    expect(await pluginNames(config.plugins)).toContain(PLACE_TABLES_PLUGIN)
    const release: unknown = JSON.parse(String(config.define?.['__APP_RELEASE__']))
    expect(release).toMatch(/^([0-9a-f]{40}|unknown)$/)
  })
})
