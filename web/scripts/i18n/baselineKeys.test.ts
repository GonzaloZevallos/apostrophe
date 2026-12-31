/**
 * The keyed baseline check over a committed fixture: `__fixtures__/sample.ts` is the copy
 * before a move, `__fixtures__/baselineKeys/shapes.json` its mapping, and the `shapes`
 * namespace of `src/i18n/__fixtures__/locales/en` the English it must render. Each rule is
 * shown failing on a deliberately broken input.
 */

import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { collectEntries, type Entry, type Modules } from './baseline.ts'
import {
  coverageProblems,
  loadMappingFiles,
  mappedRows,
  parseMappings,
  mappingProblems,
  type MappingFile,
} from './baselineKeys.ts'
import * as Sample from './__fixtures__/sample.ts'
import { loadBundle } from './loadBundle.ts'

const HERE = import.meta.dirname
const en = loadBundle('en', join(HERE, '../../src/i18n/__fixtures__/locales'))
const BEFORE: Modules = { 'sample.ts': Sample }
/** The sample after the move: what the mapping covers is no longer exported. */
const AFTER: Modules = {
  'sample.ts': {
    LANGUAGE: Sample.LANGUAGE,
    LIST: Sample.LIST,
    statusOf: Sample.statusOf,
    LIMITED_COPY: Sample.LIMITED_COPY,
    LONG_REFUSALS: Sample.LONG_REFUSALS,
    BASELINE_ARGS: { statusOf: Sample.BASELINE_ARGS.statusOf },
  },
}
const committed = collectEntries(BEFORE)
const [fixture] = loadMappingFiles(join(HERE, '__fixtures__/baselineKeys'))

/** The fixture mapping with one source changed, as a one-file list. */
function changed(source: string, mapping: MappingFile['mappings'][string] | undefined): MappingFile[] {
  const mappings = { ...fixture?.mappings }
  if (mapping === undefined) delete mappings[source]
  else mappings[source] = mapping
  return [{ file: 'shapes.json', mappings }]
}

describe('the fixture mapping', () => {
  test('is one file of five sources, seven baseline rows', () => {
    expect(loadMappingFiles(join(HERE, '__fixtures__/baselineKeys')).map((file) => file.file)).toEqual(['shapes.json'])
    expect(Object.keys(fixture?.mappings ?? {})).toHaveLength(5)
    expect(mappedRows(fixture ? [fixture] : [], committed).rows).toHaveLength(7)
  })

  test('renders every mapped row equal to its baseline text in en', () => {
    expect(mappingProblems(fixture ? [fixture] : [], committed, en)).toEqual([])
  })

  test('covers the baseline: each entry is exported or mapped exactly once', () => {
    expect(coverageProblems(AFTER, committed, fixture ? [fixture] : [])).toEqual([])
  })
})

describe('mapping problems', () => {
  test('a wrong value: the key renders another text', () => {
    const files = changed('sample.ts:TITLE', { key: 'shapes:hello' })

    expect(mappingProblems(files, committed, en)).toEqual(['sample.ts:TITLE row 0: renders another text in en'])
  })

  test('a key absent from en', () => {
    const files = changed('sample.ts:TITLE', { key: 'shapes:absent' })

    expect(mappingProblems(files, committed, en)).toEqual(['sample.ts:TITLE row 0: shapes:absent: no such key'])
  })

  test('an args row whose length differs from params', () => {
    const files = changed('sample.ts:GROUP.greet', { key: 'shapes:greeting', params: [] })

    expect(mappingProblems(files, committed, en)).toEqual(['sample.ts:GROUP.greet row 0: 1 args against 0 params'])
  })

  test('params on a key with no args', () => {
    const files = changed('sample.ts:TITLE', { key: 'shapes:title', params: ['name'] })

    expect(mappingProblems(files, committed, en)).toEqual(['sample.ts:TITLE: params on a key with no args'])
  })

  test('a param not in PLACEHOLDERS', () => {
    const files = changed('sample.ts:GROUP.greet', { key: 'shapes:greeting', params: ['stranger'] })

    expect(mappingProblems(files, committed, en)).toEqual(['sample.ts:GROUP.greet: the param stranger is not in PLACEHOLDERS'])
  })

  test('an argument that is not a string or a number (a branching function stays in .ts)', () => {
    const files = changed('sample.ts:statusOf', { key: 'shapes:title', params: ['name', 'date'] })

    expect(mappingProblems(files, committed, en)).toEqual([
      'sample.ts:statusOf row 0: renders another text in en',
      'sample.ts:statusOf row 1: argument 1 is not a string or a number',
    ])
  })

  test('a mapping for a source the baseline does not hold', () => {
    const files = changed('sample.ts:NOPE', { key: 'shapes:title' })

    expect(mappingProblems(files, committed, en)).toEqual(['sample.ts:NOPE: not in the baseline'])
  })

  test('a plural base called without count is not mappable', () => {
    const files = changed('sample.ts:salesCount', { key: 'shapes:sales', params: ['name'] })

    expect(mappingProblems(files, committed, en)[0]).toBe('sample.ts:salesCount row 0: shapes:sales: no such key')
  })
})

