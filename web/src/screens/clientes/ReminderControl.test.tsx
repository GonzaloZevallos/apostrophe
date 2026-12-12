/**
 * `ReminderControl` at its props seam: Testing Library, handed what the screen hands the row. Its
 * four states (not ready, unbuilt, WhatsApp, share) are found by role and accessible name, and
 * differ only by element kind, `disabled` and `aria-busy`: the same slot class and the same name.
 * The text is the one `renderReminder` builds; the expected strings here are written out by hand.
 */

import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'
import type { MoneyFormat } from '../../format/money'
import { debtorOf, debtorWithoutPhone, typedDebtorWithPhone, unbuiltDebtor } from '../../test/debtors'
import type { Debtor } from '../../api/payments'
import ReminderControl from './ReminderControl'

const FORMAT: MoneyFormat = { symbol: '$', decimals: 0 }
const SLOT = 'debtor-row__reminder'

function text(name: string, balance: string, line: string): string {
  return `Hi ${name}, this is Green Shop. Your balance is ${balance}.\nSales with an amount still to pay:\n${line}\nThank you.`
}

function setup(debtor: Debtor, over: { fetching?: boolean; businessName?: string; moneyFormat?: MoneyFormat } = {}) {
  const share = vi.fn()
  const onUnbuilt = vi.fn()
  render(
    <MemoryRouter>
      <ReminderControl
        debtor={debtor}
        name={debtor.customer.name}
        businessName={'businessName' in over ? over.businessName : 'Green Shop'}
        moneyFormat={'moneyFormat' in over ? over.moneyFormat : FORMAT}
        fetching={over.fetching ?? false}
        share={share}
        onUnbuilt={onUnbuilt}
      />
    </MemoryRouter>,
  )
  return { share, onUnbuilt }
}

test('not ready while the debtors read is fetching: a disabled, busy button that does nothing', () => {
  const { share, onUnbuilt } = setup(typedDebtorWithPhone, { fetching: true })

  const control = screen.getByRole('button', { name: 'Remind Ana Pérez' })
  expect(control).toBeDisabled()
  expect(control).toHaveAttribute('aria-busy', 'true')
  expect(control).toHaveClass(SLOT)
  fireEvent.click(control)
  expect(share).not.toHaveBeenCalled()
  expect(onUnbuilt).not.toHaveBeenCalled()
})

test.each([
  ['the business name', { businessName: undefined }],
  ['the Money format', { moneyFormat: undefined }],
])('not ready while %s has not answered', (_what, over) => {
  setup(typedDebtorWithPhone, over)

  const control = screen.getByRole('button', { name: 'Remind Ana Pérez' })
  expect(control).toBeDisabled()
  expect(control).toHaveAttribute('aria-busy', 'true')
})

test('with a phone it is a link to the exact wa.me URL, in a new tab with no opener', () => {
  setup(typedDebtorWithPhone)

  const link = screen.getByRole('link', { name: 'Remind Ana Pérez' })
  const expected = text('Ana Pérez', '$ 15.000', 'Sale #3 · 01/08 · $ 9.000')
  expect(link).toHaveAttribute('href', `https://wa.me/59899123456?text=${encodeURIComponent(expected)}`)
  expect(link).toHaveAttribute('target', '_blank')
  expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  expect(link).toHaveClass(SLOT)
  expect(link).not.toHaveAttribute('aria-busy')
})

test('with a 2-decimal Money format the link carries the decimals', () => {
  setup(typedDebtorWithPhone, { moneyFormat: { symbol: '$', decimals: 2 } })

  const expected = text('Ana Pérez', '$ 15.000,00', 'Sale #3 · 01/08 · $ 9.000,00')
  expect(screen.getByRole('link', { name: 'Remind Ana Pérez' })).toHaveAttribute(
    'href',
    `https://wa.me/59899123456?text=${encodeURIComponent(expected)}`,
  )
})

test('a phone with no digits is the share state, not a link', () => {
  const { share } = setup(debtorOf({ customer: { id: 5, name: 'Dora', phone: '—' } }))

  expect(screen.queryByRole('link')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Remind Dora' }))
  expect(share).toHaveBeenCalledTimes(1)
})

test('without a phone a tap hands the Reminder text to share, once', () => {
  const { share, onUnbuilt } = setup(debtorWithoutPhone)

  const control = screen.getByRole('button', { name: 'Remind Beto Gómez' })
  expect(control).toBeEnabled()
  expect(control).not.toHaveAttribute('aria-busy')
  expect(control).toHaveClass(SLOT)
  fireEvent.click(control)

  expect(share).toHaveBeenCalledTimes(1)
  expect(share).toHaveBeenCalledWith(text('Beto Gómez', '$ 15.000', 'Sale #3 · 01/08 · $ 9.000'))
  expect(onUnbuilt).not.toHaveBeenCalled()
})

test('when the text cannot be built a tap calls onUnbuilt and never share, phone or not', () => {
  const { share, onUnbuilt } = setup(unbuiltDebtor)

  const control = screen.getByRole('button', { name: 'Remind Carla Ruiz' })
  expect(control).toBeEnabled()
  expect(control).toHaveClass(SLOT)
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
  fireEvent.click(control)

  expect(onUnbuilt).toHaveBeenCalledTimes(1)
  expect(share).not.toHaveBeenCalled()
})

test('lines that are null are unbuilt too', () => {
  const { share, onUnbuilt } = setup(debtorOf({ customer: { id: 6, name: 'Eva', phone: null }, still_owing: null }))

  fireEvent.click(screen.getByRole('button', { name: 'Remind Eva' }))
  expect(onUnbuilt).toHaveBeenCalledTimes(1)
  expect(share).not.toHaveBeenCalled()
})
