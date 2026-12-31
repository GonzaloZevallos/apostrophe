/**
 * The keyed copy-limit check over the real folders: every module of `src/copy/` that exports
 * `NAMESPACE` is checked against every real language folder on disk. The counts expected come
 * from `readdirSync` listings (the module files read as text, the locale folders), never from
 * the glob or loader under test; a folder with nothing keyed yet counts zero on both sides.
 * The modules of `src/copy/keyedLimits/` are keyed only, and all of them are checked.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { EMPTY_STATE_KEYS, EMPTY_STATE_LIMITS } from '../../src/copy/emptyStates.ts'
import { copyProblems, LIMITS, type CopyModule, type Locales } from '../../src/copy/limits.ts'
import { resolveKey } from '../../src/i18n/resolve.ts'
import { loadBundle, LOCALES_ROOT } from './loadBundle.ts'

const COPY = join(import.meta.dirname, '../../src/copy')

const found = import.meta.glob<CopyModule>(
  ['../../src/copy/*.ts', '!../../src/copy/limits.ts', '!../../src/copy/emptyStates.ts', '!../../src/copy/baselineArgs.ts', '!../../src/copy/*.test.ts'],
  { eager: true },
)

const KEYED_LIMITS = join(COPY, 'keyedLimits')

const keyedLimits = import.meta.glob<CopyModule>(['../../src/copy/keyedLimits/*.ts', '!../../src/copy/keyedLimits/*.test.ts'], { eager: true })

/** The violations of the `keyedLimits` modules: those of `copyProblems`, and what only this folder
 * asks: every file listed on disk is loaded, and each module is keyed, into a namespace of `en`. */
function keyedLimitsProblems(modules: Readonly<Record<string, CopyModule>>, listed: readonly string[], locales: Locales): string[] {
  const loaded = new Set(Object.keys(modules).map((path) => basename(path)))
  const problems = listed.filter((name) => !loaded.has(name)).map((name) => `${name}: listed on disk and not loaded`)
  for (const [path, mod] of Object.entries(modules)) {
    problems.push(...copyProblems(path, mod, locales))
    if (typeof mod.NAMESPACE !== 'string') problems.push(`${path}: NAMESPACE is not exported`)
    else if (locales['en']?.[mod.NAMESPACE] === undefined) problems.push(`${path}: en holds no namespace ${mod.NAMESPACE}`)
    if (mod.LIMITED_COPY?.some((entry) => !('key' in entry))) problems.push(`${path}: LIMITED_COPY holds a text where only keys are allowed`)
  }
  return [...new Set(problems)]
}

/** The empty-state keys as a keyed copy module, so the one checker of `copyProblems` measures them. */
const emptyStates: CopyModule = {
  NAMESPACE: 'emptyStates',
  LIMITED_COPY: Object.entries(EMPTY_STATE_KEYS).map(([name, key]) => ({ kind: EMPTY_STATE_LIMITS[name as keyof typeof EMPTY_STATE_LIMITS], key })),
  LONG_REFUSALS: [],
}

describe('the empty-state keys', () => {
  const en = loadBundle('en')

  test('are nineteen, each with a limit kind, and the nobodyOwes key is one key', () => {
    expect(Object.keys(EMPTY_STATE_KEYS)).toHaveLength(19)
    expect(Object.keys(EMPTY_STATE_LIMITS).sort()).toEqual(Object.keys(EMPTY_STATE_KEYS).sort())
    expect(EMPTY_STATE_KEYS.nobodyOwes).toBe('emptyStates:nobodyOwes')
    expect(new Set(Object.values(EMPTY_STATE_KEYS)).size).toBe(19)
  })

  test('salesUnpaid resolves to its English line', () => {
    expect(resolveKey(en, EMPTY_STATE_KEYS.salesUnpaid)).toBe(
      'No sales are waiting for payment in this period.',
    )
  })

  test('fit their limit in the en bundle, and the test locale never judges a limit', () => {
    expect(copyProblems('emptyStates', emptyStates, { en })).toEqual([])
    expect(copyProblems('emptyStates', emptyStates, { en, 'en-XA': loadBundle('en-XA') })).toEqual([])
  })

  test('a title over its limit in en is refused, and a key absent from en too', () => {
    const long = { ...en, emptyStates: { ...(en['emptyStates'] as Record<string, string>), stockTitle: 'x'.repeat(LIMITS.emptyTitle + 1) } }
    const without = { ...en, emptyStates: {} }

    expect(copyProblems('emptyStates', emptyStates, { en: long })).toEqual([
      `emptyStates: emptyStates:stockTitle (en) is a emptyTitle over ${LIMITS.emptyTitle} characters`,
    ])
    expect(copyProblems('emptyStates', emptyStates, { en: without }).some((problem) => problem.includes('is absent from en'))).toBe(true)
  })
})

