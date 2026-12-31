/**
 * The keyed baseline check. When a copy text moves to a locale key, its entry of
 * `src/copy/en.baseline.json` stays and a mapping in `src/copy/baselineKeys/<ns>.json` says
 * where it went. A source takes one of two forms:
 *
 * - `{ "key": "ns:path", "params"?: ["name", …], "fill"?: {"name": "text"}, "trim"?: true }`:
 *   one key renders every row of the source.
 * - `{ "rows": [item, …] }`: one item per committed row, in order, for a text that branches. An
 *   item is `{ "key", "params"?: ["name", null, …], "fill"? }` or `{ "data": true }`.
 *   A `null` leaves its argument unplaced, and every unplaced text or number, an element of an
 *   unplaced list included, must be in a `fill`, which holds nothing else but separators. Every
 *   `params` and `fill` name must be a placeholder of the item's key, a numeric `count` apart.
 *   A `data` item is a row that echoes its argument, so it has no key: the row has one argument,
 *   a text or a list of texts and numbers, and its text is that argument as a string.
 *
 * `fill` names placeholders of the key that no argument gives: those of a fragment (a baseline
 * entry with no args), or, on an entry with args, those `params` does not hold. `trim`, on a
 * source with no args only, trims the rendered text before it is compared.
 *
 * - Every `(source, args)` row of a mapped source renders `args[i]` into `params[i]` and must
 *   equal its baseline `text` in `en` (`mappingProblems`).
 * - Every committed entry is either still exported by a `.ts` copy module or mapped exactly
 *   once, never both and never neither; every entry the modules hold is in the committed
 *   baseline (`coverageProblems`).
 *
 * A function wrapped in `counted()` maps to a plural base with `count` among its params.
 * Problems name the source, the row and the param, never a text.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PLACEHOLDERS } from '../../src/i18n/placeholders.ts'
import { placeholdersOf, resolveKey, selectText, type Bundle } from '../../src/i18n/resolve.ts'
import { collectEntries, renderEntry, type Entry, type Modules } from './baseline.ts'

/** One key that renders every baseline row of its source. */
export interface SingleMapping {
  key: string
  params?: string[]
  /** Placeholders no argument gives: name to the text it is filled with, so `Back to ` is proved
   * equal to `Back to {{parent}}` filled with an empty text. It may accompany `params` and never
   * repeats one of them; a row with empty args takes it without `params`. */
  fill?: Record<string, string>
  /** On a source with no args only: the rendered text is trimmed before it is compared. */
  trim?: true
}

/** The key of one baseline row. A `null` in `params` is an argument the key does not place. */
export interface KeyItem {
  key: string
  params?: (string | null)[]
  fill?: Record<string, string>
}

/** A baseline row that echoes its argument: no key renders it. */
export interface DataItem {
  data: true
}

export type RowItem = KeyItem | DataItem

/** One item per committed row of the source, in committed order: for a text that branches. */
export interface RowsMapping {
  rows: RowItem[]
}

export type Mapping = SingleMapping | RowsMapping

export const isRowsMapping = (mapping: Mapping): mapping is RowsMapping => 'rows' in mapping

/** The mappings of one `baselineKeys/<ns>.json`, by baseline source. */
export type Mappings = Readonly<Record<string, Mapping>>

export interface MappingFile {
  file: string
  mappings: Mappings
}

export const MAPPINGS_DIR = join(import.meta.dirname, '../../src/copy/baselineKeys')

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function onlyFields(where: string, item: Record<string, unknown>, fields: readonly string[]): void {
  if (Object.keys(item).some((name) => !fields.includes(name))) throw new Error(`${where} has an unknown field`)
}

function parseFill(where: string, fill: unknown): Record<string, string> {
  if (!isRecord(fill) || !Object.values(fill).every((text) => typeof text === 'string')) {
    throw new Error(`${where} fill is not a record of texts`)
  }
  return Object.fromEntries(Object.entries(fill).map(([name, text]) => [name, String(text)]))
}

function parseSingle(where: string, item: Record<string, unknown>): SingleMapping {
  if (typeof item['key'] !== 'string') throw new Error(`${where} is not {key, params?}`)
  onlyFields(where, item, ['key', 'params', 'fill', 'trim'])
  const { params, fill, trim } = item
  const mapping: SingleMapping = { key: item['key'] }
  if (params !== undefined) {
    if (!Array.isArray(params) || !params.every((param) => typeof param === 'string')) {
      throw new Error(`${where} params is not a list of names`)
    }
    mapping.params = params.map(String)
  }
  if (fill !== undefined) mapping.fill = parseFill(where, fill)
  if (trim !== undefined) {
    if (trim !== true) throw new Error(`${where} trim is not true`)
    mapping.trim = true
  }
  return mapping
}

