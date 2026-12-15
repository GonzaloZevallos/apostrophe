/**
 * `SaleDetailCard` at its props seam, under the Business's Money format: the rows and their one
 * shape, the badge per rule, Shipping and the Note, the price without a unit, and the figures and
 * the truncating name under a 60-character name and nine-digit amounts.
 */

import { render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import type { SaleBill, SaleLine } from '../../api/sales'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { moneyFormatter } from '../../format/money'
import { formatQuantity } from '../../format/quantity'
import { hundredthsOfWire } from '../../domain/stockUnit'
import type { Unit } from '../../domain/units'
import { renderSaleBill } from '../../sales/saleBill'
import SaleDetailCard, { type SaleDetailCardProps } from './SaleDetailCard'

const FORMAT = { symbol: '$', decimals: 0 }
const money = moneyFormatter(FORMAT)
const NBSP = '\u00a0'
/** Testing Library collapses a no-break space to a plain one unless told not to. */
const EXACT = { normalizer: (text: string) => text }

function lineWith(overrides: Partial<SaleLine> = {}): SaleDetailCardProps['lines'][number] {
  return {
    product_name: 'Blue Dream',
    quantity: 5,
    unit: 'gram',
    price_per_gram: 2000,
    pricing_rule: 'list',
    customer_type_name: null,
    line_total: 10000,
    ...overrides,
  }
}

function renderCard(props: Partial<SaleDetailCardProps> = {}) {
  return render(
    <MoneyFormatProvider format={FORMAT}>
      <SaleDetailCard lines={[lineWith()]} shipping_charged={0} total={10000} note={null} {...props} />
    </MoneyFormatProvider>,
  )
}

describe('the rows', () => {
  test('the section is labelled by the Detail heading, with one item per line', () => {
    renderCard({ lines: [lineWith(), lineWith({ product_name: 'Rosa' })] })
    const section = screen.getByRole('region', { name: 'Detail' })
    expect(within(section).getByRole('heading', { level: 2, name: 'Detail' })).toBeInTheDocument()
    expect(within(section).getAllByRole('listitem')).toHaveLength(2)
  })

  test('a row reads quantity, name, price and total in that order, the price with no unit', () => {
    renderCard()
    const row = screen.getByRole('listitem')
    const parts = Array.from(row.children).map((child) => child.textContent)
    expect(parts).toEqual([`5${NBSP}g${NBSP}×`, 'Blue Dream', `· ${money.money(2000)}`, money.money(10000)])
    expect(row.textContent).not.toMatch(/per gram|\/ ?g\b|por gramo/i)
  })

  test('the quantity, price and total are figures; the total is the small figure', () => {
    renderCard()
    expect(screen.getByText(`5${NBSP}g${NBSP}×`, EXACT)).toHaveClass('cifra-n')
    expect(screen.getByText(`· ${money.money(2000)}`)).toHaveClass('cifra-n')
    expect(screen.getByText(money.money(10000), { selector: 'li span' })).toHaveClass('cifra-s')
  })
})

describe('the badge', () => {
  test.each([
    ['list', null, null],
    ['bulk', null, 'bulk'],
    ['gift', null, 'gift'],
    ['special', null, 'special'],
    ['type', 'Mayoristas', 'Mayoristas'],
    ['vip', null, 'VIP'],
  ] as const)('a %s line shows %s', (rule, typeName, word) => {
    renderCard({ lines: [lineWith({ pricing_rule: rule, customer_type_name: typeName })] })
    const row = screen.getByRole('listitem')
    expect(row.children).toHaveLength(word === null ? 4 : 5)
    if (word !== null) {
      expect(within(row).getByText(word)).toBeInTheDocument()
    }
    expect(within(row).queryByText('list')).not.toBeInTheDocument()
  })

  test('every row has the same shape, the badge sits before the total', () => {
    renderCard({ lines: [lineWith({ pricing_rule: 'gift', line_total: 0 })] })
    const row = screen.getByRole('listitem')
    const parts = Array.from(row.children).map((child) => child.textContent)
    expect(parts).toEqual([`5${NBSP}g${NBSP}×`, 'Blue Dream', `· ${money.money(2000)}`, 'gift', money.money(0)])
  })
})

describe('shipping, total and note', () => {
  test('Shipping is hidden at 0', () => {
    renderCard({ shipping_charged: 0 })
    expect(screen.queryByText('Shipping charged')).not.toBeInTheDocument()
    expect(screen.getByText('Total')).toBeInTheDocument()
  })

  test('Shipping shows above 0 with its figure', () => {
    renderCard({ shipping_charged: 500 })
    expect(screen.getByText('Shipping charged')).toBeInTheDocument()
    expect(screen.getByText(money.money(500))).toHaveClass('sale-detail-card__figure')
  })

  test('the Total is in the big figure', () => {
    renderCard({ total: 12345 })
    expect(screen.getByText(money.money(12345))).toHaveClass('cifra-xl')
  })

  test('the Note is shown, and a blank one shows nothing', () => {
    const { unmount } = renderCard({ note: 'Leave at the door' })
    expect(screen.getByText('Leave at the door').tagName).toBe('P')
    unmount()
    const { container } = renderCard({ note: '   ' })
    expect(container.querySelector('p')).toBeNull()
  })

  test('a null note shows nothing', () => {
    const { container } = renderCard({ note: null })
    expect(container.querySelector('p')).toBeNull()
  })
})

describe('a long name and big figures', () => {
  test('the name carries the truncating class and each figure is one node', () => {
    const name = 'N'.repeat(60)
    renderCard({
      lines: [lineWith({ product_name: name, price_per_gram: 123456789, line_total: 987654321 })],
      shipping_charged: 111222333,
      total: 444555666,
    })
    expect(screen.getByText(name)).toHaveClass('sale-detail-card__name')
    for (const text of [
      `· ${money.money(123456789)}`,
      money.money(987654321),
      money.money(111222333),
      money.money(444555666),
    ]) {
      expect(screen.getByText(text)).toHaveClass('sale-detail-card__figure')
    }
    expect(screen.getByText(name)).not.toHaveClass('sale-detail-card__figure')
  })
})

describe('the quantity with its Unit', () => {
  test.each([
    ['kilogram', 1.25, `1,25${NBSP}kg${NBSP}×`],
    ['unit', 3, `3${NBSP}u${NBSP}×`],
    ['gram', 10, `10${NBSP}g${NBSP}×`],
  ] as const)('a %s line of %s reads %s', (unit, quantity, text) => {
    renderCard({ lines: [lineWith({ unit, quantity })] })
    expect(screen.getByText(text, EXACT)).toHaveClass('cifra-n')
  })

  test('each line reads formatQuantity of its hundredths and Unit, then the no-break space and the cross', () => {
    const cases: [number, Unit][] = [
      [1.25, 'kilogram'],
      [3, 'unit'],
      [1234.5, 'kilogram'],
      [10, 'gram'],
    ]
    renderCard({ lines: cases.map(([quantity, unit]) => lineWith({ quantity, unit })) })
    const rows = screen.getAllByRole('listitem')
    cases.forEach(([quantity, unit], index) => {
      const hundredths = hundredthsOfWire(quantity)
      if (hundredths === null) throw new Error('the case quantity must be readable')
      expect(rows[index]?.children[0]?.textContent).toBe(`${formatQuantity(hundredths, unit)}${NBSP}×`)
    })
  })

  test('the quantity is the same text the Sale bill prints for the same quantity and Unit', () => {
    const cases: [number, Unit][] = [
      [1.25, 'kilogram'],
      [3, 'unit'],
    ]
    const bill: SaleBill = {
      business_name: 'Shop',
      number: 7,
      date: '2026-09-16',
      shipping_charged: 0,
      total: 0,
      lines: cases.map(([quantity, unit]) => ({ product: 'Blue Dream', quantity, unit, amount: 0, rule: null, unit_price: null })),
      payment: { state: 'none', still_owed: null, paid: null },
      balance: null,
    }
    const text = renderSaleBill(bill)
    renderCard({ lines: cases.map(([quantity, unit]) => lineWith({ quantity, unit })) })
    const rows = screen.getAllByRole('listitem')
    rows.forEach((row) => {
      const shown = row.children[0]?.textContent ?? ''
      expect(shown.endsWith(`${NBSP}×`)).toBe(true)
      expect(text).toContain(shown.slice(0, -`${NBSP}×`.length))
    })
  })

  test('a quantity that cannot be read draws no quantity and no cross, and the rest of the line stays', () => {
    renderCard({ lines: [lineWith({ quantity: 1e21 })] })
    const row = screen.getByRole('listitem')
    expect(row.textContent).not.toContain('×')
    const parts = Array.from(row.children).map((child) => child.textContent)
    expect(parts).toEqual(['Blue Dream', `· ${money.money(2000)}`, money.money(10000)])
  })
})
