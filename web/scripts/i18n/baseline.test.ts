import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { counted } from '../../src/copy/baselineArgs.ts'
import {
  collectEntries,
  driftProblems,
  parseBaseline,
  renderEntry,
  runBaseline,
  serialize,
  updatedEntries,
  type Modules,
} from './baseline.ts'
import { exceptedRows, exceptionProblems, EXCEPTION_ISSUES } from './baselineExceptions.ts'
import { coverageProblems, mappingProblems, type MappingFile } from './baselineKeys.ts'
import { pluralProblems } from './plurals.ts'
import * as sample from './__fixtures__/sample.ts'

const SAMPLE: Modules = { 'sample.ts': sample }

/** A fresh path for the baseline file; it does not exist yet. */
function newFile(): string {
  return join(mkdtempSync(join(tmpdir(), 'baseline-')), 'en.baseline.json')
}

describe('collectEntries', () => {
  test('records strings, nested objects and arrays by path, and each function once per row, sorted', () => {
    expect(collectEntries(SAMPLE).map(({ source, args, text }) => [source, args, text])).toEqual([
      ['sample.ts:GROUP.greet', ['Ana'], 'Hello Ana'],
      ['sample.ts:GROUP.hello', null, 'Hello'],
      ['sample.ts:GROUP.nested.bye', null, 'Bye'],
      ['sample.ts:LANGUAGE', null, 'en'],
      ['sample.ts:LIST[0]', null, 'first'],
      ['sample.ts:LIST[1]', null, 'second'],
      ['sample.ts:TITLE', null, 'Sample title'],
      ['sample.ts:salesCount', [0], '0 sales'],
      ['sample.ts:salesCount', [1], '1 sale'],
      ['sample.ts:salesCount', [2], '2 sales'],
      ['sample.ts:statusOf', ['closed', 'late'], 'closed: late'],
      ['sample.ts:statusOf', ['open', null], 'open'],
    ])
  })

  test('skips limits.ts, the registries and the table itself', () => {
    const modules: Modules = {
      'limits.ts': { SAMPLES: { date: '28/09' }, LIMIT: 80 },
      'a.ts': { LIMITED_COPY: [{ kind: 'help', text: 'x' }], LONG_REFUSALS: ['y'], BASELINE_ARGS: {}, KEPT: 'kept' },
    }
    expect(collectEntries(modules).map((entry) => entry.source)).toEqual(['a.ts:KEPT'])
  })

  describe('the exports a module names in MOVED_TO_KEYS', () => {
    const moved = (): Record<string, unknown> => ({
      NAMESPACE: 'common',
      MOVED_TO_KEYS: ['OLD'] as const,
      OLD: { home: 'Home', greet: (name: string) => `Hello ${name}` },
      KEPT: 'kept',
      BASELINE_ARGS: { 'OLD.greet': [['Ana']] },
    })

    test('are not recorded, and their BASELINE_ARGS rows are not an error, but the rest still is', () => {
      expect(collectEntries({ 'a.ts': moved() }).map((entry) => entry.source)).toEqual(['a.ts:KEPT'])
    })

    test('are not rendered for drift: a recorded entry of a moved export is left to the keyed check', () => {
      const committed = [{ source: 'a.ts:OLD.home', args: null, text: 'Another' }]

      expect(driftProblems({ 'a.ts': moved() }, committed)).toEqual([])
    })

    test('a module without MOVED_TO_KEYS skips nothing', () => {
      const plain = Object.fromEntries(Object.entries(moved()).filter(([name]) => name !== 'MOVED_TO_KEYS'))

      expect(collectEntries({ 'a.ts': plain }).map((entry) => entry.source)).toEqual(['a.ts:KEPT', 'a.ts:OLD.greet', 'a.ts:OLD.home'])
    })

    test('only the names it lists: a function outside the list still needs its row', () => {
      const mod = { ...moved(), LATER: { f: () => 'x' } }

      expect(() => collectEntries({ 'a.ts': mod })).toThrow('a.ts:LATER.f: a function with no BASELINE_ARGS row')
    })

    test('a row for a name that is neither a moved export nor a function is still an error', () => {
      const mod = { ...moved(), BASELINE_ARGS: { 'OLD.greet': [['Ana']], KEPT: [[]] } }

      expect(() => collectEntries({ 'a.ts': mod })).toThrow('a.ts:KEPT: a BASELINE_ARGS row for something that is not a function')
    })
  })

  describe('a dotted path in MOVED_TO_KEYS', () => {
    const mod = (...paths: string[]): Record<string, unknown> => ({
      MOVED_TO_KEYS: paths,
      SALES_TEXT: {
        new: 'New',
        newSale: 'New sale',
        list: { title: 'Sales', of: (name: string) => `Sales of ${name}` },
        steps: ['one', 'two'],
      },
      BY_CODE: { 'stock.gone': 'Gone', 'stock.low': 'Low' },
      BASELINE_ARGS: { 'SALES_TEXT.list.of': [['Ana']] },
    })
    const sources = (...paths: string[]): string[] => collectEntries({ 'a.ts': mod(...paths) }).map((entry) => entry.source.slice('a.ts:'.length))
    const all = sources()

    test('moves that leaf only: a sibling that shares its name prefix stays', () => {
      expect(sources('SALES_TEXT.new')).toEqual(all.filter((path) => path !== 'SALES_TEXT.new'))
      expect(sources('SALES_TEXT.new')).toContain('SALES_TEXT.newSale')
    })

    test('moves everything under it, a function with its args row included', () => {
      expect(sources('SALES_TEXT.list')).toEqual(all.filter((path) => !path.startsWith('SALES_TEXT.list.')))
    })

    test('reads quoted keys and indexes, and allows a path under another listed one', () => {
      expect(sources('BY_CODE["stock.gone"]', 'SALES_TEXT.steps[0]', 'SALES_TEXT', 'SALES_TEXT.new')).toEqual(['BY_CODE["stock.low"]'])
      expect(sources('SALES_TEXT.steps[0]')).toEqual(all.filter((path) => path !== 'SALES_TEXT.steps[0]'))
    })

    test('a moved function needs no args row', () => {
      const bare = { ...mod('SALES_TEXT.list.of'), BASELINE_ARGS: {} }

      expect(collectEntries({ 'a.ts': bare }).map((entry) => entry.source)).not.toContain('a.ts:SALES_TEXT.list.of')
    })

    test.each(['SALES_TEXT.gone', 'SALES_TEXT.newSal', 'GONE', 'SALES_TEXT.steps[2]', ''])('stops on a path that names nothing: "%s"', (path) => {
      expect(() => collectEntries({ 'a.ts': mod(path) })).toThrow(new Error(`a.ts:${path}: MOVED_TO_KEYS names nothing the module exports`))
    })

    test('is not rendered for drift, while its sibling still is', () => {
      const moved = { 'a.ts': mod('SALES_TEXT.new') }

      expect(renderEntry(moved, { source: 'a.ts:SALES_TEXT.new', args: null, text: 'New' })).toBeUndefined()
      expect(renderEntry(moved, { source: 'a.ts:SALES_TEXT.newSale', args: null, text: 'New sale' })).toBe('New sale')
    })

    test('coverage: a mapped source not moved is both, a moved one not mapped is neither', () => {
      const committed = collectEntries({ 'a.ts': mod() })
      const files: MappingFile[] = [{ file: 'x.json', mappings: { 'a.ts:SALES_TEXT.newSale': { key: 'x:newSale' } } }]

      expect(coverageProblems({ 'a.ts': mod('SALES_TEXT.new') }, committed, files)).toEqual([
        'a.ts:SALES_TEXT.new: neither exported nor mapped',
        'a.ts:SALES_TEXT.newSale: both exported and mapped',
      ])
    })
  })

  test('keeps null and undefined apart in the recorded arguments', () => {
    const modules: Modules = {
      'a.ts': { maybe: (x?: string | null) => `${x}`, BASELINE_ARGS: { maybe: [[null], [undefined]] } },
    }
    const args = collectEntries(modules).map((entry) => JSON.stringify(entry.args))
    expect(new Set(args).size).toBe(2)
  })

  test('records a key with a dot (a refusal code) as a quoted step, and drift finds it again', () => {
    const modules: Modules = { 'a.ts': { BY_CODE: { 'stock.gone': 'Gone', plain: 'Plain' } } }
    const entries = collectEntries(modules)
    expect(entries.map((entry) => entry.source)).toEqual(['a.ts:BY_CODE.plain', 'a.ts:BY_CODE["stock.gone"]'])
    expect(driftProblems(modules, entries)).toEqual([])
    const reworded: Modules = { 'a.ts': { BY_CODE: { 'stock.gone': 'Away', plain: 'Plain' } } }
    expect(driftProblems(reworded, entries)).toEqual(['a.ts:BY_CODE["stock.gone"]: no longer renders its baseline text'])
  })

  describe('stops, naming the export path, on', () => {
    const stop = (mod: Record<string, unknown>): string => {
      try {
        collectEntries({ 'a.ts': mod })
      } catch (error) {
        return error instanceof Error ? error.message : 'not an Error'
      }
      return 'did not stop'
    }

    test('a function with no row', () => {
      expect(stop({ GROUP: { later: () => 'x' } })).toBe('a.ts:GROUP.later: a function with no BASELINE_ARGS row')
    })

    test('a function whose row list is empty', () => {
      expect(stop({ later: () => 'x', BASELINE_ARGS: { later: [] } })).toContain('a.ts:later: a function with no')
    })

    test('a call that throws', () => {
      const boom = (): string => {
        throw new Error('boom')
      }
      expect(stop({ boom, BASELINE_ARGS: { boom: [[]] } })).toBe('a.ts:boom: the call threw (boom)')
    })

    test('a call that returns something that is not a string', () => {
      expect(stop({ size: () => 3, BASELINE_ARGS: { size: [[]] } })).toBe('a.ts:size: the call returned a number, not a string')
    })

    test.each([
      ['a number', 3, 'number'],
      ['a boolean', true, 'boolean'],
      ['undefined', undefined, 'undefined'],
      ['null', null, 'null'],
    ])('an export that is %s', (_name, value, kind) => {
      expect(stop({ COUNT: value })).toBe(`a.ts:COUNT: an export of kind ${kind} is not copy`)
    })

    test('a number nested in an object', () => {
      expect(stop({ GROUP: { n: 3 } })).toBe('a.ts:GROUP.n: an export of kind number is not copy')
    })

    test('a row for a name that is not a function', () => {
      expect(stop({ TITLE: 'x', BASELINE_ARGS: { TITLE: [[]] } })).toBe('a.ts:TITLE: a BASELINE_ARGS row for something that is not a function')
    })

    test('two rows with the same arguments', () => {
      expect(stop({ f: () => 'x', BASELINE_ARGS: { f: [[1], [1]] } })).toBe('a.ts:f: two rows call it with the same arguments')
    })

    test('an argument that JSON cannot hold', () => {
      expect(stop({ f: () => 'x', BASELINE_ARGS: { f: [[() => 1]] } })).toBe('a.ts:f: an argument of kind function cannot be recorded as JSON')
    })
  })
})

