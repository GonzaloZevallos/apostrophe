/**
 * `SaleDetailCard` at its props seam, under the Business's Money format, read through the visible
 * text: each line's two rows (full name with the total, then "quantity × price" and the pricing-rule
 * word), the word per rule, Shipping and the Note, and the figures under a 60-character name and
 * nine-digit amounts. Layout is proved by the mobile walk, not here.
 */

import { render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import type { SaleLine } from '../../api/sales'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { moneyFormatter } from '../../format/money'
import SaleDetailCard, { type SaleDetailCardProps } from './SaleDetailCard'

const FORMAT = { symbol: '$', decimals: 0 }
const money = moneyFormatter(FORMAT)

function lineWith(overrides: Partial<SaleLine> = {}): SaleDetailCardProps['lines'][number] {
  return {
    product_name: 'Blue Dream',
    quantity: 5,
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

  test('a line reads the name, the total, then quantity × price with no unit', () => {
    renderCard()
    const row = screen.getByRole('listitem')
    expect(row.textContent).toBe(`Blue Dream${money.money(10000)}5 × ${money.money(2000)}`)
    expect(row.textContent).not.toMatch(/per gram|\/ ?g\b|por gramo/i)
  })

  test('a line with a rule reads the word after quantity × price', () => {
    renderCard({ lines: [lineWith({ pricing_rule: 'bulk' })] })
    expect(screen.getByRole('listitem').textContent).toBe(
      `Blue Dream${money.money(10000)}5 × ${money.money(2000)}bulk`,
    )
  })

  test('the name is whole and the figures are their own elements', () => {
    renderCard()
    expect(screen.getByText('Blue Dream')).toBeInTheDocument()
    expect(screen.getByText(`5 × ${money.money(2000)}`)).toBeInTheDocument()
    expect(screen.getByText(money.money(10000), { selector: 'li span' })).toBeInTheDocument()
  })
})

describe('the pricing-rule word', () => {
  test.each([
    ['bulk', null, 'bulk'],
    ['gift', null, 'gift'],
    ['special', null, 'special'],
    ['type', 'Mayoristas', 'Mayoristas'],
    ['vip', null, 'VIP'],
  ] as const)('a %s line shows its word', (rule, typeName, word) => {
    renderCard({ lines: [lineWith({ pricing_rule: rule, customer_type_name: typeName })] })
    expect(within(screen.getByRole('listitem')).getByText(word)).toBeInTheDocument()
  })

  test('a list line shows no word', () => {
    renderCard()
    const row = screen.getByRole('listitem')
    expect(within(row).queryByText('list')).not.toBeInTheDocument()
    expect(row.textContent).toBe(`Blue Dream${money.money(10000)}5 × ${money.money(2000)}`)
  })

  test('a gift line shows its stored zero total and gift', () => {
    renderCard({ lines: [lineWith({ pricing_rule: 'gift', line_total: 0 })] })
    const row = screen.getByRole('listitem')
    expect(within(row).getByText(money.money(0))).toBeInTheDocument()
    expect(within(row).getByText('gift')).toBeInTheDocument()
  })

  test('a special line shows its typed total, not quantity times price, and special', () => {
    renderCard({ lines: [lineWith({ pricing_rule: 'special', line_total: 7777 })] })
    const row = screen.getByRole('listitem')
    expect(within(row).getByText(money.money(7777))).toBeInTheDocument()
    expect(within(row).queryByText(money.money(10000))).not.toBeInTheDocument()
    expect(within(row).getByText('special')).toBeInTheDocument()
  })

  test('VIP shows only on the line stored with the vip rule', () => {
    renderCard({
      lines: [
        lineWith({ product_name: 'Plain' }),
        lineWith({ product_name: 'Cheaper', pricing_rule: 'vip' }),
        lineWith({ product_name: 'Typed', pricing_rule: 'type', customer_type_name: 'Mayoristas' }),
      ],
    })
    const [plain, vip, typed] = screen.getAllByRole('listitem')
    expect(within(plain!).queryByText('VIP')).not.toBeInTheDocument()
    expect(within(vip!).getByText('VIP')).toBeInTheDocument()
    expect(within(typed!).queryByText('VIP')).not.toBeInTheDocument()
  })

  test('each type line shows only the name stored on that line; the card reads no Customer', () => {
    renderCard({
      lines: [
        lineWith({ product_name: 'Uno', pricing_rule: 'type', customer_type_name: 'Mayoristas' }),
        lineWith({ product_name: 'Dos', pricing_rule: 'type', customer_type_name: 'Minoristas' }),
      ],
    })
    const [first, second] = screen.getAllByRole('listitem')
    expect(within(first!).getByText('Mayoristas')).toBeInTheDocument()
    expect(within(first!).queryByText('Minoristas')).not.toBeInTheDocument()
    expect(within(second!).getByText('Minoristas')).toBeInTheDocument()
    expect(within(second!).queryByText('Mayoristas')).not.toBeInTheDocument()
  })
    expect(screen.getByRole('listitem').textContent).toContain('Mayoristas')
    expect(screen.queryByText('Minoristas')).not.toBeInTheDocument()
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
  test('the whole name and each figure read in full', () => {
    const name = 'N'.repeat(60)
    renderCard({
      lines: [lineWith({ product_name: name, price_per_gram: 123456789, line_total: 987654321 })],
      shipping_charged: 111222333,
      total: 444555666,
    })
    expect(screen.getByText(name)).toBeInTheDocument()
    for (const text of [
      `5 × ${money.money(123456789)}`,
      money.money(987654321),
      money.money(111222333),
      money.money(444555666),
    ]) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
  })
})