function parseDataItem(where: string, item: Record<string, unknown>): DataItem {
  if (Object.keys(item).length > 1) throw new Error(`${where} holds data and another field`)
  if (item['data'] !== true) throw new Error(`${where} data is not true`)
  return { data: true }
}

function parseRowItem(where: string, item: unknown): RowItem {
  if (isRecord(item) && Object.hasOwn(item, 'data')) return parseDataItem(where, item)
  if (!isRecord(item) || typeof item['key'] !== 'string') throw new Error(`${where} is not {key, params?}`)
  if (Object.hasOwn(item, 'trim')) throw new Error(`${where} trim belongs to the single form only`)
  onlyFields(where, item, ['key', 'params', 'fill'])
  const { params, fill } = item
  const row: KeyItem = { key: item['key'] }
  if (params !== undefined) {
    if (!Array.isArray(params) || !params.every((param) => param === null || typeof param === 'string')) {
      throw new Error(`${where} params is not a list of names or nulls`)
    }
    row.params = params.map((param) => (param === null ? null : String(param)))
  }
  if (fill !== undefined) row.fill = parseFill(where, fill)
  return row
}

function parseRows(where: string, item: Record<string, unknown>): RowsMapping {
  if (Object.hasOwn(item, 'key')) throw new Error(`${where} holds both key and rows`)
  if (Object.hasOwn(item, 'trim')) throw new Error(`${where} trim belongs to the single form only`)
  onlyFields(where, item, ['rows'])
  const rows = item['rows']
  if (!Array.isArray(rows) || rows.length === 0) throw new Error(`${where} rows is not a list of items`)
  return { rows: rows.map((row: unknown, index) => parseRowItem(`${where} item ${index}`, row)) }
}

/** One mapping file, its shape validated: each source holds `{key, params?, fill?, trim?}` or
 * `{rows: [{key, params?, fill?} or {data: true}, …]}`, with no other field. */
export function parseMappings(file: string, raw: string): MappingFile {
  const parsed: unknown = JSON.parse(raw)
  if (!isRecord(parsed)) throw new Error(`${file}: is not an object of mappings`)
  const mappings: Record<string, Mapping> = {}
  for (const [source, item] of Object.entries(parsed)) {
    const where = `${file}: ${source}`
    if (!isRecord(item)) throw new Error(`${where} is not {key, params?}`)
    mappings[source] = Object.hasOwn(item, 'rows') ? parseRows(where, item) : parseSingle(where, item)
  }
  return { file, mappings }
}

/** Every `*.json` of the folder, sorted; a missing folder holds none. */
export function loadMappingFiles(dir: string = MAPPINGS_DIR): MappingFile[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => parseMappings(name, readFileSync(join(dir, name), 'utf8')))
}

export interface MappedRow {
  source: string
  index: number
  key: string
  args: Record<string, string | number>
  text: string
  /** The rendered text is trimmed before it is compared. */
  trim?: true
  /** The row comes from a `rows` item, whose names the key must place. */
  fromRows?: true
}

/** The baseline row of a `data` item. */
export interface DataRow {
  source: string
  index: number
}

const rowsOf =(committed: readonly Entry[], source: string): Entry[] => committed.filter((entry) => entry.source === source)

/** The problems of the names a mapping (or one item of it, as `where`) gives to placeholders. */
function nameProblems(where: string, names: readonly string[], fill: Record<string, string> | undefined): string[] {
  const problems: string[] = []
  for (const name of names) {
    if (PLACEHOLDERS[name] === undefined) problems.push(`${where}: the param ${name} is not in PLACEHOLDERS`)
  }
  for (const name of Object.keys(fill ?? {})) {
    if (PLACEHOLDERS[name] === undefined) problems.push(`${where}: the fill ${name} is not in PLACEHOLDERS`)
    if (names.includes(name)) problems.push(`${where}: the fill ${name} is also a param`)
  }
  return problems
}

/** `fill` plus the arguments of one row named by `names`; a `null` name leaves its argument
 * unplaced. Undefined, with the problem pushed, when the arguments cannot be named. */
function namedArgs(
  where: string,
  values: readonly unknown[],
  names: readonly (string | null)[],
  fill: Record<string, string> | undefined,
  problems: string[],
): Record<string, string | number> | undefined {
  if (values.length !== names.length) {
    problems.push(`${where}: ${values.length} args against ${names.length} params`)
    return undefined
  }
  const args: Record<string, string | number> = { ...fill }
  for (const [position, value] of values.entries()) {
    const name = names[position]
    if (name === null || name === undefined) continue
    if (typeof value !== 'string' && typeof value !== 'number') {
      problems.push(`${where}: argument ${position} is not a string or a number`)
      return undefined
    }
    args[name] = value
  }
  return args
}