describe('runBaseline', () => {
  test('first write: creates the file with every entry, one per line', () => {
    const file = newFile()
    expect(runBaseline({ modules: SAMPLE, file, mode: 'default' })).toEqual({ action: 'wrote', problems: [] })
    expect(parseBaseline(readFileSync(file, 'utf8'))).toEqual(collectEntries(SAMPLE))
    expect(readFileSync(file, 'utf8').split('\n')).toHaveLength(collectEntries(SAMPLE).length + 3)
  })

  test('default on an existing file is a check: it reports a reworded text and writes nothing', () => {
    const file = newFile()
    runBaseline({ modules: SAMPLE, file, mode: 'default' })
    const before = readFileSync(file, 'utf8')
    const reworded: Modules = { 'sample.ts': { ...sample, TITLE: 'Another title' } }
    const result = runBaseline({ modules: reworded, file, mode: 'default' })
    expect(result).toEqual({ action: 'checked', problems: ['sample.ts:TITLE: no longer renders its baseline text'] })
    expect(readFileSync(file, 'utf8')).toBe(before)
  })

  test('default on an unchanged copy has no problems', () => {
    const file = newFile()
    runBaseline({ modules: SAMPLE, file, mode: 'default' })
    expect(runBaseline({ modules: SAMPLE, file, mode: 'default' })).toEqual({ action: 'checked', problems: [] })
  })

  test('update rewrites the text of an entry whose source exists, and adds and deletes nothing', () => {
    const file = newFile()
    runBaseline({ modules: SAMPLE, file, mode: 'default' })
    const committed = parseBaseline(readFileSync(file, 'utf8'))
    const { GROUP: _moved, ...rest } = sample
    const changed: Modules = {
      'sample.ts': { ...rest, TITLE: 'Another title', BRAND_NEW: 'New text', BASELINE_ARGS: { ...sample.BASELINE_ARGS } },
    }
    // GROUP no longer exists (its text moved), so its function row is stale: drop it.
    const { 'GROUP.greet': _row, ...rows } = sample.BASELINE_ARGS
    const modules: Modules = { 'sample.ts': { ...changed['sample.ts'], BASELINE_ARGS: rows } }

    expect(runBaseline({ modules, file, mode: 'update' })).toEqual({ action: 'updated', problems: [] })
    const updated = parseBaseline(readFileSync(file, 'utf8'))
    expect(updated.map((entry) => entry.source)).toEqual(committed.map((entry) => entry.source))
    expect(updated.find((entry) => entry.source === 'sample.ts:TITLE')?.text).toBe('Another title')
    expect(updated.find((entry) => entry.source === 'sample.ts:GROUP.hello')?.text).toBe('Hello')
    expect(updated.some((entry) => entry.source.endsWith('BRAND_NEW'))).toBe(false)
  })

  test('update refuses to write a file that does not exist, since it never adds an entry', () => {
    const file = newFile()
    expect(() => runBaseline({ modules: SAMPLE, file, mode: 'update' })).toThrow('--update only rewrites existing entries')
    expect(existsSync(file)).toBe(false)
  })

  test('update leaves the file byte for byte when nothing changed', () => {
    const file = newFile()
    runBaseline({ modules: SAMPLE, file, mode: 'default' })
    writeFileSync(file, readFileSync(file, 'utf8').replace(/\n$/, '\n\n'))
    const before = readFileSync(file, 'utf8')
    runBaseline({ modules: SAMPLE, file, mode: 'update' })
    expect(readFileSync(file, 'utf8')).toBe(before)
  })

  test('stops before touching the file when a function has no row', () => {
    const file = newFile()
    runBaseline({ modules: SAMPLE, file, mode: 'default' })
    const before = readFileSync(file, 'utf8')
    const modules: Modules = { 'sample.ts': { ...sample, extra: () => 'x' } }
    expect(() => runBaseline({ modules, file, mode: 'update' })).toThrow('sample.ts:extra: a function with no BASELINE_ARGS row')
    expect(readFileSync(file, 'utf8')).toBe(before)
  })

  test('rejects a file that is not an array of entries', () => {
    const file = newFile()
    writeFileSync(file, '{"source": "x"}')
    expect(() => runBaseline({ modules: SAMPLE, file, mode: 'default' })).toThrow('not an array')
    writeFileSync(file, '[{"source": "x", "args": 3, "text": "t"}]')
    expect(() => runBaseline({ modules: SAMPLE, file, mode: 'default' })).toThrow('not {source, args, text}')
  })
})

