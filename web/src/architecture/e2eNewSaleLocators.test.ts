// @vitest-environment node
/** `findNewSaleNames`: what the New sale rule flags in a spec source, and what it lets pass. */

import { describe, expect, it } from 'vitest'
import { findNewSaleNames, isExemptFromNewSaleRule } from './e2eNewSaleLocators'

describe('findNewSaleNames', () => {
  it.each([
    ["await page.getByRole('button', { name: 'Save sale' }).click()", 'Save sale'],
    ["page.getByRole('alertdialog', { name: 'Discard the sale?' })", 'Discard the sale?'],
    ["page.getByRole('link', { name: 'New sale to Lucía' })", 'New sale to'],
    ['page.getByRole(\'link\', { name: `New sale to ${name}` })', 'New sale to'],
    ["page.getByLabel('Line 1 grams', { exact: true })", 'Line 1 grams'],
    ["page.getByLabel('Line 12 special price', { exact: true })", 'Line 12 special price'],
    ["page.getByRole('dialog', { name: 'Line 2 product options' })", 'Line 2 product'],
    ["page.getByRole('button', { name: 'Line 3: Jazmín' })", 'Line 3:'],
    ['page.getByRole(`button`, { name: `Line 3 gift` })', 'Line 3 gift'],
  ])('flags %s', (source, name) => {
    expect(findNewSaleNames(source).map((one) => one.name)).toEqual([name])
  })

  it('reports the line of the literal', () => {
    expect(findNewSaleNames("const a = 1\n\nawait page.getByText('Save sale')")).toEqual([
      { line: 3, name: 'Save sale' },
    ])
  })

  it.each([
    ["// the Save sale button\nawait page.goto('/sales')"],
    ["/* Discard the sale? is asked */ const a = 1"],
    ["/** Line 1 grams and New sale to Ana, in prose */ const a = 1"],
    ["await saveSale(page)"],
    ["page.getByRole('button', { name: 'Save' })"],
    ["page.getByRole('link', { name: 'New sale', exact: true })"],
    ["page.getByRole('button', { name: 'Line product' })"],
    ["page.getByRole('button', { name: /^Line 1 product/ })"],
    // Only the literal text is read: a name assembled from a substitution is not seen.
    ['page.getByRole(\'switch\', { name: `Line ${n} gift` })'],
  ])('lets pass %s', (source) => {
    expect(findNewSaleNames(source)).toEqual([])
  })
})

describe('isExemptFromNewSaleRule', () => {
  it.each(['helpers/sale.ts', 'mobile.spec.ts', 'mobile/collectChrome.ts', 'mobile/walk/x.ts'])('exempts %s', (file) => {
    expect(isExemptFromNewSaleRule(file)).toBe(true)
  })

  it.each(['sales.spec.ts', 'helpers/chrome.ts', 'mobileX.spec.ts', 'confirmLayer.spec.ts', 'helpers/sale.spec.ts'])(
    'does not exempt %s',
    (file) => {
      expect(isExemptFromNewSaleRule(file)).toBe(false)
    },
  )
})