describe('excepted rows', () => {
  test('an excepted row is not compared, and a mapping problem of that source is still reported', () => {
    const wrong = changed('sample.ts:TITLE', { key: 'shapes:hello' })
    expect(mappingProblems(wrong, committed, en, new Set(['sample.ts:TITLE\u00000']))).toEqual([])

    const bad = changed('sample.ts:GROUP.greet', { key: 'shapes:hello', params: [] })
    expect(mappingProblems(bad, committed, en, new Set(['sample.ts:GROUP.greet\u00000']))).toEqual([
      'sample.ts:GROUP.greet row 0: 1 args against 0 params',
    ])
  })

  test('a row not in the set is still compared', () => {
    const wrong = changed('sample.ts:TITLE', { key: 'shapes:hello' })
    expect(mappingProblems(wrong, committed, en, new Set(['sample.ts:TITLE\u00001']))).toEqual(['sample.ts:TITLE row 0: renders another text in en'])
  })
})

describe('coverage problems', () => {
  const files = fixture ? [fixture] : []

  test('an entry both exported and mapped', () => {
    expect(coverageProblems(BEFORE, committed, files)).toEqual([
      'sample.ts:GROUP.greet: both exported and mapped',
      'sample.ts:GROUP.hello: both exported and mapped',
      'sample.ts:GROUP.nested.bye: both exported and mapped',
      'sample.ts:TITLE: both exported and mapped',
      'sample.ts:salesCount: both exported and mapped',
    ])
  })

  test('an entry neither exported nor mapped', () => {
    const ghost: Entry = { source: 'sample.ts:GONE', args: null, text: 'gone' }

    expect(coverageProblems(AFTER, [...committed, ghost], files)).toEqual(['sample.ts:GONE: neither exported nor mapped'])
  })

  test('an entry mapped twice', () => {
    const twice = [...files, { file: 'again.json', mappings: { 'sample.ts:TITLE': { key: 'shapes:title' } } }]

    expect(coverageProblems(AFTER, committed, twice)).toEqual(['sample.ts:TITLE: mapped 2 times'])
  })

  test('an entry the copy has now that the committed baseline lacks', () => {
    const lacking = committed.filter((entry) => entry.source !== 'sample.ts:LANGUAGE')

    expect(coverageProblems(AFTER, lacking, files)).toEqual(['sample.ts:LANGUAGE: not in the committed baseline'])
  })
})

