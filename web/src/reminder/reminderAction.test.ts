import { afterEach, describe, expect, test, vi } from 'vitest'
import type { StillOwingLine } from '../api/payments.ts'
import { reminderAction } from './reminderAction.ts'

const EURO = { symbol: '€', decimals: 2 }
const LINES: StillOwingLine[] = [{ sale_number: 12, date: '2026-11-03', remaining: 30.5 }]
const BASE = { customerName: 'Ana', balance: 30.5, lines: LINES, businessName: 'Green Shop', moneyFormat: EURO }

const TEXT = [
  'Hi Ana, this is Green Shop. Your balance is € 30,50.',
  'Sales with an amount still to pay:',
  'Sale #12 · 03/11 · € 30,50',
  'Thank you.',
].join('\n')

const HREF =
  'https://wa.me/34600111222?text=' +
  'Hi%20Ana%2C%20this%20is%20Green%20Shop.%20Your%20balance%20is%20%E2%82%AC%2030%2C50.%0A' +
  'Sales%20with%20an%20amount%20still%20to%20pay%3A%0A' +
  'Sale%20%2312%20%C2%B7%2003%2F11%20%C2%B7%20%E2%82%AC%2030%2C50%0A' +
  'Thank%20you.'

afterEach(() => vi.restoreAllMocks())

describe('reminderAction', () => {
  test('gives the wa.me link, character for character, when the phone has digits', () => {
    expect(reminderAction({ ...BASE, phone: '+34 600-111-222' })).toEqual({ kind: 'whatsapp', href: HREF })
  })

  test('gives the text to share when the phone is null', () => {
    expect(reminderAction({ ...BASE, phone: null })).toEqual({ kind: 'share', text: TEXT })
  })

  test('gives the text to share when the phone has no digits', () => {
    expect(reminderAction({ ...BASE, phone: 'n/a' })).toEqual({ kind: 'share', text: TEXT })
  })

  test('is unbuilt for null lines and for an empty list, with or without a phone', () => {
    expect(reminderAction({ ...BASE, lines: null, phone: '+34 600-111-222' })).toEqual({ kind: 'unbuilt' })
    expect(reminderAction({ ...BASE, lines: [], phone: null })).toEqual({ kind: 'unbuilt' })
  })

  // The only place under src/reminder/ that names the console: it proves the code never calls it.
  test('logs nothing in any case', () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => undefined),
    )
    reminderAction({ ...BASE, phone: '+34 600-111-222' })
    reminderAction({ ...BASE, phone: null })
    reminderAction({ ...BASE, phone: 'n/a' })
    reminderAction({ ...BASE, lines: null, phone: null })
    reminderAction({ ...BASE, lines: [], phone: '+34 600-111-222' })
    for (const spy of spies) expect(spy).not.toHaveBeenCalled()
  })
})