const WORDS = /[\p{L}\p{N}]/u

const isTextOrNumber = (value: unknown): value is string | number => typeof value === 'string' || typeof value === 'number'

/** A `data` row has one argument, and its baseline text is that argument as a string. */
function isData({ args, text }: Entry): boolean {
  if (args === null || args.length !== 1) return false
  const [value] = args
  const echoes = typeof value === 'string' || (Array.isArray(value) && value.every(isTextOrNumber))
  return echoes && text === String(value)
}

/** The `fill` rule of a `rows` item: the fills hold the unplaced arguments and their separators,
 * never words. Each value is scanned once, matching the longest argument first; every unplaced
 * text or number is matched as often as it occurs, and a list of them counts as its elements. A
 * null is the text `null` and needs no match; a boolean is never removed. */
function fillProblems(where: string, values: readonly unknown[], params: readonly (string | null)[], fill: Record<string, string> = {}): string[] {
  const problems: string[] = []
  const texts = new Set<string>()
  const required: { position: number; text: string }[] = []
  for (const [position, value] of values.entries()) {
    if (params[position] !== null || typeof value === 'boolean') continue
    const parts: unknown[] = Array.isArray(value) ? value : [value]
    if (value !== null && !parts.every(isTextOrNumber)) {
      problems.push(`${where}: argument ${position} cannot be left unplaced`)
      continue
    }
    for (const text of parts.map(String)) {
      if (text === '') continue
      texts.add(text)
      if (value !== null) required.push({ position, text })
    }
  }
  const longestFirst = [...texts].sort((a, b) => b.length - a.length)
  const matches = new Map<string, number>()
  for (const [name, value] of Object.entries(fill)) {
    let left = ''
    let at = 0
    while (at < value.length) {
      const found = longestFirst.find((text) => value.startsWith(text, at))
      if (found === undefined) left += value.charAt(at)
      else matches.set(found, (matches.get(found) ?? 0) + 1)
      at += found?.length ?? 1
    }
    if (WORDS.test(left)) problems.push(`${where}: the fill ${name} holds more than the unplaced arguments`)
  }
  const missing = new Set<number>()
  for (const { position, text } of required) {
    const remaining = matches.get(text) ?? 0
    if (remaining === 0) missing.add(position)
    else matches.set(text, remaining - 1)
  }
  for (const position of missing) problems.push(`${where}: argument ${position} is in no fill`)
  return problems
}

/** The rows of a `rows` mapping: item `i` renders committed row `i`. A valid `data` item goes to
 * `data`, not to the rows returned. */
function itemRows(source: string, items: readonly RowItem[], entries: readonly Entry[], problems: string[], data: DataRow[]): MappedRow[] {
  if (items.length !== entries.length) {
    problems.push(`${source}: ${items.length} items against ${entries.length} rows`)
    return []
  }
  return entries.flatMap((entry, index): MappedRow[] => {
    const item = items[index]
    if (item === undefined) return []
    const where = `${source} row ${index}`
    if ('data' in item) {
      if (isData(entry)) data.push({ source, index })
      else problems.push(`${where}: a data row has one argument, a text or a list of texts and numbers, and renders it`)
      return []
    }
    const params = item.params ?? []
    const names = params.flatMap((name) => (name === null ? [] : [name]))
    const own = nameProblems(where, names, item.fill)
    for (const name of new Set(names.filter((name, at) => names.indexOf(name) !== at))) own.push(`${where}: the param ${name} is repeated`)
    if (entry.args === null && item.params !== undefined) own.push(`${where}: params on a key with no args`)
    const args = own.length === 0 ? namedArgs(where, entry.args ?? [], params, item.fill, own) : undefined
    if (args !== undefined) own.push(...fillProblems(where, entry.args ?? [], params, item.fill))
    problems.push(...own)
    return args === undefined || own.length > 0 ? [] : [{ source, index, key: item.key, args, text: entry.text, fromRows: true }]
  })
}

/** The baseline rows of every mapped source with their args named by `params`, those a `data`
 * item covers, and the problems of the mapping against the baseline (the rows that have one are
 * left out of `rows` and `data`). */
