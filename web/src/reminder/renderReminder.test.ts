import { describe, expect, test } from 'vitest'
import type { StillOwingLine } from '../api/payments.ts'
import { renderReminder } from './renderReminder.ts'

const EURO = { symbol: '€', decimals: 2 }

describe('renderReminder', () => {
  test('writes the message in the Money format of the business', () => {
    const lines: StillOwingLine[] = [{ sale_number: 12, date: '2026-11-03', remaining: 30.5 }]
    expect(
      renderReminder({ customerName: 'Ana', balance: 30.5, lines, businessName: 'Green Shop', moneyFormat: EURO }),
    ).toBe(
      [
        'Hi Ana, this is Green Shop. Your balance is € 30,50.',
        'Sales with an amount still to pay:',
        'Sale #12 · 03/11 · € 30,50',
        'Thank you.',
      ].join('\n'),
    )
  })

  test('keeps the lines in the order given', () => {
    const lines: StillOwingLine[] = [
      { sale_number: 15, date: '2026-11-20', remaining: 20 },
      { sale_number: 12, date: '2026-11-03', remaining: 10.5 },
      { sale_number: 20, date: '2026-12-09', remaining: 1000 },
    ]
    expect(
      renderReminder({ customerName: 'Ana', balance: 1030.5, lines, businessName: 'Shop', moneyFormat: EURO }),
    ).toBe(
      [
        'Hi Ana, this is Shop. Your balance is € 1.030,50.',
        'Sales with an amount still to pay:',
        'Sale #15 · 20/11 · € 20,00',
        'Sale #12 · 03/11 · € 10,50',
        'Sale #20 · 09/12 · € 1.000,00',
        'Thank you.',
      ].join('\n'),
    )
  })

  test('puts the names in exactly as stored', () => {
    const lines: StillOwingLine[] = [{ sale_number: 1, date: '2026-11-03', remaining: 5 }]
    expect(
      renderReminder({ customerName: 'Ana *VIP*', balance: 5, lines, businessName: 'Green & Co #1 *', moneyFormat: EURO }),
    ).toBe(
      [
        'Hi Ana *VIP*, this is Green & Co #1 *. Your balance is € 5,00.',
        'Sales with an amount still to pay:',
        'Sale #1 · 03/11 · € 5,00',
        'Thank you.',
      ].join('\n'),
    )
  })

  test('gives null for null lines and for an empty list', () => {
    const base = { customerName: 'Ana', balance: 5, businessName: 'Shop', moneyFormat: EURO }
    expect(renderReminder({ ...base, lines: null })).toBeNull()
    expect(renderReminder({ ...base, lines: [] })).toBeNull()
  })
})
