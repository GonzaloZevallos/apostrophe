import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, test, vi } from 'vitest'
import SALE from '../api/fixtures/sale-detail.json'
import type { SaleDetail } from '../api/sales'
import { MoneyFormatProvider } from '../format/MoneyFormatProvider'
import { DETAIL_VOID_LONG } from '../mobile-standard/statesSales'
import VoidSaleConfirm from './VoidSaleConfirm'

const UNDONE = "This can't be undone."

/** The fixture's sale with whatever `changes` says, readable or not. */
function saleWith(changes: Record<string, unknown>): SaleDetail {
  const sale: SaleDetail = JSON.parse(JSON.stringify(SALE))
  return Object.assign(sale, changes)
}

const paidOnTheSpot = (amount: unknown, method: unknown) => ({
  void_effect: { on_the_spot: { amount, method }, balance_after: null },
})

interface Answers {
  onConfirm?: () => void
  onCancel?: () => void
  returnFocusTo?: { current: HTMLElement | null }
}

/** For a "$"/0-decimals Business. */
function renderConfirm(sale: SaleDetail, { onConfirm = () => undefined, onCancel = () => undefined, returnFocusTo }: Answers = {}) {
  return render(
    <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>
      <VoidSaleConfirm
        sale={sale}
        onConfirm={onConfirm}
        onCancel={onCancel}
        returnFocusTo={returnFocusTo ?? createRef<HTMLElement>()}
      />
    </MoneyFormatProvider>,
  )
}

/** What stands under the question, each element's text in order; each must be a detail line. */
function detailLines(): (string | null)[] {
  const question = screen.getByText(/^Delete the sale of/)
  const lines = Array.from(question.parentElement?.children ?? []).slice(1)
  for (const line of lines) {
    expect(line.tagName).toBe('SPAN')
    expect(line).toHaveClass('confirmacion__detalle', { exact: true })
  }
  return lines.map((line) => line.textContent)
}

/** A Sale of `Ana Ruiz` paid on the spot, whose Balance after the Void is `balance` and `standing`. */
const balanceAfter = (balance: unknown, standing: unknown) => ({
  customer: { id: 1, name: 'Ana Ruiz', vip: false },
  void_effect: { on_the_spot: { amount: 11000, method: 'Cash' }, balance_after: { balance, standing } },
})

/** `balanceAfter` with its `on_the_spot` replaced whole. */
function withOnTheSpot(on_the_spot: unknown) {
  const changes = balanceAfter(4000, 'owes')
  return { ...changes, void_effect: { ...changes.void_effect, on_the_spot } }
}

const PAYMENT = 'Its payment of $\u00a011.000 (Cash) is deleted too.'

describe('the Balance line', () => {
  test.each([
    ['owes, the same Balance as before since the Sale was paid in full', balanceAfter(4000, 'owes'), 'Ana Ruiz will owe you $\u00a04.000.'],
    ['credit, shown as positive', balanceAfter(-7000, 'credit'), 'Ana Ruiz will have a credit of $\u00a07.000.'],
    ['settled', balanceAfter(0, 'settled'), 'Ana Ruiz will owe you nothing.'],
    ['owes with a negative figure, which follows the standing', balanceAfter(-4000, 'owes'), 'Ana Ruiz will owe you $\u00a04.000.'],
    ['credit with a positive figure', balanceAfter(7000, 'credit'), 'Ana Ruiz will have a credit of $\u00a07.000.'],
    ['settled with a figure that is not zero', balanceAfter(4000, 'settled'), 'Ana Ruiz will owe you nothing.'],
  ])('stands between the payment and "This can\'t be undone." with %s', (_name, changes, line) => {
    renderConfirm(saleWith(changes))

    expect(detailLines()).toEqual([PAYMENT, line, UNDONE])
  })
})

/** `balanceAfter` with its `balance_after` replaced whole. */
function withBalanceAfter(balance_after: unknown) {
  const changes = balanceAfter(4000, 'owes')
  return { ...changes, void_effect: { ...changes.void_effect, balance_after } }
}

const named = (customer: unknown) => ({ ...balanceAfter(4000, 'owes'), customer })

const UNREADABLE_BALANCES: [string, unknown][] = [
  ['null', null],
  ['a numeric string', '4000'],
  ['NaN', Number.NaN],
  ['infinite', Number.POSITIVE_INFINITY],
]

