import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, test, vi } from 'vitest'
import SALE from '../api/fixtures/sale-detail.json'
import type { SaleDetail } from '../api/sales'
import { MoneyFormatProvider } from '../format/MoneyFormatProvider'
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
