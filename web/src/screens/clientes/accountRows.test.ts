/** `ledgerRowView` and `rowKey`: what each kind of account row says, and its key. */

import { expect, test } from 'vitest'
import type { HowPaid, Standing } from '../../api/payments'
import type { AccountRow, DepositAccountRow, Payment } from '../../api/payments'
import { moneyFormatter } from '../../format/money'
import depositFixture from '../../api/fixtures/account-deposit.json'
import { ledgerRowView as ledgerRowViewWith, rowKey } from './accountRows'

const MONEY = moneyFormatter({ symbol: '$', decimals: 0 })

function ledgerRowView(row: AccountRow) {
  return ledgerRowViewWith(row, MONEY)
}

function payment(id: number, amount = 8000): Payment {
  return { id, paid_on: '2026-10-05', amount, payment_method: { id: 1, name: 'Cash', icon: 'banknote' } }
}

function sale(id: number): AccountRow {
  return {
    kind: 'sale',
    date: '2026-10-01',
    running_balance: 5000,
    standing: 'owes',
    number: id,
    sale: { id, total: 5000, how_paid: 'owing', payment_method: null },
  }
}

function paymentRow(paymentId: number, standing: Standing = 'settled', running = 0, amount = 8000): AccountRow {
  return {
    kind: 'payment',
    date: '2026-10-05',
    running_balance: running,
    standing,
    is_partial: false,
    payment: payment(paymentId, amount),
  }
}

const DEPOSIT_ROWS = depositFixture.rows as AccountRow[]

function fixtureRow(index: number): AccountRow {
  const row = DEPOSIT_ROWS[index]
  if (row === undefined) throw new Error(`the fixture has no row ${index}`)
  return row
}

function fixtureDeposit(): DepositAccountRow {
  const row = fixtureRow(2)
  if (row.kind !== 'deposit') throw new Error('expected a deposit row')
  return row
}

const PAID_SALE = fixtureRow(0)
const DEPOSIT_SALE = fixtureRow(1)
const DEPOSIT = fixtureDeposit()
const LATER_PAYMENT = fixtureRow(3)

test('row keys come from the ids of each kind', () => {
  expect(rowKey(sale(4))).toBe('sale-4')
  expect(rowKey(paymentRow(8))).toBe('payment-8')
  expect(rowKey(DEPOSIT)).toBe('deposit-21')
})

test('a deposit row and its sale never share a key', () => {
  expect(rowKey(DEPOSIT_SALE)).toBe('sale-21')
  expect(new Set(DEPOSIT_ROWS.map(rowKey)).size).toBe(DEPOSIT_ROWS.length)
})

test('a deposit sale reads "With deposit" at its full total, naming no method and no amount', () => {
  const view = ledgerRowView(DEPOSIT_SALE)
  expect(view.title).toBe('Sale #2')
  expect(view.sub).toBe('With deposit')
  expect(view.own).toBe('$ 10.000')
  expect(view.balance).toBe('balance $ 10.000')
  expect(view.balanceTone).toBe('debt')
})

test('a deposit row reads "Deposit · method" with its full amount and no sub-line', () => {
  const view = ledgerRowView(DEPOSIT)
  expect(view.title).toBe('Deposit · Transfer')
  expect(view.sub).toBe('')
  expect(view.own).toBe('$ 4.000')
  expect(view.balance).toBe('balance $ 6.000')
  expect(view.balanceTone).toBe('debt')
})

test('a deposit row names its method as the account holds it now, untransformed', () => {
  const renamed = { ...DEPOSIT, deposit: { ...DEPOSIT.deposit, payment_method: { id: 2, name: 'mercado PAGO', icon: 'bank' } } }
  expect(ledgerRowView(renamed).title).toBe('Deposit · mercado PAGO')
})

test.each([
  ['credit', -2000, 'In your favor $ 2.000', 'credit'],
  ['settled', 0, 'balance $ 0', 'neutral'],
] as const)('a deposit row with a %s standing gives the same balance line a payment row gives', (standing, running, balance, tone) => {
  const view = ledgerRowView({ ...DEPOSIT, standing, running_balance: running })
  expect(view.balance).toBe(balance)
  expect(view.balanceTone).toBe(tone)
})

