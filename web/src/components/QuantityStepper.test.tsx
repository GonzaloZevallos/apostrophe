import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { STOCK_TEXT } from '../copy/stock'
import { SALE_BILL_TEXT } from '../copy/sales'
import { formatQuantityInput, ONE_UNIT, parseQuantityInput, STOCK_UNIT, type Hundredths } from '../domain/stockUnit'
import type { StockOrigin } from '../domain/stepQuantity'
import QuantityStepper from './QuantityStepper'

function Host({ origin, initial = '' }: { origin: StockOrigin; initial?: string }) {
  const [text, setText] = useState(initial)
  return <QuantityStepper origin={origin} value={text} onChange={setText} />
}

/** A quantity made the only way a test makes one: from what a person would type. */
function quantity(typed: string): Hundredths {
  const parsed = parseQuantityInput(typed)
  if (parsed.kind !== 'value') throw new Error('the typed quantity must parse')
  return parsed.value
}

test('typing a quantity then One less shows it one unit lower, typed text kept until a step', async () => {
  render(<Host origin="adjustment" />)
  const field = screen.getByRole('textbox')
  await userEvent.type(field, '3,50')
  expect(field).toHaveValue('3,50')
  await userEvent.click(screen.getByRole('button', { name: STOCK_TEXT.oneLess }))
  expect(field).toHaveValue(formatQuantityInput(quantity('2,50')))
})

test('One more from empty shows one unit', async () => {
  render(<Host origin="purchase" />)
  await userEvent.click(screen.getByRole('button', { name: STOCK_TEXT.oneMore }))
  expect(screen.getByRole('textbox')).toHaveValue(formatQuantityInput(ONE_UNIT))
})

test('on a purchase One less is disabled at one unit, and One more is not', () => {
  render(<Host origin="purchase" initial={formatQuantityInput(ONE_UNIT)} />)
  expect(screen.getByRole('button', { name: STOCK_TEXT.oneLess })).toBeDisabled()
  expect(screen.getByRole('button', { name: STOCK_TEXT.oneMore })).toBeEnabled()
})

test('both buttons are disabled, not hidden, when the text is not a quantity', () => {
  render(<Host origin="adjustment" initial="abc" />)
  expect(screen.getByRole('button', { name: STOCK_TEXT.oneLess })).toBeDisabled()
  expect(screen.getByRole('button', { name: STOCK_TEXT.oneMore })).toBeDisabled()
})

test('the field opens a decimal keyboard, has no autocomplete and shows the unit beside it', () => {
  render(<Host origin="harvest" />)
  const field = screen.getByRole('textbox')
  expect(field).toHaveAttribute('inputmode', 'decimal')
  expect(field).toHaveAttribute('autocomplete', 'off')
  expect(screen.getByText(String(SALE_BILL_TEXT[STOCK_UNIT.labelKey]))).toBeInTheDocument()
})
