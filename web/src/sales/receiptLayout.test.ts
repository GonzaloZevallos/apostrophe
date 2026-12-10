import { afterEach, describe, expect, test } from 'vitest'
import type { SaleBill, SaleBillLine } from '../api/sales'
import { formatDateShort } from '../format/dates'
import { formatQuantity, moneyFormatter, type MoneyFormat } from '../format/money'
import { applyShownLanguage, resetToBootLanguage } from '../i18n/language'
import cases from './saleBill.cases.json'
import { hundredthsOfApiGrams } from './pricing'
import { receiptLayout, type ReceiptRow } from './receiptLayout'
import { renderSaleBill } from './saleBill'

interface Case {
  name: string
  bill: SaleBill
}

const REFERENCE = cases as Case[]
const PESOS: MoneyFormat = { symbol: '$', decimals: 0 }

function bill(over: Partial<SaleBill> = {}): SaleBill {
  return {
    business_name: 'Flores Test',
    number: 7,
    date: '2026-09-18',
    shipping_charged: 0,
    total: 35000,
    lines: [{ product: 'Aurora', quantity: 3.5, amount: 35000, rule: null, unit_price: null }],
    payment: { state: 'none', still_owed: null, paid: null },
    balance: null,
    ...over,
  }
}

function kinds(rows: ReceiptRow[]): string[] {
  return rows.map((row) => row.kind)
}

/** Every string a row carries, to prove what the rows never hold. */
function allText(rows: ReceiptRow[]): string {
  return rows.map((row) => JSON.stringify(row)).join('\n')
}

afterEach(async () => {
  await applyShownLanguage('en')
  resetToBootLanguage()
})

describe('over the reference bills, the rows say what renderSaleBill says', () => {
  test.each(REFERENCE.map((c) => [c.name, c.bill] as const))('%s', (_name, b) => {
    const rows = receiptLayout(b, null, PESOS)
    const text = renderSaleBill(b)
    expect(rows[0]).toMatchObject({ kind: 'business', text: b.business_name })
    expect(text.split('\n')[0]).toBe(b.business_name)
    expect(rows[1]).toMatchObject({ kind: 'date', text: formatDateShort(b.date) })
    expect(text.split('\n')[1]).toMatch(new RegExp(`· ${formatDateShort(b.date)}$`))
    const lineRows = rows.filter((row) => row.kind === 'line')
    expect(lineRows.map((row) => row.product)).toEqual(b.lines.map((l) => l.product))
    for (const row of lineRows) {
      expect(text).toContain(`${row.product} ${row.quantity} g`)
      if (row.amount !== null) expect(text).toContain(`· ${row.amount}`)
      if (row.unitPrice !== null) expect(text).toContain(`bulk price ${row.unitPrice}/g`)
      if (row.gift !== null) expect(text).toContain(`${row.quantity} g · Gift`)
    }
    const shipping = rows.find((row) => row.kind === 'shipping')
    expect(shipping !== undefined).toBe(text.includes('Shipping ·'))
    if (shipping !== undefined) expect(text).toContain(`Shipping · ${shipping.amount}`)
    const total = rows.find((row) => row.kind === 'total')
    expect(text).toContain(`Total · ${total?.amount}`)
    const written = allText(rows)
    expect(written).not.toContain(`#${b.number}`)
    const billFigures = [b.total, b.shipping_charged, b.payment.still_owed, b.payment.paid, ...b.lines.flatMap((l) => [l.amount, l.unit_price])]
    if (b.balance !== null && b.balance !== 0 && !billFigures.includes(Math.abs(b.balance))) {
      expect(written).not.toContain(moneyFormatter(PESOS).money(Math.abs(b.balance)))
    }
    expect(kinds(rows)).not.toContain('balance')
  })
})