describe('fill: the placeholders a baseline entry has no argument for', () => {
  const fragment: Entry = { source: 'a.ts:backTo', args: null, text: 'Back to ' }
  const withArgs: Entry = { source: 'a.ts:f', args: ['Ana'], text: 'Hi Ana' }
  const price: Entry = { source: 'a.ts:price', args: ['3'], text: '3 x g' }
  const bundle = { x: { back: 'Back to {{parent}}', hi: 'Hi {{name}}', price: '{{amount}} x {{unitAbbr}}' } }
  const file = (mappings: MappingFile['mappings']): MappingFile[] => [{ file: 'x.json', mappings }]

  test('is parsed with the mapping', () => {
    const parsed = parseMappings('x.json', '{"a.ts:backTo":{"key":"x:back","fill":{"parent":""}}}')

    expect(parsed.mappings['a.ts:backTo']).toEqual({ key: 'x:back', fill: { parent: '' } })
  })

  test.each([
    ['a list', '[]'],
    ['a value that is not a string', '{"parent":3}'],
  ])('is refused when it is %s', (_name, fill) => {
    expect(() => parseMappings('x.json', `{"a.ts:backTo":{"key":"x:back","fill":${fill}}}`)).toThrow('a.ts:backTo fill is not a record of texts')
  })

  test('fills the placeholder, so the fragment equals its baseline text', () => {
    const files = file({ 'a.ts:backTo': { key: 'x:back', fill: { parent: '' } } })

    expect(mappingProblems(files, [fragment], bundle)).toEqual([])
  })

  test('a fragment mapped without its fill cannot be rendered', () => {
    const files = file({ 'a.ts:backTo': { key: 'x:back' } })

    expect(mappingProblems(files, [fragment], bundle)).toEqual(['a.ts:backTo row 0: x:back: no argument for the placeholder parent'])
  })

  test('a fill that renders another text in en', () => {
    const files = file({ 'a.ts:backTo': { key: 'x:back', fill: { parent: 'home' } } })

    expect(mappingProblems(files, [fragment], bundle)).toEqual(['a.ts:backTo row 0: renders another text in en'])
  })

  test('a fill name not in PLACEHOLDERS', () => {
    const files = file({ 'a.ts:backTo': { key: 'x:back', fill: { stranger: '' } } })

    expect(mappingProblems(files, [fragment], bundle)).toEqual(['a.ts:backTo: the fill stranger is not in PLACEHOLDERS'])
  })

  test('a fill on an entry that has args', () => {
    const files = file({ 'a.ts:f': { key: 'x:hi', params: ['name'], fill: { name: 'Ana' } } })

    expect(mappingProblems(files, [withArgs], bundle)).toEqual(['a.ts:f: the fill name is also a param'])
    expect(mappedRows(files, [withArgs]).rows).toEqual([])
  })

  test('on an entry that has args, fills what params does not name', () => {
    const files = file({ 'a.ts:price': { key: 'x:price', params: ['amount'], fill: { unitAbbr: 'g' } } })

    expect(mappedRows(files, [price]).rows.map((row) => row.args)).toEqual([{ amount: '3', unitAbbr: 'g' }])
    expect(mappingProblems(files, [price], bundle)).toEqual([])
  })

  test('on an entry that has args, a fill that renders another text', () => {
    const files = file({ 'a.ts:price': { key: 'x:price', params: ['amount'], fill: { unitAbbr: 'u' } } })

    expect(mappingProblems(files, [price], bundle)).toEqual(['a.ts:price row 0: renders another text in en'])
  })

  test('on an entry that has args, a fill name not in PLACEHOLDERS', () => {
    const files = file({ 'a.ts:price': { key: 'x:price', params: ['amount'], fill: { stranger: 'g' } } })

    expect(mappingProblems(files, [price], bundle)).toEqual(['a.ts:price: the fill stranger is not in PLACEHOLDERS'])
    expect(mappedRows(files, [price]).rows).toEqual([])
  })

  test('on an entry that has args, a fill without params leaves the argument unnamed', () => {
    const files = file({ 'a.ts:price': { key: 'x:price', fill: { unitAbbr: 'g' } } })

    expect(mappingProblems(files, [price], bundle)).toEqual(['a.ts:price row 0: 1 args against 0 params'])
  })

  test('on an entry with empty args, a fill needs no params', () => {
    const noArgs: Entry = { source: 'a.ts:zero', args: [], text: 'Back to ' }
    const files = file({ 'a.ts:zero': { key: 'x:back', fill: { parent: '' } } })

    expect(mappingProblems(files, [noArgs], bundle)).toEqual([])
  })
})

