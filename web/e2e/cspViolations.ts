/**
 * The Content-Security-Policy gate of the e2e run (the ADR 20261224 on the browser
 * protections). A listener in every context reports each violation to this worker's sink;
 * the fixtures (`fixtures.ts`) write it to one file of the run, and `cspTeardown.ts` fails
 * the run on whatever the file holds, so a retry that passes clears nothing.
 *
 * No record holds the page's address: invitation and reset tokens travel in paths.
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import * as path from 'node:path'
import type { BrowserContext } from '@playwright/test'

/** What a page reports, before anything of it is dropped. */
export interface PageViolation {
  directive: string
  blockedURI: string
  sourceFile: string
  lineNumber: number
}

export interface Violation {
  directive: string
  /** The blocked origin, scheme or keyword (`inline`, `eval`). */
  blocked: string
  /** The path of a built asset, or `other`. */
  source: string
  line: number
  test?: string
}

declare global {
  interface Window {
    reportCspViolation: (violation: PageViolation) => Promise<void>
  }
}

const OTHER = 'other'
const BUILT_ASSET = /^\/assets\/[\w.-]+\.(js|css)$/

function blockedOf(address: string): string {
  const url = URL.parse(address)
  if (url === null) return /^[a-z-]+$/.test(address) ? address : OTHER
  return url.protocol === 'http:' || url.protocol === 'https:' ? url.origin : url.protocol
}

export function recorded(report: PageViolation): Violation {
  const pathname = URL.parse(report.sourceFile)?.pathname ?? ''
  return {
    directive: report.directive,
    blocked: blockedOf(report.blockedURI),
    source: BUILT_ASSET.test(pathname) ? pathname : OTHER,
    line: report.lineNumber,
  }
}

/** The run's one record, for the fixtures that write it and the teardown that judges it. */
export function violationsFile(outputDir: string): string {
  return path.join(outputDir, 'csp-violations.jsonl')
}

export function appendViolations(file: string, violations: Violation[]): void {
  if (violations.length === 0) return
  mkdirSync(path.dirname(file), { recursive: true })
  appendFileSync(file, violations.map((violation) => `${JSON.stringify(violation)}\n`).join(''))
}

export function readViolations(file: string): Violation[] {
  if (!existsSync(file)) return []
  return readFileSync(file, 'utf-8')
    .split('\n')
    .filter((line) => line !== '')
    .map((line) => JSON.parse(line) as Violation)
}

function violated(during: string, violations: Violation[]): Error {
  const lines = violations.map((violation) => JSON.stringify(violation))
  return new Error([`The Content-Security-Policy was violated during this ${during}:`, ...lines].join('\n'))
}

/** Records what one test found and then fails it. */
export function failOnViolations(file: string, found: Violation[], test: string): void {
  if (found.length === 0) return
  const titled = found.map((violation) => ({ ...violation, test }))
  appendViolations(file, titled)
  throw violated('test', titled)
}

export function judgeViolations(file: string): void {
  const found = readViolations(file)
  if (found.length > 0) throw violated('run', found)
}

// This worker's violations not yet written. Module state: `withToastRecorder` has no
// fixture to hold it.
const sink: Violation[] = []

export function drainViolations(): Violation[] {
  return sink.splice(0)
}

/** Removes and returns one violation the sink holds, for the spec that provoked it. */
export function takeViolation(matches: (violation: Violation) => boolean): Violation | undefined {
  const index = sink.findIndex(matches)
  return index === -1 ? undefined : sink.splice(index, 1)[0]
}

/** In the page, before any of its scripts. */
function listenForViolations(): void {
  document.addEventListener(
    'securitypolicyviolation',
    (event) => {
      void window.reportCspViolation({
        directive: event.effectiveDirective,
        blockedURI: event.blockedURI,
        sourceFile: event.sourceFile,
        lineNumber: event.lineNumber,
      })
    },
    true,
  )
}

export async function installViolationGate(context: BrowserContext): Promise<void> {
  await context.exposeBinding('reportCspViolation', (_source, report: PageViolation) => {
    sink.push(recorded(report))
  })
  await context.addInitScript(listenForViolations)
}
