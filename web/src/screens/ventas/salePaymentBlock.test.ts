/**
 * The sale detail's payment block functions in `salePayment.ts`: the view (variant and figures),
 * the sentence and the bar's two custom properties. Every figure is written by hand or decoded from
 * JSON text: nothing here works out `paid` from the other two.
 */

import type { TFunction } from 'i18next'
import { describe, expect, test } from 'vitest'
import type { Sale } from '../../api/sales'
import { moneyFormatter } from '../../format/money'
import source from './salePayment.ts?raw'
import {
  BLOCK_KEYS,
  paymentBarStyle,
  paymentBlockText,
  paymentBlockView,
  paymentView,
  type PaymentBlockView,
} from './salePayment'

type Payment = Pick<Sale, 'payment_state' | 'still_owed' | 'paid' | 'total' | 'payment_method'>

const whole = moneyFormatter({ symbol: '$', decimals: 0 })
const cents = moneyFormatter({ symbol: '$', decimals: 2 })

const CASH = { id: 3, name: 'Cash', icon: 'cash' }

/** A part-paid sale at money scale 0, as the API answers it. */
const PART_0: Payment = { payment_state: 'part_paid', still_owed: 4000, paid: 7000, total: 11000, payment_method: null }
/** The same at scale 2. */
const PART_2: Payment = { payment_state: 'part_paid', still_owed: 900.25, paid: 600.25, total: 1500.5, payment_method: null }

function with_(base: Payment, over: Partial<Payment>): Payment {
  return { ...base, ...over }
}

describe('paymentBlockView: the variants', () => {
  test('part_paid carries the formatted owed and covered figures', () => {
    expect(paymentBlockView(PART_0, whole)).toEqual({
      variant: 'part_paid',
      owed: '$ 4.000',
      covered: '$ 7.000',
      method: null,
      paid: 7000,
      total: 11000,
    })
    expect(paymentBlockView(PART_2, cents)).toMatchObject({ variant: 'part_paid', owed: '$ 900,25', covered: '$ 600,25' })
  })

  test('paid is paid whatever total or a leftover still_owed say, with no figure', () => {
    const view = paymentBlockView(
      { payment_state: 'paid', still_owed: 500, paid: null, total: 0, payment_method: null },
      whole,
    )
    expect(view).toEqual({ variant: 'paid', owed: null, covered: null, method: null, paid: null, total: 0 })
  })

  test('unpaid carries the formatted owed figure and no covered one', () => {
    const view = paymentBlockView(
      { payment_state: 'unpaid', still_owed: 11000, paid: null, total: 11000, payment_method: null },
      whole,
    )
    expect(view).toEqual({ variant: 'unpaid', owed: '$ 11.000', covered: null, method: null, paid: null, total: 11000 })
  })

  test('the method is trimmed, and a blank one is null', () => {
    expect(paymentBlockView(with_(PART_0, { payment_method: { ...CASH, name: '  Cash ' } }), whole).method).toBe('Cash')
    expect(paymentBlockView(with_(PART_0, { payment_method: { ...CASH, name: '  ' } }), whole).method).toBeNull()
    expect(paymentBlockView(with_(PART_0, { payment_method: null }), whole).method).toBeNull()
  })

  test('paid and total are copied as the API gave them', () => {
    const view = paymentBlockView(PART_2, cents)
    expect(view.paid).toBe(600.25)
    expect(view.total).toBe(1500.5)
  })
})