describe('parsing the two forms', () => {
  const parse = (mapping: string) => () => parseMappings('x.json', `{"a.ts:f":${mapping}}`)

  test('reads a rows mapping, with nulls in params and a fill per item', () => {
    const parsed = parseMappings('x.json', '{"a.ts:f":{"rows":[{"key":"x:a","params":[null,"date"]},{"key":"x:b","fill":{"name":""}}]}}')

    expect(parsed.mappings['a.ts:f']).toEqual({ rows: [{ key: 'x:a', params: [null, 'date'] }, { key: 'x:b', fill: { name: '' } }] })
  })

  test('reads trim on the single form', () => {
    expect(parseMappings('x.json', '{"a.ts:f":{"key":"x:a","trim":true}}').mappings['a.ts:f']).toEqual({ key: 'x:a', trim: true })
  })

  test.each([
    ['an unknown field', '{"key":"x:a","Secret words":"x"}', 'x.json: a.ts:f has an unknown field'],
    ['an unknown field beside rows', '{"rows":[{"key":"x:a"}],"params":[]}', 'x.json: a.ts:f has an unknown field'],
    ['an unknown field in an item', '{"rows":[{"key":"x:a"},{"key":"x:b","Secret words":1}]}', 'x.json: a.ts:f item 1 has an unknown field'],
    ['key together with rows', '{"key":"x:a","rows":[{"key":"x:a"}]}', 'x.json: a.ts:f holds both key and rows'],
    ['rows that is empty', '{"rows":[]}', 'x.json: a.ts:f rows is not a list of items'],
    ['rows that is no list', '{"rows":{}}', 'x.json: a.ts:f rows is not a list of items'],
    ['an item with no key', '{"rows":[{"params":[]}]}', 'x.json: a.ts:f item 0 is not {key, params?}'],
    ['an item that is no object', '{"rows":["x:a"]}', 'x.json: a.ts:f item 0 is not {key, params?}'],
    ['item params holding a number', '{"rows":[{"key":"x:a","params":[1]}]}', 'x.json: a.ts:f item 0 params is not a list of names or nulls'],
    ['an item fill that is no record of texts', '{"rows":[{"key":"x:a","fill":{"name":1}}]}', 'x.json: a.ts:f item 0 fill is not a record of texts'],
    ['trim other than true', '{"key":"x:a","trim":false}', 'x.json: a.ts:f trim is not true'],
    ['trim on the rows form', '{"rows":[{"key":"x:a"}],"trim":true}', 'x.json: a.ts:f trim belongs to the single form only'],
    ['trim on an item', '{"rows":[{"key":"x:a","trim":true}]}', 'x.json: a.ts:f item 0 trim belongs to the single form only'],
    ['null in the params of the single form', '{"key":"x:a","params":[null]}', 'x.json: a.ts:f params is not a list of names'],
  ])('refuses %s', (_shape, mapping, message) => {
    expect(parse(mapping)).toThrow(new Error(message))
  })
})

const only = (source: string, mapping: MappingFile['mappings'][string]): MappingFile[] => [{ file: 'x.json', mappings: { [source]: mapping } }]

