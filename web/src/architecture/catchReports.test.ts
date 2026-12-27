/** The catch rule is fed input it must reject, and input it must accept. */

import { describe, expect, test } from 'vitest'
import { type CatchLists, compareCatches, findUnreportedCatches } from './catchReports'

const PATH = '/src/screens/Fixture.tsx'
const IMPORT = "import { reportUnexpected } from '../errorReports/report'\n"

/** How many catches of `source`, read as the file `path`, break the rule. */
function offenders(source: string, path = PATH): number {
  return findUnreportedCatches([{ path, content: source }])[path]?.length ?? 0
}

const inTry = (clause: string): string => `${IMPORT}function f() { try { g() } ${clause} }`
const inCatch = (body: string): string => inTry(`catch (caught) { ${body} }`)
const onPromise = (handler: string): string => `${IMPORT}g().catch(${handler})`

describe('a catch that passes', () => {
  test.each([
    ['reports first', inTry('catch (caught) { reportUnexpected(caught); show() }')],
    ['reports first, then returns early', inTry('catch (caught) { reportUnexpected(caught); if (x) return; show() }')],
    ['reports a .catch( parameter of another name', onPromise('(error) => { reportUnexpected(error) }')],
    ['reports in an inline function expression', onPromise('function (caught) { reportUnexpected(caught) }')],
    ['imports the sender with its extension', inTry('catch (caught) { reportUnexpected(caught) }').replace("report'", "report.ts'")],
    ['throws', inTry('catch (caught) { throw caught }')],
    ['resets, then throws', inTry('catch (caught) { pending = null; throw caught }')],
    ['has no binding and throws', inTry('catch { throw new Error() }')],
    ['throws in a .catch( with no parameter', onPromise('() => { throw new Error() }')],
    ['returns inside a nested function, then throws', inTry('catch (caught) { list.map((x) => { return x }); throw caught }')],
  ])('%s', (_name, source) => {
    expect(offenders(source)).toBe(0)
  })
})

describe('a catch that offends', () => {
  const silent = 'catch (caught) { reportUnexpected(caught) }'
  test.each([
    ['is empty', inTry('catch (caught) {}')],
    ['is silent', inTry('catch (caught) { show() }')],
    ['has no binding', inTry('catch { reportUnexpected(caught) }')],
    ['destructures its parameter', inTry('catch ({ message }) { reportUnexpected(message) }')],
    ['takes a rest parameter', onPromise('(...caught) => { reportUnexpected(caught) }')],
    ['reports second', inTry('catch (caught) { show(); reportUnexpected(caught) }')],
    ['reports something else', inTry('catch (caught) { reportUnexpected(other) }')],
    ['reports with a second argument', inTry('catch (caught) { reportUnexpected(caught, other) }')],
    ['only uses what the report returns', inTry('catch (caught) { void reportUnexpected(caught) }')],
    ['calls a local stub', `function reportUnexpected(x) {}\nfunction f() { try { g() } ${silent} }`],
    ['imports the name from another module', inTry(silent).replace('../errorReports/report', '../errorReports/other')],
    ['imports the name from a package', inTry(silent).replace('../errorReports/report', 'errorReports/report')],
    ['aliases another export to the name', inTry(silent).replace('{ reportUnexpected }', '{ other as reportUnexpected }')],
    ['aliases the sender', inTry(silent).replace('{ reportUnexpected }', '{ reportUnexpected as reportUnexpected }')],
    ['imports only the type', inTry(silent).replace('import {', 'import type {')],
    ['imports the name as a type', inTry(silent).replace('{ reportUnexpected }', '{ type reportUnexpected }')],
    ['returns early before the last throw', inTry('catch (caught) { if (x) return null; throw caught }')],
    ['throws only sometimes', inTry('catch (caught) { if (x) throw caught; show() }')],
    ['breaks in an inner loop before the throw', inCatch('for (;;) { break } throw caught')],
    ['continues an outer loop before the throw', `${IMPORT}function f() { out: for (;;) { try { g() } catch (caught) { if (x) continue out; throw caught } } }`],
    ['names its .catch( handler', onPromise('handle')],
    ['has a generator .catch( handler, whose body never runs', onPromise('function* (caught) { reportUnexpected(caught) }')],
    ['has a .catch( expression body', onPromise('(caught) => reportUnexpected(caught)')],
    ['has no .catch( handler', onPromise('')],
    ['is an optional .catch( that says nothing', `${IMPORT}g()?.catch(() => {})`],
  ])('%s', (_name, source) => {
    expect(offenders(source)).toBe(1)
  })

  test('is counted once per catch, with its line', () => {
    const source = `${IMPORT}try { g() } catch {}\ng()\n  .catch(() => {})`
    expect(findUnreportedCatches([{ path: PATH, content: source }])).toEqual({ [PATH]: [2, 4] })
  })

  test('is judged from the folder of its own file', () => {
    const source = inTry(silent).replace('../errorReports/report', '../../errorReports/report')
    expect(offenders(source, '/src/screens/expenses/Fixture.tsx')).toBe(0)
    expect(offenders(source)).toBe(1)
  })
})