export function mappedRows(files: readonly MappingFile[], committed: readonly Entry[]): { rows: MappedRow[]; data: DataRow[]; problems: string[] } {
  const rows: MappedRow[] = []
  const data: DataRow[] = []
  const problems: string[] = []
  for (const { mappings } of files) {
    for (const [source, mapping] of Object.entries(mappings)) {
      const entries = rowsOf(committed, source)
      if (entries.length === 0) {
        problems.push(`${source}: not in the baseline`)
        continue
      }
      if (isRowsMapping(mapping)) {
        rows.push(...itemRows(source, mapping.rows, entries, problems, data))
        continue
      }
      const { key, params, fill, trim } = mapping
      if (entries.every((entry) => entry.args === null)) {
        const unknown = Object.keys(fill ?? {}).filter((name) => PLACEHOLDERS[name] === undefined)
        for (const name of unknown) problems.push(`${source}: the fill ${name} is not in PLACEHOLDERS`)
        if (params !== undefined) problems.push(`${source}: params on a key with no args`)
        else if (unknown.length === 0) entries.forEach((entry, index) => rows.push({ source, index, key, args: fill ?? {}, text: entry.text, trim }))
        continue
      }
      if (trim === true) {
        problems.push(`${source}: trim on a key with args`)
        continue
      }
      const names = params ?? []
      const unfit = nameProblems(source, names, fill)
      problems.push(...unfit)
      if (unfit.length > 0) continue
      entries.forEach((entry, index) => {
        const args = namedArgs(`${source} row ${index}`, entry.args ?? [], names, fill, problems)
        if (args !== undefined) rows.push({ source, index, key, args, text: entry.text })
      })
    }
  }
  return { rows, data, problems }
}

/** What a row renders in `en`, to compare with its baseline text, which is never trimmed. */
export function renderRow(en: Bundle, row: MappedRow): string {
  const rendered = resolveKey(en, row.key, row.args)
  return row.trim === true ? rendered.trim() : rendered
}

/** The names of a `rows` item's `params` and `fill` that its key does not place. A numeric
 * `count`, which only `params` can give, also picks the form, so the form may omit it. A key that
 * does not resolve gives none: the resolver says so. */
function unplacedNames(en: Bundle, { key, args }: MappedRow): string[] {
  let placed: string[]
  try {
    placed = placeholdersOf(selectText(en, key, args))
  } catch {
    return []
  }
  return Object.keys(args).filter((name) => !placed.includes(name) && !(name === 'count' && typeof args[name] === 'number'))
}

/** The mapping's own problems, then those of its rows against `en`: a name of a `rows` item the
 * key does not place, and a row that does not render its baseline text. A row whose identity
 * (`<source>\u0000<index>`) is in `excepted` is excused by a valid entry of
 * `baseline_exceptions.json` (`baselineExceptions.ts`) and is not compared. */
export function mappingProblems(
  files: readonly MappingFile[],
  committed: readonly Entry[],
  en: Bundle,
  excepted: ReadonlySet<string> = new Set(),
): string[] {
  const { rows, problems } = mappedRows(files, committed)
  for (const row of rows) {
    const { source, index, key, text } = row
    if (excepted.has(`${source}\u0000${index}`)) continue
    if (row.fromRows === true) {
      for (const name of unplacedNames(en, row)) problems.push(`${source} row ${index}: ${key} does not place ${name}`)
    }
    try {
      if (renderRow(en, row) !== text) problems.push(`${source} row ${index}: renders another text in en`)
    } catch (error) {
      problems.push(`${source} row ${index}: ${error instanceof Error ? error.message : 'cannot be resolved'}`)
    }
  }
  return problems.sort()
}

const identity = (entry: Entry): string => `${entry.source}\u0000${JSON.stringify(entry.args)}`

/** Each committed source is exported by a `.ts` module or mapped exactly once, never both and
 * never neither; each entry the modules hold is in the committed baseline. */
export function coverageProblems(modules: Modules, committed: readonly Entry[], files: readonly MappingFile[]): string[] {
  const problems: string[] = []
  const first = new Map<string, Entry>()
  for (const entry of committed) if (!first.has(entry.source)) first.set(entry.source, entry)
  for (const [source, entry] of first) {
    const mapped = files.filter((file) => Object.hasOwn(file.mappings, source)).length
    const exported = renderEntry(modules, entry) !== undefined
    if (mapped > 1) problems.push(`${source}: mapped ${mapped} times`)
    else if (exported && mapped === 1) problems.push(`${source}: both exported and mapped`)
    else if (!exported && mapped === 0) problems.push(`${source}: neither exported nor mapped`)
  }
  const known = new Set(committed.map(identity))
  for (const entry of collectEntries(modules)) {
    if (!known.has(identity(entry))) problems.push(`${entry.source}: not in the committed baseline`)
  }
  return problems.sort()
}
