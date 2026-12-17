// @vitest-environment node
/**
 * The Stock entry quantity rule (GH-1635, D-69509906): every e2e locator for the quantity goes
 * through `stockEntryQuantity(page, product)` (`web/e2e/helpers/stockEntryQuantity.ts`), so the
 * form's label is spelled in one file. This guard reads every `web/e2e/**\/*.ts(x)` as raw text and
 * fails on the word "Grams" anywhere else, numbered or not (the Withdrawal lines went to
 * `fillWithdrawalQuantity` in GH-1615, so no numbered label is left to allow).
 * It is case-sensitive on purpose: lowercase identifiers such as `entry.grams` stay allowed.
 */

import { readdirSync, readFileSync } from 'node:fs'
import * as path from 'node:path'
import { describe, expect, it } from 'vitest'

// Vitest runs with `web/` as its root (`npm --prefix web test`).
const E2E_DIR = path.join(process.cwd(), 'e2e')
const HELPER = path.join('helpers', 'stockEntryQuantity.ts')

/** The word "Grams", with or without a number after it. */
const GRAMS_WORD = /\bGrams\b/

/** The 1-based lines of `source` that spell the Grams label. */
export function findGramsLabels(source: string): number[] {
  const lines: number[] = []
  source.split('\n').forEach((line, index) => {
    if (GRAMS_WORD.test(line)) lines.push(index + 1)
  })
  return lines
}

function tsFilesUnder(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name)
    if (entry.isDirectory()) return tsFilesUnder(full)
    return /\.tsx?$/.test(entry.name) ? [full] : []
  })
}

describe('the Stock entry quantity rule', () => {
  it.each([
    ["getByLabel('Grams', { exact: true })"],
    ['getByLabel("Grams", { exact: true })'],
    ['getByLabel(/^Grams/)'],
    ["getByRole('textbox', { name: 'Grams' })"],
    ["const L = 'Grams'"],
    [`getByLabel('Grams ${1}', { exact: true })`],
    [`getByLabel('Grams ${2}', { exact: true })`],
  ])('rejects %s', (source) => {
    expect(findGramsLabels(source)).toEqual([1])
  })

  it.each([
    ['await fill(entry.grams)'],
    ["fillWithdrawalQuantity(page, 1, '5')"],
  ])('accepts %s', (source) => {
    expect(findGramsLabels(source)).toEqual([])
  })

  it('reports the line of each hit', () => {
    expect(findGramsLabels("a\nb('Grams')\nc\nd('Grams')\ne('Grams')")).toEqual([2, 4, 5])
  })

  it('finds no Grams label in web/e2e outside the helper', () => {
    const hits = tsFilesUnder(E2E_DIR)
      .map((file) => path.relative(E2E_DIR, file))
      .filter((file) => file !== HELPER)
      .flatMap((file) =>
        findGramsLabels(readFileSync(path.join(E2E_DIR, file), 'utf-8')).map((line) => `${file}:${line}`),
      )
    expect(hits).toEqual([])
  })
})