describe('the rows, top to bottom', () => {
  const full = bill({
    shipping_charged: 2000,
    total: 127000,
    lines: [
      { product: 'Aurora', quantity: 3.5, amount: 35000, rule: null, unit_price: null },
      { product: 'Luna', quantity: 10, amount: 90000, rule: 'bulk', unit_price: 9000 },
      { product: 'Mora', quantity: 1, amount: 0, rule: 'gift', unit_price: null },
    ],
    payment: { state: 'owed', still_owed: 27000, paid: null },
  })

  test('business, date, lines, shipping, total, then the payment block', () => {
    expect(kinds(receiptLayout(full, null, PESOS))).toEqual([
      'business', 'date', 'line', 'line', 'line', 'shipping', 'total', 'stillOwed',
    ])
  })

  test('a list line has its amount only; a bulk line adds its unit price; a gift line says Gift and no price', () => {
    const lines = receiptLayout(full, null, PESOS).filter((row) => row.kind === 'line')
    expect(lines[0]).toMatchObject({ quantity: '3,5', unitPrice: null, amount: '$ 35.000', gift: null })
    expect(lines[1]).toMatchObject({ quantity: '10', unitPrice: '$ 9.000', amount: '$ 90.000', gift: null })
    expect(lines[2]).toMatchObject({ quantity: '1', unitPrice: null, amount: null, gift: 'Gift' })
  })

  test('a bulk line without a unit price shows none', () => {
    const b = bill({ lines: [{ product: 'Luna', quantity: 10, amount: 90000, rule: 'bulk', unit_price: null }] })
    expect(receiptLayout(b, null, PESOS)[2]).toMatchObject({ unitPrice: null, amount: '$ 90.000' })
  })

  test('shipping appears only above 0, with its word', () => {
    expect(kinds(receiptLayout(bill(), null, PESOS))).not.toContain('shipping')
    expect(receiptLayout(full, null, PESOS)[5]).toMatchObject({ kind: 'shipping', label: 'Shipping charged', amount: '$ 2.000' })
  })

  test('the total reads at regular size', () => {
    expect(receiptLayout(full, null, PESOS)[6]).toMatchObject({ kind: 'total', label: 'Total', amount: '$ 127.000', size: 'regular' })
  })

  test('each kind has its colour role and size, whatever its position', () => {
    const rows = receiptLayout(
      bill({ shipping_charged: 100, payment: { state: 'owed', still_owed: 5, paid: 10 } }),
      null,
      PESOS,
    )
    expect(rows.map((row) => [row.kind, row.role, row.size])).toEqual([
      ['business', 'text', 'regular'],
      ['date', 'muted', 'regular'],
      ['line', 'text', 'regular'],
      ['shipping', 'muted', 'regular'],
      ['total', 'text', 'regular'],
      ['paid', 'accent', 'closing'],
      ['stillOwed', 'debt', 'closing'],
    ])
  })
})

describe('the payment block', () => {
  const lastTwo = (rows: ReceiptRow[]): ReceiptRow[] => rows.slice(-2)

  test('paid with a method: one closing "Paid · method" row, no amount', () => {
    const rows = receiptLayout(bill({ payment: { state: 'paid', still_owed: null, paid: null } }), 'Transferencia', PESOS)
    expect(rows.at(-1)).toMatchObject({ kind: 'paid', label: 'Paid · Transferencia', amount: null, size: 'closing' })
    expect(rows.filter((row) => row.kind === 'paid')).toHaveLength(1)
  })

  test.each([[null], ['']])('paid with the method %j: "Paid"', (method) => {
    const rows = receiptLayout(bill({ payment: { state: 'paid', still_owed: null, paid: null } }), method, PESOS)
    expect(rows.at(-1)).toMatchObject({ kind: 'paid', label: 'Paid', amount: null })
  })

  test('unpaid: one closing stillOwed row and no paid row, whatever the method', () => {
    const rows = receiptLayout(bill({ payment: { state: 'owed', still_owed: 35000, paid: null } }), 'Efectivo', PESOS)
    expect(rows.at(-1)).toMatchObject({ kind: 'stillOwed', label: 'Still owed', amount: '$ 35.000', size: 'closing' })
    expect(kinds(rows)).not.toContain('paid')
  })

  test("part-paid: the server's paid, then still owed, and no method", () => {
    // 20000 is deliberately not total (35000) - still_owed (10000): the layout never works it out.
    const b = bill({ payment: { state: 'owed', still_owed: 10000, paid: 20000 } })
    const rows = receiptLayout(b, 'Efectivo', PESOS)
    expect(lastTwo(rows)).toMatchObject([
      { kind: 'paid', label: 'Paid', amount: '$ 20.000' },
      { kind: 'stillOwed', amount: '$ 10.000' },
    ])
    expect(allText(rows)).not.toContain('Efectivo')
    expect(allText(rows)).not.toContain('$ 25.000')
  })

  test('owed with no still_owed: no block, never a $ 0', () => {
    const rows = receiptLayout(bill({ payment: { state: 'owed', still_owed: null, paid: null } }), null, PESOS)
    expect(kinds(rows)).toEqual(['business', 'date', 'line', 'total'])
    expect(allText(rows)).not.toContain('$ 0')
  })

  test('part-paid with no still_owed: no block either', () => {
    const rows = receiptLayout(bill({ payment: { state: 'owed', still_owed: null, paid: 5 } }), null, PESOS)
    expect(kinds(rows)).toEqual(['business', 'date', 'line', 'total'])
  })

  test('none: no block', () => {
    expect(kinds(receiptLayout(bill(), 'Efectivo', PESOS))).toEqual(['business', 'date', 'line', 'total'])
  })

  test('a state outside the type (a newer server) shows no block and does not throw', () => {
    const odd = bill({ payment: { state: 'refunded' as never, still_owed: 1, paid: null } })
    expect(kinds(receiptLayout(odd, null, PESOS))).toEqual(['business', 'date', 'line', 'total'])
  })

  test('the method name comes out exactly as stored', () => {
    const rows = receiptLayout(bill({ payment: { state: 'paid', still_owed: null, paid: null } }), 'A & {B} <i>', PESOS)
    expect(rows.at(-1)).toMatchObject({ label: 'Paid · A & {B} <i>' })
  })
})

