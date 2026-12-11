/**
 * `EntrySummary` at the component seam: Testing Library, through the rendered text and the date
 * input. The amount is `unitCost` written in the Business's Money format (never a literal symbol),
 * a new entry draws nothing before a valid quantity, and an edit refuses a day after today.
 */

import { fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { gramsToHundredths } from '../../domain/stockUnit'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { toMinorUnits } from '../../format/parse'
import EntrySummary, { type DatePick } from './EntrySummary'

const TODAY = '2026-11-25'
const FUTURE = 'That date is after today. Pick today or an earlier day.'

function inMoney(decimals: number, children: ReactNode) {
  return <MoneyFormatProvider format={{ symbol: 'US$', decimals }}>{children}</MoneyFormatProvider>
}

function newEntry(decimals: number, grams: number | null, cost: number | null) {
  const quantity = grams === null ? null : gramsToHundredths(String(grams))
  render(inMoney(decimals, <EntrySummary mode="new" quantity={quantity} cost={cost === null ? null : toMinorUnits(cost, 0)} />))
}

describe('a new entry', () => {
  test.each([
    ['5 over 2 is 2,5 and rounds up', 5, 2, 'That is US$ 3 each · date: today'],
    ['1000 over 3 is 333,33 and rounds down', 1000, 3, 'That is US$ 333 each · date: today'],
  ])('at 0 decimals, %s', (_name, cost, grams, expected) => {
    newEntry(0, grams, cost)
    expect(screen.getByText(expected)).toBeInTheDocument()
  })

  test('at 2 decimals, half a minor unit rounds up to 0,01', () => {
    newEntry(2, 2, 1)
    expect(screen.getByText('That is US$ 0,01 each · date: today')).toBeInTheDocument()
  })

  test('shows no amount and no error when the unit cost rounds to nothing', () => {
    newEntry(0, 10_000_000, 1)
    expect(screen.getByText('Date: today')).toBeInTheDocument()
    expect(screen.queryByText(/That is/)).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test.each([
    ['no cost', null],
    ['a cost of 0', 0],
  ])('shows "Date: today" alone with %s', (_name, cost) => {
    newEntry(0, 2, cost)
    expect(screen.getByText('Date: today')).toBeInTheDocument()
    expect(screen.queryByText(/That is/)).not.toBeInTheDocument()
  })

  test('shows nothing before the quantity is valid', () => {
    newEntry(0, null, 500)
    expect(screen.queryByText(/date: today/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/That is/)).not.toBeInTheDocument()
  })
})

describe('an edit', () => {
  function editing(onDate: (pick: DatePick) => void, date = '2026-11-03') {
    const view = render(<EntrySummary mode="edit" date={date} today={TODAY} onDate={onDate} />)
    return { ...view, input: screen.getByLabelText('Date') }
  }

  test('shows the entry\'s own date in a date input capped at today, and no amount', () => {
    const { input } = editing(vi.fn())
    expect(screen.getByText('03/11')).toBeInTheDocument()
    expect(input).toHaveValue('2026-11-03')
    expect(input).toHaveAttribute('max', TODAY)
    expect(input).toHaveAttribute('autocomplete', 'off')
    expect(screen.queryByText(/That is/)).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test('rejects a day after today with the inline message and reports it as future', () => {
    const onDate = vi.fn()
    const { input } = editing(onDate)
    fireEvent.change(input, { target: { value: '2026-11-26' } })
    expect(screen.getByRole('alert')).toHaveTextContent(FUTURE)
    expect(onDate).toHaveBeenCalledExactlyOnceWith({ kind: 'future' })
    expect(input).toHaveValue('2026-11-03')
  })

  test('the date input is described by the refusal while it shows, and by nothing after', () => {
    const { input } = editing(vi.fn())
    expect(input).not.toHaveAttribute('aria-describedby')
    fireEvent.change(input, { target: { value: '2026-11-26' } })
    expect(input).toHaveAccessibleDescription(FUTURE)
    expect(input.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id)
    fireEvent.change(input, { target: { value: TODAY } })
    expect(input).not.toHaveAttribute('aria-describedby')
  })

  test('a valid pick clears the message and reports the day', () => {
    const onDate = vi.fn()
    const { input } = editing(onDate)
    fireEvent.change(input, { target: { value: '2026-11-26' } })
    fireEvent.change(input, { target: { value: TODAY } })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(onDate).toHaveBeenLastCalledWith({ kind: 'valid', date: TODAY })
  })

  test('a different date prop clears the message', () => {
    const { input, rerender } = editing(vi.fn())
    fireEvent.change(input, { target: { value: '2026-11-26' } })
    expect(screen.getByRole('alert')).toBeInTheDocument()
    rerender(<EntrySummary mode="edit" date="2026-11-10" today={TODAY} onDate={vi.fn()} />)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test('an empty value shows no message and reports nothing', () => {
    const onDate = vi.fn()
    const { input } = editing(onDate)
    fireEvent.change(input, { target: { value: '' } })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(onDate).not.toHaveBeenCalled()
  })
})