describe('paymentBlockView: what cannot be shown is unknown', () => {
  const unpaid = (still_owed: number | null): Payment => ({
    payment_state: 'unpaid',
    still_owed,
    paid: null,
    total: 11000,
    payment_method: null,
  })

  test.each<[string, Payment, 0 | 2]>([
    ['a null state', with_(PART_0, { payment_state: null }), 0],
    ['an unexpected state', with_(PART_0, { payment_state: 'refunded' as unknown as Payment['payment_state'] }), 0],
    ['unpaid with still_owed null', unpaid(null), 0],
    ['unpaid with still_owed 0', unpaid(0), 0],
    ['unpaid with a negative still_owed', unpaid(-5), 0],
    ['unpaid with still_owed NaN', unpaid(Number.NaN), 0],
    ['unpaid with still_owed Infinity', unpaid(Number.POSITIVE_INFINITY), 0],
    ['unpaid with an owed figure that formats as zero', unpaid(0.4), 0],
    ['unpaid with an owed figure that formats as zero at 2 decimals', unpaid(0.004), 2],
    ['part_paid with paid null', with_(PART_0, { paid: null }), 0],
    ['part_paid with still_owed null', with_(PART_0, { still_owed: null }), 0],
    ['part_paid with paid NaN', with_(PART_0, { paid: Number.NaN }), 0],
    ['part_paid with still_owed Infinity', with_(PART_0, { still_owed: Number.POSITIVE_INFINITY }), 0],
    ['part_paid with total NaN', with_(PART_0, { total: Number.NaN }), 0],
    ['part_paid with total 0', with_(PART_0, { total: 0 }), 0],
    ['part_paid with a negative total', with_(PART_0, { total: -11000 }), 0],
    ['part_paid with paid 0', with_(PART_0, { paid: 0 }), 0],
    ['part_paid with paid equal to total', with_(PART_0, { paid: 11000 }), 0],
    ['part_paid with paid above total', with_(PART_0, { paid: 12000 }), 0],
    ['part_paid with still_owed 0', with_(PART_0, { still_owed: 0 }), 0],
    ['part_paid with still_owed equal to total', with_(PART_0, { still_owed: 11000 }), 0],
    ['part_paid with a negative paid', with_(PART_0, { paid: -1 }), 0],
    ['part_paid with an owed figure that formats as zero at 0 decimals', with_(PART_0, { still_owed: 0.4 }), 0],
    ['part_paid with a covered figure that formats as zero at 0 decimals', with_(PART_0, { paid: 0.4 }), 0],
    ['part_paid with an owed figure that formats as zero at 2 decimals', with_(PART_2, { still_owed: 0.004 }), 2],
    ['part_paid with a covered figure that formats as zero at 2 decimals', with_(PART_2, { paid: 0.004 }), 2],
  ])('%s', (_name, payment, decimals) => {
    const view = paymentBlockView(payment, decimals === 0 ? whole : cents)
    expect(view.variant).toBe('unknown')
    expect(view.owed).toBeNull()
    expect(view.covered).toBeNull()
  })

  test('an unknown view keeps the method (the sentence ignores it)', () => {
    expect(paymentBlockView(with_(PART_0, { payment_state: null, payment_method: CASH }), whole).method).toBe('Cash')
  })

  test('the figures of an unknown part_paid stay as the API gave them', () => {
    const view = paymentBlockView(with_(PART_0, { paid: Number.NaN }), whole)
    expect(view.paid).toBeNaN()
    expect(view.total).toBe(11000)
  })
})

describe('paymentBlockView against the chip', () => {
  const states: Payment['payment_state'][] = ['paid', 'unpaid', 'part_paid', null]
  const owed = [null, 0, 0.4, 4000, Number.NaN]

  test.each(states.flatMap((state) => owed.map((still_owed) => [state, still_owed] as const)))(
    '%s with still_owed %s gives the chip variant wherever the block is not stricter',
    (state, still_owed) => {
      const payment: Payment = { payment_state: state, still_owed, paid: 7000, total: 11000, payment_method: null }
      const block = paymentBlockView(payment, whole).variant
      const chip = paymentView(state, still_owed, whole).variant
      const stricter = block === 'unknown' && (state === 'unpaid' || state === 'part_paid')
      if (!stricter) expect(block).toBe(chip)
    },
  )

  test('a valid part_paid, a paid and a null state read as the chip does', () => {
    for (const money of [whole, cents]) {
      const part = money === whole ? PART_0 : PART_2
      expect(paymentBlockView(part, money).variant).toBe(paymentView('part_paid', part.still_owed, money).variant)
      expect(paymentBlockView(with_(part, { payment_state: 'paid' }), money).variant).toBe(paymentView('paid', 0, money).variant)
      expect(paymentBlockView(with_(part, { payment_state: null }), money).variant).toBe(paymentView(null, null, money).variant)
    }
  })

  test.each([0, null])('unpaid with still_owed %s: the chip says unpaid, the block says unknown', (still_owed) => {
    const payment: Payment = { payment_state: 'unpaid', still_owed, paid: null, total: 11000, payment_method: null }
    expect(paymentView('unpaid', still_owed, whole).variant).toBe('unpaid')
    expect(paymentBlockView(payment, whole).variant).toBe('unknown')
  })

  test('a covered figure that formats as zero: the chip says part_paid, the block says unknown', () => {
    const payment = with_(PART_0, { paid: 0.4 })
    expect(paymentView('part_paid', payment.still_owed, whole).variant).toBe('part_paid')
    expect(paymentBlockView(payment, whole).variant).toBe('unknown')
  })
})

/** A `t` that records the key and the arguments it was given. */
function recorder(): { t: TFunction; calls: { key: string; args: Record<string, unknown> | undefined }[] } {
  const calls: { key: string; args: Record<string, unknown> | undefined }[] = []
  const t = ((key: string, args?: Record<string, unknown>) => {
    calls.push({ key, args })
    return key
  }) as unknown as TFunction
  return { t, calls }
}