describe('the keyed copy modules and the real language folders', () => {
  const tags = existsSync(LOCALES_ROOT) ? readdirSync(LOCALES_ROOT, { withFileTypes: true }).filter((item) => item.isDirectory()).map((item) => item.name) : []
  const locales = Object.fromEntries(tags.map((tag) => [tag, loadBundle(tag)]))

  test('every language folder on disk is loaded', () => {
    expect(Object.keys(locales).sort()).toEqual([...tags].sort())
  })

  test('every module of keyedLimits is checked, with no problem', () => {
    const listed = existsSync(KEYED_LIMITS) ? readdirSync(KEYED_LIMITS).filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts')) : []

    expect(Object.keys(keyedLimits)).toHaveLength(listed.length)
    expect(keyedLimitsProblems(keyedLimits, listed, locales)).toEqual([])
  })

  test('every module that exports NAMESPACE is checked, with no problem', () => {
    const keyed = Object.entries(found).filter(([, mod]) => typeof mod.NAMESPACE === 'string')
    const listed = readdirSync(COPY).filter(
      (name) => name.endsWith('.ts') && !name.endsWith('.test.ts') && /^export const NAMESPACE\b/m.test(readFileSync(join(COPY, name), 'utf8')),
    )

    expect(keyed).toHaveLength(listed.length)
    expect(keyed.flatMap(([path, mod]) => copyProblems(path, mod, locales))).toEqual([])
  })
})

describe('the check of the keyedLimits modules', () => {
  const long = 'x'.repeat(LIMITS.notice + 1)
  const locales: Locales = { en: { demo: { title: 'Short', refusal: long } } }
  const sound: CopyModule = { NAMESPACE: 'demo', LIMITED_COPY: [{ kind: 'emptyTitle', key: 'demo:title' }], LONG_REFUSALS: ['demo:refusal'] }
  const problemsOf = (mod: CopyModule, en: Locales = locales): string[] => keyedLimitsProblems({ 'k/a.ts': mod }, ['a.ts'], en)

  test('passes a sound module, an empty LIMITED_COPY, and a folder with no module', () => {
    expect(problemsOf(sound)).toEqual([])
    expect(problemsOf({ ...sound, LIMITED_COPY: [] })).toEqual([])
    expect(keyedLimitsProblems({}, [], locales)).toEqual([])
  })

  test('reports a listed file the glob missed', () => {
    expect(keyedLimitsProblems({ 'k/a.ts': sound }, ['a.ts', 'b.ts'], locales)).toEqual(['b.ts: listed on disk and not loaded'])
  })

  test('reports a module with no NAMESPACE', () => {
    expect(problemsOf({ LIMITED_COPY: [], LONG_REFUSALS: [] })).toEqual(['k/a.ts: NAMESPACE is not exported'])
  })

  test('reports a text entry in LIMITED_COPY', () => {
    expect(problemsOf({ ...sound, LIMITED_COPY: [{ kind: 'help', text: 'Short' }] })).toEqual(['k/a.ts: LIMITED_COPY holds a text where only keys are allowed'])
  })

  test('reports a NAMESPACE that en does not hold', () => {
    expect(problemsOf({ NAMESPACE: 'absent', LIMITED_COPY: [], LONG_REFUSALS: [] })).toEqual(['k/a.ts: en holds no namespace absent'])
  })

  test('reports a text over its limit', () => {
    const en = { en: { demo: { title: 'x'.repeat(LIMITS.emptyTitle + 1), refusal: long } } }

    expect(problemsOf(sound, en)).toEqual([`k/a.ts: demo:title (en) is a emptyTitle over ${LIMITS.emptyTitle} characters`])
  })

  test('reports a LONG_REFUSALS key that en does not hold', () => {
    expect(problemsOf({ ...sound, LONG_REFUSALS: ['demo:refusal', 'demo:gone'] })).toEqual(['k/a.ts: LONG_REFUSALS lists demo:gone, which en does not hold'])
  })
})