const WAYS_OUT = 'Report the error (`reportUnexpected` first, or rethrow), or correct the list.'

describe('the lists', () => {
  const found = {
    '/src/screens/Pending.tsx': [3, 9],
    '/src/theme.ts': [4],
    '/src/design/copy.ts': [1, 2],
    '/src/screens/Clean.tsx': [],
  }
  const pending = { '/src/screens/Pending.tsx': 2 }
  const lists: CatchLists = {
    exemptFiles: { '/src/theme.ts': { count: 1, reason: 'a probe' } },
    exemptDirectories: { '/src/design/': 'tooling' },
    pending: [pending],
  }

  test('accept a tree they describe exactly', () => {
    expect(compareCatches(found, lists)).toEqual([])
  })

  test.each<[string, Partial<CatchLists>, string]>([
    [
      'more catches than a pending entry states',
      { pending: [{ '/src/screens/Pending.tsx': 1 }] },
      '/src/screens/Pending.tsx: expected 1 offending catches, found 2 (lines 3, 9)',
    ],
    [
      'fewer catches than a pending entry states',
      { pending: [{ '/src/screens/Pending.tsx': 3 }] },
      '/src/screens/Pending.tsx: expected 3 offending catches, found 2 (lines 3, 9)',
    ],
    [
      'more catches than an exemption states',
      { exemptFiles: { '/src/theme.ts': { count: 0, reason: 'a probe' } } },
      '/src/theme.ts: expected 0 offending catches, found 1 (lines 4)',
    ],
    [
      'fewer catches than an exemption states',
      { exemptFiles: { '/src/theme.ts': { count: 2, reason: 'a probe' } } },
      '/src/theme.ts: expected 2 offending catches, found 1 (lines 4)',
    ],
    ['a file in two pending areas', { pending: [pending, pending] }, '/src/screens/Pending.tsx: is listed more than once'],
    ['a file both exempt and pending', { pending: [pending, { '/src/theme.ts': 1 }] }, '/src/theme.ts: is listed more than once'],
    [
      'a pending file inside an exempt directory',
      { pending: [pending, { '/src/design/copy.ts': 2 }] },
      '/src/design/copy.ts: is listed more than once',
    ],
    [
      'a listed path the scan does not hold',
      { pending: [pending, { '/src/screens/Gone.tsx': 1 }] },
      '/src/screens/Gone.tsx: is listed but was not scanned',
    ],
    [
      'an exempt directory with no scanned file',
      { exemptDirectories: { '/src/design/': 'tooling', '/src/gone/': 'tooling' } },
      '/src/gone/: is exempt but holds no scanned file',
    ],
    [
      'a file exemption without a reason',
      { exemptFiles: { '/src/theme.ts': { count: 1, reason: ' ' } } },
      '/src/theme.ts: is exempt without a reason',
    ],
    ['a directory exemption without a reason', { exemptDirectories: { '/src/design/': '' } }, '/src/design/: is exempt without a reason'],
  ])('reject %s', (_name, change, failure) => {
    const failures = compareCatches(found, { ...lists, ...change })

    expect(failures[0]).toContain(failure)
    expect(failures.filter((line) => !line.endsWith(WAYS_OUT))).toEqual([])
  })

  test('name the file, both counts and the two ways out for an unlisted file', () => {
    expect(compareCatches(found, { ...lists, pending: [] })).toEqual([
      `/src/screens/Pending.tsx: expected 0 offending catches, found 2 (lines 3, 9). ${WAYS_OUT}`,
    ])
  })
})