describe('paymentBlockText', () => {
  const withMethod = { ...CASH, name: ' Cash ' }
  const cases: [string, Payment, string, Record<string, unknown> | undefined][] = [
    ['unpaid', { payment_state: 'unpaid', still_owed: 11000, paid: null, total: 11000, payment_method: null }, BLOCK_KEYS.unpaid, undefined],
    ['unpaid with a method', { payment_state: 'unpaid', still_owed: 11000, paid: null, total: 11000, payment_method: withMethod }, BLOCK_KEYS.unpaid, undefined],
    ['part_paid', PART_0, BLOCK_KEYS.partPaid, { paid: '$ 7.000' }],
    ['part_paid with a method', with_(PART_0, { payment_method: withMethod }), BLOCK_KEYS.partPaidMethod, { paid: '$ 7.000', method: 'Cash' }],
    ['part_paid with a blank method', with_(PART_0, { payment_method: { ...CASH, name: ' ' } }), BLOCK_KEYS.partPaid, { paid: '$ 7.000' }],
    ['paid', with_(PART_0, { payment_state: 'paid' }), BLOCK_KEYS.paid, undefined],
    ['paid with a method', with_(PART_0, { payment_state: 'paid', payment_method: withMethod }), BLOCK_KEYS.paidMethod, { method: 'Cash' }],
    ['paid with a blank method', with_(PART_0, { payment_state: 'paid', payment_method: { ...CASH, name: '' } }), BLOCK_KEYS.paid, undefined],
    ['unknown', with_(PART_0, { payment_state: null }), BLOCK_KEYS.unknown, undefined],
    ['unknown with a method', with_(PART_0, { payment_state: null, payment_method: withMethod }), BLOCK_KEYS.unknown, undefined],
  ]

  test.each(cases)('%s reads one key of BLOCK_KEYS with its arguments', (_name, payment, key, args) => {
    const { t, calls } = recorder()
    paymentBlockText(t, paymentBlockView(payment, whole))
    expect(calls).toEqual([{ key, args }])
    expect(Object.values(BLOCK_KEYS)).toContain(key)
    expect(key.startsWith('sales:card.payment.')).toBe(false)
  })

  test('the keys are the seven sentences of the detail', () => {
    expect(Object.values(BLOCK_KEYS).sort()).toEqual(
      [
        'sales:detail.customer.none',
        'sales:detail.payment.paid',
        'sales:detail.payment.paidMethod',
        'sales:detail.payment.partPaid',
        'sales:detail.payment.partPaidMethod',
        'sales:detail.payment.unknown',
        'sales:detail.payment.unpaid',
      ].sort(),
    )
  })
})

/** What a block of source reads that it must not: the chip's builders and its keys. */
function chipReads(block: string): string[] {
  return ['paymentView(', 'paymentText(', 'card.payment'].filter((word) => block.includes(word))
}

describe('the block functions stay apart from the chip', () => {
  test('their source calls neither paymentView nor paymentText and names no card.payment key', () => {
    const marker = '// Sale detail payment block'
    expect(source).toContain(marker)
    expect(chipReads(source.slice(source.indexOf(marker)))).toEqual([])
  })

  test('the scan names what a block borrows from the chip', () => {
    const block = "const view = paymentView(s, o, money); return t('sales:card.payment.paid') + paymentText(t, view)"
    expect(chipReads(block)).toEqual(['paymentView(', 'paymentText(', 'card.payment'])
  })
})

describe('paymentBarStyle', () => {
  /** The front's only money decode: the JSON text the API answers, parsed. */
  const decode = (text: string): Payment => JSON.parse(text) satisfies Payment

  test.each([
    [
      'scale 0',
      '{"payment_state":"part_paid","still_owed":4000,"paid":7000,"total":11000,"payment_method":null}',
      whole,
      7000,
      11000,
    ],
    [
      'scale 2',
      '{"payment_state":"part_paid","still_owed":900.25,"paid":600.25,"total":1500.5,"payment_method":null}',
      cents,
      600.25,
      1500.5,
    ],
  ])('a decoded part-paid sale at %s sets the API numbers as they are', (_name, text, money, paid, total) => {
    const payment = decode(text)
    const style = paymentBarStyle(paymentBlockView(payment, money))
    expect(style).toEqual({ '--paid': paid, '--total': total })
    expect((payment.paid ?? 0) + (payment.still_owed ?? 0)).toBe(payment.total)
  })

  test('a null or non-finite value becomes 0, nothing is substituted', () => {
    const base: PaymentBlockView = { variant: 'unpaid', owed: '$ 1', covered: null, method: null, paid: null, total: 11000 }
    expect(paymentBarStyle(base)).toEqual({ '--paid': 0, '--total': 11000 })
    expect(paymentBarStyle({ ...base, paid: Number.NaN, total: Number.POSITIVE_INFINITY })).toEqual({ '--paid': 0, '--total': 0 })
    expect(paymentBarStyle({ ...base, variant: 'paid', paid: null, total: 11000 })['--paid']).toBe(0)
  })
})
