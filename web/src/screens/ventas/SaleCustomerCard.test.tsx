/**
 * `SaleCustomerCard` at its props seam, under the Business's Money format: what the user reads for each
 * Payment state, the order between the owed figure, the sentence and the customer name, the bar's
 * values, the no-customer name and the Assign button.
 */

import { render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { formatWeekdayDay } from '../../format/dates'
import SaleCustomerCard, { type SaleCustomerCardProps } from './SaleCustomerCard'

const FORMAT = { symbol: '$', decimals: 0 }
const DATE = '2026-09-14'

type Payment = SaleCustomerCardProps['payment']
const PAID: Payment = { payment_state: 'paid', still_owed: 0, paid: null, total: 11000, payment_method: null }
const UNPAID: Payment = { payment_state: 'unpaid', still_owed: 11000, paid: null, total: 11000, payment_method: null }
const PART: Payment = {
  payment_state: 'part_paid',
  still_owed: 4000,
  paid: 7000,
  total: 11000,
  payment_method: { id: 1, name: 'Cash', icon: 'banknote' },
}
const UNKNOWN: Payment = { payment_state: null, still_owed: null, paid: null, total: 11000, payment_method: null }

function renderCard(props: Partial<SaleCustomerCardProps> = {}) {
  return render(
    <MoneyFormatProvider format={FORMAT}>
      <SaleCustomerCard
        customerName="Ana Pérez"
        date={DATE}
        language="en"
        payment={PAID}
        assignDisabled={false}
        {...props}
      />
    </MoneyFormatProvider>,
  )
}

function before(first: HTMLElement, second: HTMLElement): boolean {
  return (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
}

function barOf(container: HTMLElement): HTMLElement | undefined {
  return Array.from(container.querySelectorAll<HTMLElement>('[aria-hidden="true"]')).find(
    (element) => element.style.getPropertyValue('--paid') !== '',
  )
}

describe('unpaid', () => {
  test('reads the owed figure, then the sentence, then the customer name, with no bar', () => {
    const { container } = renderCard({ payment: UNPAID })
    const figure = screen.getByText('$ 11.000')
    const sentence = screen.getByText('owed · nothing covered yet')
    const name = screen.getByText('Ana Pérez')
    expect(before(figure, sentence)).toBe(true)
    expect(before(sentence, name)).toBe(true)
    expect(barOf(container)).toBeUndefined()
  })
})

describe('part-paid', () => {
  test('reads the owed figure, then the sentence with the covered figure, then the name; the method is never named', () => {
    renderCard({ payment: PART })
    const figure = screen.getByText('$ 4.000')
    const covered = screen.getByText('$ 7.000')
    const sentence = covered.parentElement as HTMLElement
    expect(sentence).toHaveTextContent('still owed · $ 7.000 covered')
    expect(sentence).not.toHaveTextContent('Cash')
    expect(screen.queryByText(/Cash/)).not.toBeInTheDocument()
    expect(before(figure, sentence)).toBe(true)
    expect(before(sentence, screen.getByText('Ana Pérez'))).toBe(true)
  })

  test('draws an aria-hidden, text-free bar with the API\'s paid and total, between the sentence and the name', () => {
    const { container } = renderCard({ payment: PART })
    const bar = barOf(container)
    expect(bar).toBeDefined()
    expect(bar?.style.getPropertyValue('--paid')).toBe('7000')
    expect(bar?.style.getPropertyValue('--total')).toBe('11000')
    expect(bar?.textContent).toBe('')
    expect(before(screen.getByText('$ 7.000').parentElement as HTMLElement, bar as HTMLElement)).toBe(true)
    expect(before(bar as HTMLElement, screen.getByText('Ana Pérez'))).toBe(true)
  })
})

describe('paid', () => {
  test('reads the name first, then the paid sentence with its method, with no figure and no bar', () => {
    const { container } = renderCard({ payment: { ...PAID, payment_method: { id: 1, name: 'Cash', icon: 'banknote' } } })
    // The method is its own element inside the sentence, so the sentence is read whole.
    const sentence = screen.getByText((_, element) => element?.textContent === 'Paid · Cash' && element.children.length === 1)
    expect(within(sentence).getByText('Cash')).toBeInTheDocument()
    expect(before(screen.getByText('Ana Pérez'), sentence)).toBe(true)
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument()
    expect(barOf(container)).toBeUndefined()
  })

  test('without a method reads "Paid", its check hidden and beside the sentence', () => {
    const { container } = renderCard()
    const sentence = screen.getByText('Paid')
    const check = sentence.previousElementSibling as HTMLElement
    expect(check).toHaveAttribute('aria-hidden', 'true')
    expect(check.textContent).toBe('')
    expect(container.contains(check)).toBe(true)
  })
})

describe('unknown', () => {
  test('reads the name, then "Payment can\'t be shown", with no figure and no bar', () => {
    const { container } = renderCard({ payment: UNKNOWN })
    expect(before(screen.getByText('Ana Pérez'), screen.getByText("Payment can't be shown"))).toBe(true)
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument()
    expect(barOf(container)).toBeUndefined()
  })
})

describe('with no customer', () => {
  test('reads "No customer" then the payment text, then Assign customer', () => {
    renderCard({ customerName: null, onAssign: () => undefined })
    const name = screen.getByText('No customer')
    const sentence = screen.getByText('Paid')
    const assign = screen.getByRole('button', { name: 'Assign customer' })
    expect(before(name, sentence)).toBe(true)
    expect(before(sentence, assign)).toBe(true)
    expect(assign).toBeEnabled()
  })

  test('Assign customer is disabled when assignDisabled is true', () => {
    renderCard({ customerName: null, onAssign: () => undefined, assignDisabled: true })
    expect(screen.getByRole('button', { name: 'Assign customer' })).toBeDisabled()
  })

  test('without onAssign there is no button', () => {
    renderCard({ customerName: null })
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('with a customer', () => {
  test('the avatar holds the initials and there is no Assign button', () => {
    renderCard({ onAssign: () => undefined })
    expect(screen.getByText('AP')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('button', { name: 'Assign customer' })).not.toBeInTheDocument()
  })

  test('the name is plain text, not a link', () => {
    renderCard()
    expect(screen.getByText('Ana Pérez')).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  test('the date line is exactly the weekday and day', () => {
    renderCard()
    expect(screen.getByText(formatWeekdayDay(DATE, 'en'))).toBeInTheDocument()
  })
})