describe('rows: one item per committed row', () => {
  // expiryLine(isNewBusiness, date): the boolean picks the key and no key places it.
  const expiry: Entry[] = [
    { source: 'a.ts:expiryLine', args: [false, '28/09'], text: 'Renews on 28/09' },
    { source: 'a.ts:expiryLine', args: [true, '28/09'], text: 'Free until 28/09' },
  ]
  // joinBusiness(name): the key without a name is filled with the null argument, as text.
  const join: Entry[] = [
    { source: 'a.ts:joinBusiness', args: ['Rosa Flowers'], text: 'Join Rosa Flowers' },
    { source: 'a.ts:joinBusiness', args: [null], text: 'Join null' },
  ]
  const bundle = { x: { renews: 'Renews on {{date}}', free: 'Free until {{date}}', join: 'Join {{business}}' } }
  const renews = { key: 'x:renews', params: [null, 'date'] }
  const free = { key: 'x:free', params: [null, 'date'] }
  const joined: MappingFile['mappings'][string] = {
    rows: [
      { key: 'x:join', params: ['business'] },
      { key: 'x:join', params: [null], fill: { business: 'null' } },
    ],
  }

  test('a branching text passes with a key per branch', () => {
    expect(mappingProblems(only('a.ts:expiryLine', { rows: [renews, free] }), expiry, bundle)).toEqual([])
  })

  test('two keys swapped are reported row by row', () => {
    expect(mappingProblems(only('a.ts:expiryLine', { rows: [free, renews] }), expiry, bundle)).toEqual([
      'a.ts:expiryLine row 0: renders another text in en',
      'a.ts:expiryLine row 1: renders another text in en',
    ])
  })

  test('a null argument is left unplaced and proved through a fill', () => {
    const files = only('a.ts:joinBusiness', joined)

    expect(mappingProblems(files, join, bundle)).toEqual([])
    expect(mappedRows(files, join).rows.map((row) => row.args)).toEqual([{ business: 'Rosa Flowers' }, { business: 'null' }])
  })

  test('another number of items than of rows is one problem, and the source yields no row', () => {
    const files = only('a.ts:expiryLine', { rows: [renews] })

    expect(mappingProblems(files, expiry, bundle)).toEqual(['a.ts:expiryLine: 1 items against 2 rows'])
    expect(mappedRows(files, expiry).rows).toEqual([])
  })

  test('counts as mapped once for coverage', () => {
    const files = only('a.ts:expiryLine', { rows: [renews, free] })

    expect(coverageProblems({}, expiry, files)).toEqual([])
    expect(coverageProblems({}, expiry, [...files, ...files])).toEqual(['a.ts:expiryLine: mapped 2 times'])
  })

  test.each([
    ['as many args as params', { key: 'x:renews', params: ['date'] }, 'a.ts:expiryLine row 0: 2 args against 1 params'],
    ['a name in PLACEHOLDERS', { key: 'x:renews', params: [null, 'stranger'] }, 'a.ts:expiryLine row 0: the param stranger is not in PLACEHOLDERS'],
    ['a fill name in PLACEHOLDERS', { key: 'x:renews', params: [null, 'date'], fill: { stranger: '' } }, 'a.ts:expiryLine row 0: the fill stranger is not in PLACEHOLDERS'],
    ['a fill name that is no param', { key: 'x:renews', params: [null, 'date'], fill: { date: '' } }, 'a.ts:expiryLine row 0: the fill date is also a param'],
    ['a name once in params', { key: 'x:renews', params: ['date', 'date'] }, 'a.ts:expiryLine row 0: the param date is repeated'],
    ['no boolean placed', { key: 'x:renews', params: ['name', 'date'] }, 'a.ts:expiryLine row 0: argument 0 is not a string or a number'],
  ])('asks of an item %s', (_rule, item, problem) => {
    const files = only('a.ts:expiryLine', { rows: [item, free] })

    expect(mappingProblems(files, expiry, bundle)).toEqual([problem])
    expect(mappedRows(files, expiry).rows.map((row) => row.index)).toEqual([1])
  })
})

