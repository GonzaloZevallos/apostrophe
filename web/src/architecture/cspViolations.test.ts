// @vitest-environment node
/**
 * The e2e run's Content-Security-Policy gate (`e2e/cspViolations.ts`): where the run records
 * violations, what a record may hold, and the two judges that fail on one. Run over a
 * throwaway directory; nothing here spawns Playwright.
 */

import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import * as path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  appendViolations,
  failOnViolations,
  judgeViolations,
  readViolations,
  recorded,
  violationsFile,
  type Violation,
} from '../../e2e/cspViolations'

const INLINE: Violation = { directive: 'style-src-elem', blocked: 'inline', source: '/assets/app-1a2b.js', line: 3 }
const IMAGE: Violation = { directive: 'img-src', blocked: 'data', source: 'other', line: 0, test: 'a spec' }

const PAGE = 'http://127.0.0.1:5000/invitations/SECRET-TOKEN'

let outputDir = ''

beforeEach(() => {
  outputDir = mkdtempSync(path.join(tmpdir(), 'csp-'))
})

afterEach(() => {
  rmSync(outputDir, { recursive: true, force: true })
})

describe('the violation record of a run', () => {
  it('is one file of the output directory', () => {
    expect(violationsFile(outputDir)).toBe(path.join(outputDir, 'csp-violations.jsonl'))
  })

  it('keeps every entry appended to it, in a directory that does not exist yet too', () => {
    const file = violationsFile(path.join(outputDir, 'not-yet'))

    appendViolations(file, [INLINE])
    appendViolations(file, [IMAGE])

    expect(readViolations(file)).toEqual([INLINE, IMAGE])
  })

  it('passes a run that recorded nothing', () => {
    const file = violationsFile(outputDir)
    appendViolations(file, [])

    expect(readViolations(file)).toEqual([])
    expect(() => judgeViolations(file)).not.toThrow()
  })

  it('fails a run that recorded a violation, naming it', () => {
    const file = violationsFile(outputDir)
    appendViolations(file, [IMAGE])

    expect(() => judgeViolations(file)).toThrow(
      `The Content-Security-Policy was violated during this run:\n${JSON.stringify(IMAGE)}`,
    )
  })
})

describe('the gate of one test', () => {
  it('passes a test that violated nothing and records nothing', () => {
    const file = violationsFile(outputDir)

    expect(() => failOnViolations(file, [], 'a spec')).not.toThrow()
    expect(readViolations(file)).toEqual([])
  })

  it('records what a test violated and then fails it', () => {
    const file = violationsFile(outputDir)

    expect(() => failOnViolations(file, [INLINE], 'a spec')).toThrow(
      'The Content-Security-Policy was violated during this test:',
    )
    expect(readViolations(file)).toEqual([{ ...INLINE, test: 'a spec' }])
  })
})

describe('what a violation record holds', () => {
  const report = { directive: 'img-src', blockedURI: PAGE, sourceFile: PAGE, lineNumber: 7 }

  it('never holds the address of the page, given as the blocked address or the source file', () => {
    const entry = recorded(report)

    expect(entry).toEqual({ directive: 'img-src', blocked: 'http://127.0.0.1:5000', source: 'other', line: 7 })
    const file = violationsFile(outputDir)
    appendViolations(file, [entry])
    expect(readFileSync(file, 'utf-8')).not.toContain('SECRET-TOKEN')
  })

  it('keeps the path of a built asset alone, never its query', () => {
    const entry = recorded({ ...report, sourceFile: 'http://127.0.0.1:5000/assets/index-A_b.9.js?t=SECRET-TOKEN' })

    expect(entry.source).toBe('/assets/index-A_b.9.js')
  })

  it.each([
    ['http://127.0.0.1:5000/assets/SECRET-TOKEN', 'other'],
    ['http://127.0.0.1:5000/assets/x.js/SECRET-TOKEN', 'other'],
    ['', 'other'],
    ['data', 'other'],
  ])('writes a fixed word for a source that is no built asset: %s', (sourceFile, source) => {
    expect(recorded({ ...report, sourceFile }).source).toBe(source)
  })

  it.each([
    ['inline', 'inline'],
    ['data', 'data'],
    ['data:image/png;base64,SECRET', 'data:'],
    ['blob:http://127.0.0.1:5000/SECRET-TOKEN', 'blob:'],
    ['https://elsewhere.example/a/b?c=1', 'https://elsewhere.example'],
    ['/invitations/SECRET-TOKEN', 'other'],
  ])('reduces the blocked address %s to %s', (blockedURI, blocked) => {
    expect(recorded({ ...report, blockedURI }).blocked).toBe(blocked)
  })
})