describe('no readable Balance line', () => {
  test.each<[string, Record<string, unknown>]>([
    ['the Sale has no Customer, though a figure arrives', named(null)],
    ['the Customer is absent', named(undefined)],
    ['the Customer is not an object', named('Ana Ruiz')],
    ['the Customer has no name', named({ id: 1 })],
    ['the name is blank', named({ name: '  ' })],
    ['the name is not text', named({ name: 7 })],
    ...['owes', 'credit', 'settled'].flatMap((standing) =>
      UNREADABLE_BALANCES.map(([what, balance]): [string, Record<string, unknown>] => [
        `the balance is ${what} with ${standing}`,
        balanceAfter(balance, standing),
      ]),
    ),
    ['the balance is zero with owes', balanceAfter(0, 'owes')],
    ['the balance shows as zero with owes', balanceAfter(0.4, 'owes')],
    ['the balance is zero with credit', balanceAfter(0, 'credit')],
    ['the balance shows as zero with credit', balanceAfter(-0.4, 'credit')],
    ['the standing is unknown', balanceAfter(4000, 'overdue')],
    ['the standing is toString', balanceAfter(4000, 'toString')],
    ['the standing is constructor', balanceAfter(4000, 'constructor')],
    ['the standing is null', balanceAfter(4000, null)],
    ['the standing is absent', withBalanceAfter({ balance: 4000 })],
    ['the balance is absent', withBalanceAfter({ standing: 'settled' })],
    ['balance_after is null', withBalanceAfter(null)],
    ['balance_after is absent', withBalanceAfter(undefined)],
    ['balance_after is not an object', withBalanceAfter('owes')],
  ])('keeps only the payment line when %s, and Yes, void stays enabled', (_name, changes) => {
    renderConfirm(saleWith(changes))

    expect(detailLines()).toEqual([PAYMENT, UNDONE])
    expect(screen.getByRole('button', { name: 'Yes, void' })).toBeEnabled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test.each<[string, unknown]>([
    ['unreadable', { amount: 'a lot', method: 'Cash' }],
    ['absent', null],
  ])('is not needed for the Balance line: it stays when the payment is %s', (_name, on_the_spot) => {
    renderConfirm(saleWith(withOnTheSpot(on_the_spot)))

    expect(detailLines()).toEqual(['Ana Ruiz will owe you $\u00a04.000.', UNDONE])
  })

  test.each<[string, unknown]>([
    ['absent', undefined],
    ['null', null],
    ['not an object', 'balance_after'],
  ])('leaves no line at all when void_effect is %s', (_name, voidEffect) => {
    renderConfirm(saleWith({ ...balanceAfter(4000, 'owes'), void_effect: voidEffect }))

    expect(detailLines()).toEqual([UNDONE])
    expect(screen.getByRole('button', { name: 'Yes, void' })).toBeEnabled()
  })
})

test('reads the three lines of the long walked stub whole', () => {
  renderConfirm(DETAIL_VOID_LONG)

  const { name } = DETAIL_VOID_LONG.customer
  const method = DETAIL_VOID_LONG.payment_method?.name
  expect(detailLines()).toEqual([
    `Its payment of $\u00a0987.654.321 (${method}) is deleted too.`,
    `${name} will have a credit of $\u00a0999.999.999.`,
    UNDONE,
  ])
})

describe('a readable On-the-spot payment', () => {
  test.each([
    ['paid in full', paidOnTheSpot(11000, 'Cash'), 'Its payment of $\u00a011.000 (Cash) is deleted too.'],
    ['paid in part, so not the total', paidOnTheSpot(4000, 'Bank transfer'), 'Its payment of $\u00a04.000 (Bank transfer) is deleted too.'],
    [
      'on a Sale with no Customer',
      { customer: null, ...paidOnTheSpot(11000, 'Cash') },
      'Its payment of $\u00a011.000 (Cash) is deleted too.',
    ],
  ])('is named before "This can\'t be undone." when %s', (_name, changes, line) => {
    renderConfirm(saleWith(changes))

    expect(detailLines()).toEqual([line, UNDONE])
  })
})

describe('no readable On-the-spot payment', () => {
  test.each<[string, unknown]>([
    ['there is none', { on_the_spot: null, balance_after: null }],
    ['the amount is null', paidOnTheSpot(null, 'Cash').void_effect],
    ['the method is null', paidOnTheSpot(5000, null).void_effect],
    ['the amount is a numeric string', paidOnTheSpot('5000', 'Cash').void_effect],
    ['the amount is text', paidOnTheSpot('a lot', 'Cash').void_effect],
    ['the amount is NaN', paidOnTheSpot(Number.NaN, 'Cash').void_effect],
    ['the amount is infinite', paidOnTheSpot(Number.POSITIVE_INFINITY, 'Cash').void_effect],
    ['the amount is zero', paidOnTheSpot(0, 'Cash').void_effect],
    ['the amount is negative', paidOnTheSpot(-5000, 'Cash').void_effect],
    ['the amount shows as zero', paidOnTheSpot(0.4, 'Cash').void_effect],
    ['the method is blank', paidOnTheSpot(5000, '  ').void_effect],
    ['the method is not text', paidOnTheSpot(5000, 3).void_effect],
    ['the payment is empty', { on_the_spot: {} }],
    ['the payment is not an object', { on_the_spot: 'Cash' }],
    ['void_effect is empty', {}],
    ['void_effect is null', null],
    ['void_effect is not an object', 'on_the_spot'],
    ['void_effect is absent', undefined],
  ])('leaves out only the payment line when %s, and Yes, void stays enabled', (_name, voidEffect) => {
    renderConfirm(saleWith({ void_effect: voidEffect }))

    expect(detailLines()).toEqual([UNDONE])
    expect(screen.getByRole('button', { name: 'Yes, void' })).toBeEnabled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

test('asks the question and hands each answer to its callback', async () => {
  const user = userEvent.setup()
  const onConfirm = vi.fn()
  const onCancel = vi.fn()
  renderConfirm(saleWith({}), { onConfirm, onCancel })

  expect(screen.getByRole('alertdialog')).toHaveAccessibleName(
    'Delete the sale of $ 11.000 from 14/09? 3,5\u00a0g go back to stock.',
  )
  await user.click(screen.getByRole('button', { name: 'No, keep it' }))
  expect(onCancel).toHaveBeenCalledOnce()
  expect(onConfirm).not.toHaveBeenCalled()

  await user.click(screen.getByRole('button', { name: 'Yes, void' }))
  expect(onConfirm).toHaveBeenCalledOnce()
})

test('gives the focus back to returnFocusTo when it goes away', () => {
  const button = document.body.appendChild(document.createElement('button'))
  const { unmount } = renderConfirm(saleWith({}), { returnFocusTo: { current: button } })

  unmount()

  expect(button).toHaveFocus()
  button.remove()
})