describe('rows: a fill holds the unplaced arguments and their separators, never words', () => {
  const promedio: Entry = { source: 'a.ts:n0Promedio12', args: ['12', '$ 11.000', '3,5 g'], text: '12 · average $ 11.000 · 3,5 g' }
  const bundle = { x: { promedio: '{{name}} · average {{amount}}' } }
  const item = { key: 'x:promedio', params: ['name', null, null], fill: { amount: '$ 11.000 · 3,5 g' } }

  /** The problems of one committed row mapped by one item, with a key that is `{{name}}{{amount}}`. */
  const judged = (args: unknown[], params: (string | null)[], amount: string | undefined, text: string): string[] => {
    const entry: Entry = { source: 'a.ts:f', args, text }
    const fill: Record<string, string> = amount === undefined ? {} : { amount }
    return mappingProblems(only('a.ts:f', { rows: [{ key: 'x:f', params, fill }] }), [entry], { x: { f: amount === undefined ? '{{name}}' : '{{name}}{{amount}}' } })
  }

  test('two amounts joined by a separator pass', () => {
    expect(mappingProblems(only(promedio.source, { rows: [item] }), [promedio], bundle)).toEqual([])
  })

  test('the longest argument is matched first', () => {
    expect(judged(['a', '1', '12'], ['name', null, null], ' 12 · 1', 'a 12 · 1')).toEqual([])
  })

  test('a repeated unplaced argument is matched as many times as it occurs', () => {
    expect(judged(['a', '5', '5'], ['name', null, null], ' 5 · 5', 'a 5 · 5')).toEqual([])
    expect(judged(['a', '5', '5'], ['name', null, null], ' 5', 'a 5')).toEqual(['a.ts:f row 0: argument 2 is in no fill'])
  })

  test('a null, a boolean and an empty text left unplaced need no fill', () => {
    expect(judged(['a', null, true, ''], ['name', null, null, null], undefined, 'a')).toEqual([])
  })

  test.each([
    ['a word', ['a', '12'], ['name', null], ' of 12', 'a.ts:f row 0: the fill amount holds more than the unplaced arguments'],
    ['a figure longer than the unplaced 1', ['a', '1'], ['name', null], ' 12', 'a.ts:f row 0: the fill amount holds more than the unplaced arguments'],
    ['an accented letter', ['a', '12'], ['name', null], ' 12 é', 'a.ts:f row 0: the fill amount holds more than the unplaced arguments'],
    ['the text of a boolean', ['a', true], ['name', null], ' true', 'a.ts:f row 0: the fill amount holds more than the unplaced arguments'],
  ])('refuses a fill holding %s', (_what, args, params, amount, problem) => {
    expect(judged(args, params, amount, `a${amount}`)).toEqual([problem])
  })

  test('an unplaced amount missing from the fills is a problem, with a fill or none', () => {
    expect(judged(['a', '$ 5', 7], ['name', null, null], ' $ 5', 'a $ 5')).toEqual(['a.ts:f row 0: argument 2 is in no fill'])
    expect(judged(['a', '$ 5'], ['name', null], undefined, 'a')).toEqual(['a.ts:f row 0: argument 1 is in no fill'])
  })

  test.each([
    ['an object', { total: 1 }],
    ['a list', [['1']]],
    ['the mark of undefined', { $undefined: true }],
  ])('refuses %s left unplaced', (_what, value) => {
    expect(judged(['a', value], ['name', null], undefined, 'a')).toEqual(['a.ts:f row 0: argument 1 cannot be left unplaced'])
  })

  test('an unplaced list counts as its elements, each in a fill, around words the key holds', () => {
    const entry: Entry = { source: 'a.ts:f', args: [[8, 9, 10]], text: '8, 9 or 10' }
    const item = { key: 'x:f', params: [null], fill: { name: '8, 9', amount: '10' } }

    expect(mappingProblems(only('a.ts:f', { rows: [item] }), [entry], { x: { f: '{{name}} or {{amount}}' } })).toEqual([])
  })

  test('an empty list needs no fill, and an empty element neither', () => {
    expect(judged(['a', []], ['name', null], undefined, 'a')).toEqual([])
    expect(judged(['a', ['']], ['name', null], undefined, 'a')).toEqual([])
  })

  test.each([
    ['one element', ['1']],
    ['several elements', ['1', '2']],
  ])('a list of %s in no fill is one problem', (_what, list) => {
    expect(judged(['a', list], ['name', null], undefined, 'a')).toEqual(['a.ts:f row 0: argument 1 is in no fill'])
  })

  test('each occurrence in a list is matched once', () => {
    expect(judged(['a', ['5', 5]], ['name', null], ' 5 · 5', 'a 5 · 5')).toEqual([])
    expect(judged(['a', ['5', 5]], ['name', null], ' 5', 'a 5')).toEqual(['a.ts:f row 0: argument 1 is in no fill'])
  })

  test.each([
    ['a boolean', [true]],
    ['a null', [null]],
    ['an object', ['1', { total: 1 }]],
  ])('refuses a list holding %s left unplaced', (_what, value) => {
    expect(judged(['a', value], ['name', null], undefined, 'a')).toEqual(['a.ts:f row 0: argument 1 cannot be left unplaced'])
  })

  test('the single form is not judged by the rule', () => {
    const entry: Entry = { source: 'a.ts:price', args: ['3'], text: '3 x gram' }
    const files = only('a.ts:price', { key: 'x:price', params: ['amount'], fill: { unitAbbr: 'gram' } })

    expect(mappingProblems(files, [entry], { x: { price: '{{amount}} x {{unitAbbr}}' } })).toEqual([])
  })
})