describe('driftProblems', () => {
  const committed = collectEntries(SAMPLE)

  test('passes when every entry renders its text', () => {
    expect(driftProblems(SAMPLE, committed)).toEqual([])
  })

  test('names the function and the arguments of a reworded function, never the text', () => {
    const reworded: Modules = { 'sample.ts': { ...sample, GROUP: { ...sample.GROUP, greet: (name: string) => `Hi ${name}` } } }
    expect(driftProblems(reworded, committed)).toEqual([
      'sample.ts:GROUP.greet ["Ana"]: no longer renders its baseline text',
    ])
  })

  test('skips an entry whose export no longer exists: the text moved', () => {
    const { TITLE: _moved, ...rest } = sample
    expect(driftProblems({ 'sample.ts': rest }, committed)).toEqual([])
    expect(driftProblems({}, committed)).toEqual([])
  })

  test('stops when an export changed from a string to a function', () => {
    const changed: Modules = { 'sample.ts': { ...sample, TITLE: () => 'x' } }
    expect(() => driftProblems(changed, committed)).toThrow('sample.ts:TITLE: recorded as a string, now a function')
  })

  test('compares parsed JSON, not the file text', () => {
    const spaced = JSON.stringify(committed, null, 4)
    expect(driftProblems(SAMPLE, parseBaseline(spaced))).toEqual([])
    expect(parseBaseline(serialize(committed))).toEqual(parseBaseline(spaced))
  })

  test('calls a function with undefined where the entry recorded it', () => {
    const modules: Modules = { 'a.ts': { f: (x?: string) => `${x}`, BASELINE_ARGS: { f: [[undefined], ['a']] } } }
    expect(driftProblems(modules, collectEntries(modules))).toEqual([])
    const texts = collectEntries(modules).map((entry) => entry.text)
    expect(texts.sort()).toEqual(['a', 'undefined'])
  })
})