test('the fixture rows around the deposit read as before', () => {
  expect(ledgerRowView(PAID_SALE).sub).toBe('Paid · Cash')
  const later = ledgerRowView(LATER_PAYMENT)
  expect(later.title).toBe('Payment · Cash')
  expect(later.own).toBe('$ 8.000')
  expect(later.balance).toBe('In your favor $ 2.000')
})

function saleWith(howPaid: HowPaid, standing: Standing, running: number, methodName = 'Cash'): AccountRow {
  return {
    kind: 'sale',
    date: '2026-10-01',
    running_balance: running,
    standing,
    number: 12,
    sale: {
      id: 1,
      total: 5000,
      how_paid: howPaid,
      payment_method: howPaid === 'paid' ? { id: 1, name: methodName, icon: 'banknote' } : null,
    },
  }
}

const HOW_PAID_SUBS: readonly (readonly [HowPaid, string])[] = [
  ['paid', 'Paid · Cash'],
  ['owing', 'Left owing'],
  ['none', 'Nothing to pay'],
]

test.each(HOW_PAID_SUBS)('a %s sale reads "Sale #N" over %s, with its own total', (howPaid, sub) => {
  const view = ledgerRowView(saleWith(howPaid, 'settled', 0))
  expect(view.title).toBe('Sale #12')
  expect(view.sub).toBe(sub)
  expect(view.own).toBe('$ 5.000')
})

test('a sale paid on the spot names its method as the account holds it now, after a rename', () => {
  expect(ledgerRowView(saleWith('paid', 'settled', 0, 'Mercado Pago')).sub).toBe('Paid · Mercado Pago')
  expect(ledgerRowView(saleWith('paid', 'settled', 0, 'Wire')).sub).toBe('Paid · Wire')
})

test('a sale with no method on file falls back to plain "Paid", never a cash or transfer word', () => {
  const row = saleWith('paid', 'settled', 0)
  if (row.kind !== 'sale') throw new Error('expected a sale row')
  const view = ledgerRowView({ ...row, sale: { ...row.sale, payment_method: null } })
  expect(view.sub).toBe('Paid')
})

test('a sale names no product and no grams', () => {
  const view = ledgerRowView(saleWith('paid', 'owes', 5000))
  expect(`${view.title} ${view.sub}`).not.toMatch(/\d+(,\d+)? g\b/)
})

test.each([
  ['owes', 6000, 'balance $ 6.000', 'debt'],
  ['settled', 0, 'balance $ 0', 'neutral'],
  ['credit', -2000, 'In your favor $ 2.000', 'credit'],
] as const)('a %s standing gives the balance line and tone', (standing, running, balance, tone) => {
  for (const row of [saleWith('owing', standing, running), paymentRow(8, standing, running)]) {
    const view = ledgerRowView(row)
    expect(view.balance).toBe(balance)
    expect(view.balanceTone).toBe(tone)
  }
})

test('the tone and the words follow the standing, not the sign of the running balance', () => {
  const view = ledgerRowView(paymentRow(8, 'settled', -2000))
  expect(view.balance).not.toContain('In your favor')
  expect(view.balanceTone).toBe('neutral')
})

test('a payment row reads "Payment · method" with its full amount and no sub-line', () => {
  const view = ledgerRowView(paymentRow(8, 'owes', 3000, 8000))
  expect(view.title).toBe('Payment · Cash')
  expect(view.sub).toBe('')
  expect(view.own).toBe('$ 8.000')
})

test('a transfer payment names transfer', () => {
  const row = paymentRow(8)
  if (row.kind !== 'payment') throw new Error('expected a payment row')
  expect(ledgerRowView({ ...row, payment: { ...row.payment, payment_method: { id: 2, name: 'Transfer', icon: 'bank' } } }).title).toBe('Payment · Transfer')
})

test('a payment row below zero says "In your favor $ X" with no sub-line', () => {
  const view = ledgerRowView(paymentRow(8, 'credit', -3000))
  expect(view.balance).toBe('In your favor $ 3.000')
  expect(view.balanceTone).toBe('credit')
  expect(view.sub).toBe('')
})