describe('rows: every name is placed by the key', () => {
  const entry: Entry = { source: 'a.ts:f', args: ['3', 'Ana'], text: '3 g for Ana' }
  const bundle = { x: { f: '3 g for {{name}}', sales_one: '{{count}} sale', sales_other: '{{count}} sales', none_one: 'One sale', none_other: 'Some sales' } }

  test('an inert fill whose figure is literal in the key', () => {
    const files = only('a.ts:f', { rows: [{ key: 'x:f', params: [null, 'name'], fill: { amount: '3' } }] })

    expect(mappingProblems(files, [entry], bundle)).toEqual(['a.ts:f row 0: x:f does not place amount'])
  })

  test('an inert param name', () => {
    const files = only('a.ts:f', { rows: [{ key: 'x:f', params: ['amount', 'name'] }] })

    expect(mappingProblems(files, [entry], bundle)).toEqual(['a.ts:f row 0: x:f does not place amount'])
  })

  test('a numeric count in params whose chosen form omits it passes', () => {
    const counted: Entry = { source: 'a.ts:none', args: [1], text: 'One sale' }

    expect(mappingProblems(only('a.ts:none', { rows: [{ key: 'x:none', params: ['count'] }] }), [counted], bundle)).toEqual([])
  })

  test('a count in a fill is not exempt', () => {
    const noun: Entry = { source: 'a.ts:one', args: null, text: 'One sale' }

    expect(mappingProblems(only('a.ts:one', { rows: [{ key: 'x:none_one', fill: { count: '' } }] }), [noun], bundle)).toEqual([
      'a.ts:one row 0: x:none_one does not place count',
    ])
  })

  test('a key that does not resolve gives only the resolver problem', () => {
    const files = only('a.ts:f', { rows: [{ key: 'x:absent', params: ['amount', 'name'] }] })

    expect(mappingProblems(files, [entry], bundle)).toEqual(['a.ts:f row 0: x:absent: no such key'])
  })
})