describe('updatedEntries', () => {
  test('keeps the order and the arguments of the committed entries', () => {
    const committed = collectEntries(SAMPLE)
    expect(updatedEntries(SAMPLE, committed)).toEqual(committed)
  })
})

describe('pluralProblems', () => {
  test('passes on the sample, whose plural is wrapped in counted and whose other functions are not', () => {
    expect(pluralProblems(SAMPLE)).toEqual([])
  })

  test('names a plural function whose rows are not wrapped in counted', () => {
    const modules: Modules = {
      'a.ts': { sales: (n: number) => (n === 1 ? `${n} sale` : `${n} sales`), BASELINE_ARGS: { sales: [[3]] } },
    }
    expect(pluralProblems(modules)).toEqual(['a.ts:sales: its text depends on a count but its rows are not wrapped in counted()'])
  })

  test('names a function wrapped in counted whose text does not depend on the count', () => {
    const modules: Modules = {
      'a.ts': { total: (n: number) => `Total ${n}`, BASELINE_ARGS: { total: counted((n) => [n]) } },
    }
    expect(pluralProblems(modules)).toEqual(['a.ts:total: wrapped in counted() but its text does not change between 1 and 2'])
  })

  test('takes the other arguments from the first row and tries every number position', () => {
    const modules: Modules = {
      'a.ts': {
        pair: (label: string, n: number) => (label === 'x' && n !== 1 ? `${n} xs` : `${n} ${label}`),
        BASELINE_ARGS: { pair: [['x', 5], ['y', 5]] },
      },
    }
    expect(pluralProblems(modules)).toEqual(['a.ts:pair: its text depends on a count but its rows are not wrapped in counted()'])
  })

  test('ignores digits: a count that only changes the number is not a plural', () => {
    const modules: Modules = { 'a.ts': { total: (n: number) => `Total ${n}`, BASELINE_ARGS: { total: [[3]] } } }
    expect(pluralProblems(modules)).toEqual([])
  })
})

