/**
 * The Vite plugin that turns each built chunk's source map into a place table,
 * `<tableDir>/<chunk file name>.json`, so a position in a minified chunk can be read back as a source
 * file and declaration (`placeNames.ts`). Maps and tables never reach the output directory, which is
 * served whole. The API reads the same format: see `docs/development.md`.
 *
 * Run under Node's type stripping: no enums, no parameter properties.
 */

import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import * as path from 'node:path'
import { decodedMappings, TraceMap } from '@jridgewell/trace-mapping'
import type { Plugin } from 'vite'
import { createPlaceNamer } from './placeNames.ts'

export const PLACE_TABLES_PLUGIN = 'apostrophe:place-tables'

export interface PlaceTable {
  readonly places: string[]
  /** By 1-based generated line: `[start column, index into places, or -1 outside the sources]`. */
  readonly lines: Record<string, [number, number][]>
}

const TYPESCRIPT = /\.[cm]?tsx?$/
const KEPT_MS = 30 * 24 * 60 * 60 * 1000
const NO_MAP = '{"version":3,"sources":[],"mappings":""}'
const MAP_COMMENT = /(?:\/\/[#@]|\/\*#)[ \t]*sourceMappingURL=/

/** A 0-based source line and column to its place. */
type PlaceAt = (line: number, column: number) => string

function withoutQuery(id: string): string {
  return id.split('?', 1)[0] ?? id
}

function isInside(directory: string, file: string): boolean {
  const relative = path.relative(directory, file)
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}

/**
 * The table of one chunk. `placesOf` answers, for a source of the map, how to name its positions, or
 * `undefined` when it is not one of the front's own.
 */
function tableFrom(map: TraceMap, placesOf: (source: number) => PlaceAt | undefined): PlaceTable {
  const places: string[] = []
  const indexes = new Map<string, number>()
  const indexOf = (place: string): number => {
    const known = indexes.get(place)
    if (known !== undefined) return known
    indexes.set(place, places.length)
    return places.push(place) - 1
  }
  const resolved = new Map<number, PlaceAt | undefined>()
  const lines: PlaceTable['lines'] = {}
  decodedMappings(map).forEach((segments, line) => {
    const pairs: [number, number][] = []
    const add = (column: number, index: number) => {
      if (pairs.at(-1)?.[1] !== index) pairs.push([column, index])
    }
    // Every line starts afresh: what comes before its first segment is not the front's code.
    if ((segments[0]?.[0] ?? 0) > 0) add(0, -1)
    for (const [column, source, sourceLine, sourceColumn] of segments) {
      if (source !== undefined && !resolved.has(source)) resolved.set(source, placesOf(source))
      const placeAt = source === undefined ? undefined : resolved.get(source)
      add(column, placeAt ? indexOf(placeAt(sourceLine ?? 0, sourceColumn ?? 0)) : -1)
    }
    if (pairs.length > 0) lines[line + 1] = pairs
  })
  return { places, lines }
}

/** Deletes the tables older than 30 days: only `*.json` files directly in the directory. */
function prune(directory: string, now: number): void {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.json')) continue
    const file = path.join(directory, entry.name)
    // Another build may prune the same directory: a file already gone is no failure.
    const modified = statSync(file, { throwIfNoEntry: false })?.mtimeMs
    if (modified !== undefined && now - modified > KEPT_MS) rmSync(file, { force: true })
  }
}

export function placeTables(options: { srcRoot?: string; tableDir?: string } = {}): Plugin {
  let root = ''
  let srcRoot = ''
  let tableDir = ''
  let outDir = ''
  let report: (line: string) => void = () => {}

  return {
    name: PLACE_TABLES_PLUGIN,
    apply: 'build',
    // The maps are made here and removed here: no configuration turns them on without the removal.
    config: () => ({ build: { sourcemap: 'hidden' } }),
    configResolved(config) {
      root = config.root
      srcRoot = path.resolve(root, options.srcRoot ?? 'src')
      tableDir = path.resolve(root, options.tableDir ?? 'place-tables')
      outDir = path.resolve(root, config.build.outDir)
      if (isInside(outDir, tableDir)) throw new Error(`the table directory ${tableDir} is inside the output directory`)
      report = (line) => config.logger.info(line)
    },
    generateBundle: {
      // The hook's own order, not the plugin's `enforce`: Vite's import analysis runs after every
      // `enforce: 'post'` plugin, and prepends its preload list to a chunk and to the chunk's map.
      order: 'post',
      handler(output, bundle) {
        const chunkDir = output.dir ?? outDir
        mkdirSync(tableDir, { recursive: true })
        let count = 0
        let bytes = 0
        for (const chunk of Object.values(bundle)) {
          if (chunk.type !== 'chunk') continue
          const asset = bundle[`${chunk.fileName}.map`]
          // Rolldown writes no map for some chunks with nothing to map: those get an empty table.
          const map = new TraceMap(asset?.type === 'asset' ? Buffer.from(asset.source).toString('utf-8') : NO_MAP)

          let ownSourceMapped = false
          const table = tableFrom(map, (index) => {
            const source = map.resolvedSources[index]
            if (!source) return undefined
            const file = path.resolve(chunkDir, path.dirname(chunk.fileName), withoutQuery(source))
            if (!isInside(srcRoot, file)) return undefined
            ownSourceMapped = true
            const where = path.relative(root, file).split(path.sep).join('/')
            if (!TYPESCRIPT.test(file)) return () => `${where}#module`
            const content = map.sourcesContent?.[index]
            if (typeof content !== 'string') this.error(`the source map of ${chunk.fileName} has no text for ${where}`)
            const nameAt = createPlaceNamer(file, content)
            return (line, column) => `${where}#${nameAt(line, column)}`
          })

          // A table of nothing but -1 is right for JSON, CSS or re-exports, and silently wrong for code.
          const holdsOwnCode = Object.entries(chunk.modules).some(
            ([id, module]) =>
              module.renderedLength > 0 &&
              /\.tsx?$/.test(withoutQuery(id)) &&
              !/[?&]raw\b/.test(id) &&
              isInside(srcRoot, withoutQuery(id)),
          )
          if (holdsOwnCode && !ownSourceMapped) {
            this.error(asset ? `the source map of ${chunk.fileName} reaches none of its sources` : `no source map for ${chunk.fileName}`)
          }

          // Written even when it exists: a fresh modification time is what keeps it from the pruning.
          const json = JSON.stringify(table)
          writeFileSync(path.join(tableDir, `${path.posix.basename(chunk.fileName)}.json`), json)
          count += 1
          bytes += Buffer.byteLength(json)
        }
        for (const name of Object.keys(bundle)) if (name.endsWith('.map')) delete bundle[name]
        prune(tableDir, Date.now())
        report(`place tables: ${count} tables, ${bytes} bytes in total`)
      },
    },
    writeBundle: {
      order: 'post',
      // Read from the disk, not the bundle: the public files are served too.
      handler(output) {
        const directory = output.dir ?? outDir
        for (const name of readdirSync(directory, { recursive: true, encoding: 'utf-8' })) {
          if (name.endsWith('.map')) this.error(`${name} is a source map in the output directory`)
          if (name.endsWith('.js.json')) this.error(`${name} is a place table in the output directory`)
          if (!/\.(js|css)$/.test(name)) continue
          const file = path.join(directory, name)
          if (statSync(file).isFile() && MAP_COMMENT.test(readFileSync(file, 'utf-8'))) {
            this.error(`${name} names a source map with a sourceMappingURL comment`)
          }
        }
      },
    },
  }
}