describe('the business Money format', () => {
  test.each<MoneyFormat>([
    { symbol: '€', decimals: 2 },
    { symbol: 'US$', decimals: 2 },
  ])('every figure is the formatter of one bill field: %j', (format) => {
    const f = moneyFormatter(format)
    const b = bill({
      shipping_charged: 1234.5,
      total: 4321.75,
      lines: [{ product: 'Luna', quantity: 2, amount: 1111.1, rule: 'bulk', unit_price: 555.55 }],
      payment: { state: 'owed', still_owed: 99.9, paid: 77.77 },
    })
    const rows = receiptLayout(b, null, format)
    expect(rows[2]).toMatchObject({ unitPrice: f.money(555.55), amount: f.money(1111.1) })
    expect(rows[3]).toMatchObject({ kind: 'shipping', amount: f.money(1234.5) })
    expect(rows[4]).toMatchObject({ kind: 'total', amount: f.money(4321.75) })
    expect(rows[5]).toMatchObject({ kind: 'paid', amount: f.money(77.77) })
    expect(rows[6]).toMatchObject({ kind: 'stillOwed', amount: f.money(99.9) })
    expect(rows[4]).toMatchObject({ amount: expect.stringContaining(format.symbol) })
  })
})

describe('long names and large figures pass through unchanged', () => {
  const long = 'N'.repeat(60)
  test('a 60-character business and product name and nine-digit figures', () => {
    const b = bill({
      business_name: long,
      total: 987654321,
      lines: [{ product: long, quantity: 1, amount: 987654321, rule: null, unit_price: null }],
      payment: { state: 'owed', still_owed: 123456789, paid: 864197532 },
    })
    const rows = receiptLayout(b, null, PESOS)
    expect(rows[0]).toMatchObject({ text: long })
    expect(rows[2]).toMatchObject({ product: long, amount: '$ 987.654.321' })
    expect(rows[3]).toMatchObject({ amount: '$ 987.654.321' })
    expect(rows[4]).toMatchObject({ amount: '$ 864.197.532' })
    expect(rows[5]).toMatchObject({ amount: '$ 123.456.789' })
  })
})

describe('the quantity is the sale detail path, bare', () => {
  test.each([3.5, 10, 1, 0.01, 1234.56])('%s', (quantity) => {
    const b = bill({ lines: [{ product: 'P', quantity, amount: 1, rule: null, unit_price: null }] })
    const row = receiptLayout(b, null, PESOS)[2]
    expect(row).toMatchObject({ quantity: formatQuantity(Math.round(Number(quantity) * 100)) })
    expect(row).toMatchObject({ quantity: formatQuantity(hundredthsOfApiGrams(quantity)) })
    const shown = (row as Extract<ReceiptRow, { kind: 'line' }>).quantity
    expect(shown).not.toMatch(/[×x\s]|\bg\b/)
  })
})

describe('the words follow the Shown language; names and figures do not', () => {
  const paidBill = bill({
    shipping_charged: 2000,
    lines: [
      { product: 'Aurora', quantity: 1, amount: 100, rule: null, unit_price: null },
      { product: 'Mora', quantity: 1, amount: 0, rule: 'gift', unit_price: null },
    ],
    payment: { state: 'paid', still_owed: null, paid: null },
  })
  const without = (row: ReceiptRow): unknown => {
    const copy: Record<string, unknown> = { ...row }
    for (const key of ['label', 'gift']) delete copy[key]
    return copy
  }

  test('in en-XA the six words change and the rest is byte-identical', async () => {
    const owed = bill({ payment: { state: 'owed', still_owed: 5, paid: 3 } })
    const before = [...receiptLayout(paidBill, 'A & {B} <i>', PESOS), ...receiptLayout(owed, 'x', PESOS)]
    await applyShownLanguage('en-XA')
    const after = [...receiptLayout(paidBill, 'A & {B} <i>', PESOS), ...receiptLayout(owed, 'x', PESOS)]
    expect(after.map(without)).toEqual(before.map(without))
    const words = (rows: ReceiptRow[]): string[] =>
      rows.flatMap((row) => {
        if (row.kind === 'line') return row.gift === null ? [] : [row.gift]
        return 'label' in row ? [row.label] : []
      })
    for (const [was, now] of words(before).map((w, i) => [w, words(after)[i]!] as const)) {
      expect(now).not.toBe(was)
      expect(now).toMatch(/^⟦.+⟧$/)
    }
    expect(words(after).some((w) => w.includes('A & {B} <i>'))).toBe(true)
  })
})

describe('what the rows never hold', () => {
  test('no Sale number, customer or balance', () => {
    const b: SaleBill = bill({ number: 4242, balance: -8800 })
    const rows = receiptLayout(b, null, PESOS)
    expect(allText(rows)).not.toMatch(/4242|8\.800|Balance|Credit/)
  })

  test('does not mutate the bill', () => {
    const b = bill({ lines: [{ product: 'A', quantity: 1, amount: 1, rule: null, unit_price: null } satisfies SaleBillLine] })
    const copy = structuredClone(b)
    receiptLayout(b, 'x', PESOS)
    expect(b).toEqual(copy)
  })
})