describe('rows: a data row echoes its argument and has no key', () => {
  const bundle = { x: { renews: 'Renews on {{date}}' } }
  const echo = (...args: unknown[]): Entry => ({ source: 'a.ts:f', args, text: String(args[0]) })
  const data = { data: true as const }
  const renews = { key: 'x:renews', params: ['date'] }
  const NOT_DATA = 'a.ts:f row 0: a data row has one argument, a text or a list of texts and numbers, and renders it'
  const problemsOf = (entry: Entry): string[] => mappingProblems(only('a.ts:f', { rows: [data] }), [entry], bundle)

  test('is parsed with the mapping', () => {
    expect(parseMappings('x.json', '{"a.ts:f":{"rows":[{"data":true},{"key":"x:a"}]}}').mappings['a.ts:f']).toEqual({ rows: [{ data: true }, { key: 'x:a' }] })
  })

  test.each([
    ['a key beside it', '{"data":true,"key":"x:a"}', 'x.json: a.ts:f item 0 holds data and another field'],
    ['params beside it', '{"data":true,"params":[]}', 'x.json: a.ts:f item 0 holds data and another field'],
    ['a value that is false', '{"data":false}', 'x.json: a.ts:f item 0 data is not true'],
    ['a value that is a text', '{"data":"Rosa"}', 'x.json: a.ts:f item 0 data is not true'],
  ])('is refused with %s', (_what, item, message) => {
    expect(() => parseMappings('x.json', `{"a.ts:f":{"rows":[${item}]}}`)).toThrow(new Error(message))
  })

  test.each([
    ['a text', echo('xx')],
    ['a list of one number', echo([9])],
    ['an empty list', echo([])],
  ])('passes on %s, and is listed apart from the key rows', (_what, entry) => {
    const files = only('a.ts:f', { rows: [data] })

    expect(problemsOf(entry)).toEqual([])
    expect(mappedRows(files, [entry])).toEqual({ rows: [], data: [{ source: 'a.ts:f', index: 0 }], problems: [] })
  })

  test.each([
    ['a list rendered with words', { source: 'a.ts:f', args: [[8, 9]], text: '8 or 9' }],
    ['another text than the argument', { source: 'a.ts:f', args: ['xx'], text: 'yy' }],
    ['a number', echo(9)],
    ['null', echo(null)],
    ['a list holding a list', echo([[9]])],
    ['two arguments', echo('xx', 'xx')],
    ['no args', { source: 'a.ts:f', args: null, text: '' }],
  ])('refuses %s', (_what, entry) => {
    expect(problemsOf(entry)).toEqual([NOT_DATA])
    expect(mappedRows(only('a.ts:f', { rows: [data] }), [entry]).data).toEqual([])
  })

  const mixed: Entry[] = [echo('Rosa'), { source: 'a.ts:f', args: ['28/09'], text: 'Renews on 28/09' }]

  test('mixed with key items, each passes by its own rule', () => {
    const files = only('a.ts:f', { rows: [data, renews] })

    expect(mappingProblems(files, mixed, bundle)).toEqual([])
    expect(mappedRows(files, mixed).rows.map((row) => row.index)).toEqual([1])
  })

  const reworded: Entry[] = [echo('Rosa'), { source: 'a.ts:f', args: ['28/09'], text: 'Ends on 28/09' }]

  test.each([
    ['a wrong number of items', mixed, [data], 'a.ts:f: 1 items against 2 rows'],
    ['an unknown key', mixed, [data, { key: 'x:absent', params: ['date'] }], 'a.ts:f row 1: x:absent: no such key'],
    ['a differing text', reworded, [data, renews], 'a.ts:f row 1: renders another text in en'],
  ])('mixed with key items, reports %s', (_what, entries, rows, problem) => {
    expect(mappingProblems(only('a.ts:f', { rows }), entries, bundle)).toEqual([problem])
  })
})

describe('trim: a noun recorded without its count', () => {
  const noun: Entry = { source: 'a.ts:salesNoun', args: null, text: 'sale' }
  const bundle = { x: { sales_one: '{{count}} sale', sales_other: '{{count}} sales', hi: 'Hi {{name}} ' } }
  const mapping = { key: 'x:sales_one', fill: { count: '' }, trim: true as const }

  test('passes when mapped to the form key with an empty count', () => {
    expect(mappingProblems(only(noun.source, mapping), [noun], bundle)).toEqual([])
  })

  test('without trim renders another text', () => {
    const files = only(noun.source, { key: 'x:sales_one', fill: { count: '' } })

    expect(mappingProblems(files, [noun], bundle)).toEqual(['a.ts:salesNoun row 0: renders another text in en'])
  })

  test('mapped to the plural base it is a problem', () => {
    expect(mappingProblems(only(noun.source, { ...mapping, key: 'x:sales' }), [noun], bundle)).toEqual(['a.ts:salesNoun row 0: x:sales: no such key'])
  })

  test.each([
    ['args', ['Ana']],
    ['empty args', []],
  ])('is a problem on a source with %s', (_what, args) => {
    const entry: Entry = { source: 'a.ts:hi', args, text: 'Hi Ana' }
    const files = only('a.ts:hi', { key: 'x:hi', trim: true })

    expect(mappingProblems(files, [entry], bundle)).toEqual(['a.ts:hi: trim on a key with args'])
    expect(mappedRows(files, [entry]).rows).toEqual([])
  })
})