describe('exceptionProblems', () => {
  const sales = (n: number): string => (n === 1 ? `${n} sale` : `${n} sales`)
  const COUNTED: Modules = { 'a.ts': { sales, BASELINE_ARGS: { sales: counted((n) => [n]) } } }
  const committed = collectEntries(COUNTED)
  const files: MappingFile[] = [{ file: 'x.json', mappings: { 'a.ts:sales': { key: 'x:sales', params: ['count'] } } }]
  /** English equal to the baseline on every row. */
  const same = { x: { sales_one: '{{count}} sale', sales_other: '{{count}} sales' } }
  /** English that differs only on the row n=2 (n=0 takes the zero form, n=1 the one form). */
  const plural = { x: { sales_zero: '0 sales', sales_one: '{{count}} sale', sales_other: '{{count}} sales!' } }
  const entry = { source: 'a.ts:sales', key: 'x:sales', issue: 350, reason: 'the plural reads differently' }
  const check = (raw: unknown, modules: Modules = COUNTED, en: Record<string, unknown> = plural): string[] =>
    exceptionProblems(raw, committed, files, modules, en)
  const NOT_COUNTED = 'entry 0 (a.ts:sales): source is not wrapped in counted()'
  const STALE = 'entry 0 (a.ts:sales): every row renders its baseline text, the entry is stale'
  const NO_FORMS = 'entry 0 (a.ts:sales): key has no _one and _other forms in en'
  const FIELDS = 'entry 0: fields are not exactly source, key, issue and reason'

  test('the issues are 350 to 353', () => {
    expect([...EXCEPTION_ISSUES]).toEqual([350, 351, 352, 353])
  })

  test('an empty list is valid', () => {
    expect(check([])).toEqual([])
  })

  test('a reasoned entry on a counted source that renders another text is valid', () => {
    expect(check([entry])).toEqual([])
  })

  test.each([
    ['raw is not an array', { a: 1 }, 'the exceptions are not an array'],
    ['an entry that is not an object', [3], 'entry 0: is not an object'],
    ['an extra field', [{ ...entry, note: 'x' }], FIELDS],
    ['a missing field', [{ source: entry.source, key: entry.key, issue: 350 }], FIELDS],
    ['a source that is not a string', [{ ...entry, source: 4 }], 'entry 0: source is not a string'],
    ['a key that is not a string', [{ ...entry, key: 4 }], 'entry 0: key is not a string'],
    ['an issue that is not a number', [{ ...entry, issue: '350' }], 'entry 0: issue is not a number'],
    ['a reason that is not a string', [{ ...entry, reason: 4 }], 'entry 0: reason is not a string'],
    ['an empty reason', [{ ...entry, reason: '  ' }], 'entry 0: reason is empty'],
    ['an issue outside the four', [{ ...entry, issue: 354 }], 'entry 0: issue is not one of 350, 351, 352, 353'],
    ['a source the baseline does not hold', [{ ...entry, source: 'a.ts:nope' }], 'entry 0: source is not in the committed baseline'],
    ['a key other than the one the source maps to', [{ ...entry, key: 'x:other' }], 'entry 0 (a.ts:sales): key is not the key its mapping gives'],
  ])('%s', (_name, raw, message) => {
    expect(check(raw)).toEqual([message])
  })

  test('two entries for one source: the second is named, a repeated key alone is fine', () => {
    expect(check([entry, entry])).toEqual(['entry 1 (a.ts:sales): source repeats entry 0'])
  })

  test('a source that is in the baseline but not mapped', () => {
    expect(exceptionProblems([entry], committed, [], COUNTED, plural)).toEqual(['entry 0 (a.ts:sales): source is not mapped'])
  })

  test('a source mapped by rows takes no exception, said before the key is compared', () => {
    const items = committed.map(() => ({ key: 'x:sales', params: ['count'] }))
    const rows: MappingFile[] = [{ file: 'x.json', mappings: { 'a.ts:sales': { rows: items } } }]
    const raw = [{ ...entry, key: 'x:other' }]

    expect(exceptionProblems(raw, committed, rows, COUNTED, plural)).toEqual(['entry 0 (a.ts:sales): source is mapped by rows, which takes no exception'])
    expect([...exceptedRows([entry], committed, rows, COUNTED, plural)]).toEqual([])
  })

  test('a key without both plural forms in en', () => {
    expect(check([entry], COUNTED, { x: { sales_other: '{{count}} sales!' } })).toEqual([NO_FORMS])
    expect(check([entry], COUNTED, { x: { sales_one: '{{count}} sale' } })).toEqual([NO_FORMS])
  })

  test('a stale entry: every row now renders its baseline text', () => {
    expect(check([entry], COUNTED, same)).toEqual([STALE])
  })

  test('a row that throws does not count as different', () => {
    const broken = { x: { sales_one: '{{count}} sale', sales_other: '{{count}} sales {{missing}}' } }
    expect(check([entry], COUNTED, broken)).toEqual([STALE])
  })

  test('a source whose rows are plain is not counted, and the message holds no text', () => {
    const plain: Modules = { 'a.ts': { sales, BASELINE_ARGS: { sales: [[0], [1], [2]] } } }
    const problems = check([entry], plain)
    expect(problems).toEqual([NOT_COUNTED])
    expect(problems.join('\n')).not.toContain('sales!')
  })

  test('a module with no row for the source is not counted', () => {
    expect(check([entry], { 'a.ts': { BASELINE_ARGS: {} } })).toEqual([NOT_COUNTED])
    expect(check([entry], {})).toEqual([NOT_COUNTED])
  })

  test('an export moved to keys and wrapped in counted still passes the counted rule', () => {
    const moved: Modules = { 'a.ts': { MOVED_TO_KEYS: ['sales'], sales, BASELINE_ARGS: { sales: counted((n) => [n]) } } }
    expect(check([entry], moved)).toEqual([])
  })

  test('the same moved export with plain rows fails the counted rule', () => {
    const moved: Modules = { 'a.ts': { MOVED_TO_KEYS: ['sales'], sales, BASELINE_ARGS: { sales: [[0], [1], [2]] } } }
    expect(check([entry], moved)).toEqual([NOT_COUNTED])
  })

  test('messages are sorted', () => {
    const problems = check([{ ...entry, reason: '' }, { ...entry, source: 'a.ts:nope', issue: 1 }])
    expect(problems).toEqual([...problems].sort())
    expect(problems).toHaveLength(3)
  })

  describe('a source not wrapped in counted() that says "1 expenses"', () => {
    const expenses = (n: number): string => `${n} expenses`
    const PLAIN: Modules = { 'a.ts': { expenses, BASELINE_ARGS: { expenses: [[0], [1], [2]] } } }
    const baseline = collectEntries(PLAIN)
    const mapped: MappingFile[] = [{ file: 'x.json', mappings: { 'a.ts:expenses': { key: 'x:expenses', params: ['count'] } } }]
    const fixed = { x: { expenses_one: '{{count}} expense', expenses_other: '{{count}} expenses' } }
    /** Rows 1 and 2 differ; row 0 takes the zero form and is equal. */
    const bothDiffer = { x: { expenses_zero: '0 expenses', expenses_one: '{{count}} expense', expenses_other: '{{count}} costs' } }
    const excuse = { source: 'a.ts:expenses', key: 'x:expenses', issue: 351, reason: 'the singular is now right' }
    const problemsOf = (en: Record<string, unknown>, modules: Modules = PLAIN, files: MappingFile[] = mapped, committed = baseline): string[] =>
      exceptionProblems([excuse], committed, files, modules, en)
    const refused = (rule: string): string[] => [`entry 0 (a.ts:expenses): ${rule}`]

    test('passes the number as count to a plural key, so its entry is valid', () => {
      expect(problemsOf(fixed)).toEqual([])
      expect([...exceptedRows([excuse], baseline, mapped, PLAIN, fixed)]).toEqual(['a.ts:expenses\u00001'])
      expect(mappingProblems(mapped, baseline, fixed, exceptedRows([excuse], baseline, mapped, PLAIN, fixed))).toEqual([])
    })

    test.each([
      ['whose rows are plain', PLAIN],
      ['with no module row at all', {}],
    ])('%s, excuses its count-1 row only: a differing count-2 row is still reported', (_what, modules: Modules) => {
      expect(problemsOf(bothDiffer, modules)).toEqual([])
      const excepted = exceptedRows([excuse], baseline, mapped, modules, bothDiffer)
      expect([...excepted]).toEqual(['a.ts:expenses\u00001'])
      expect(mappingProblems(mapped, baseline, bothDiffer, excepted)).toEqual(['a.ts:expenses row 2: renders another text in en'])
    })

    test('a stale entry, and a key without both forms', () => {
      const same = { x: { expenses_one: '{{count}} expenses', expenses_other: '{{count}} expenses' } }

      expect(problemsOf(same)).toEqual(refused('every row renders its baseline text, the entry is stale'))
      expect(problemsOf({ x: { expenses_other: '{{count}} expense' } })).toEqual(refused('key has no _one and _other forms in en'))
    })

    test.each([
      ['whose mapping does not pass count', ['amount'], baseline],
      ['with no mapped row', ['count', 'name'], baseline],
      ['with a count that is not a number', ['count'], [...baseline, { source: 'a.ts:expenses', args: ['3'], text: '3 expenses' }]],
    ])('is refused as not counted %s', (_what, params, committed) => {
      const files: MappingFile[] = [{ file: 'x.json', mappings: { 'a.ts:expenses': { key: 'x:expenses', params } } }]

      expect(problemsOf(fixed, PLAIN, files, committed)).toEqual(refused('source is not wrapped in counted()'))
      expect([...exceptedRows([excuse], committed, files, PLAIN, fixed)]).toEqual([])
    })
  })

  describe('with mappingProblems, each row judged by exactly one of the two', () => {
    test('the row n=2 is excepted, rows n=0 and n=1 are compared and equal', () => {
      const excepted = exceptedRows([entry], committed, files, COUNTED, plural)
      expect([...excepted]).toEqual(['a.ts:sales\u00002'])
      expect(mappingProblems(files, committed, plural, excepted)).toEqual([])
      expect(mappingProblems(files, committed, plural)).toEqual(['a.ts:sales row 2: renders another text in en'])
    })

    test('an invalid entry excepts nothing', () => {
      expect([...exceptedRows([{ ...entry, reason: '' }], committed, files, COUNTED, plural)]).toEqual([])
      expect([...exceptedRows('nope', committed, files, COUNTED, plural)]).toEqual([])
    })

    test('a stale entry excepts nothing', () => {
      expect([...exceptedRows([entry], committed, files, COUNTED, same)]).toEqual([])
    })
  })
})
