/**
 * `SalesDatesFields` at its props seam (`initial`, `onRange`), by role and label: it opens on the
 * range it is given, reports only a valid range, and says why when the start is after the end.
 */

import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import SalesDatesFields from './SalesDatesFields'

const MESSAGE = 'The start date is after the end date. Showing the previous range.'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2031-05-17T12:00:00Z'))
})
afterEach(() => vi.useRealTimers())

function setup() {
  const onRange = vi.fn()
  render(<SalesDatesFields initial={{ start: '2026-12-01', end: '2026-12-31' }} onRange={onRange} />)
  const from = screen.getByLabelText('From')
  const to = screen.getByLabelText('To')
  return { onRange, from, to }
}

describe('SalesDatesFields', () => {
  test('two date fields in a named group, open on the initial range, with no limit and no autofill', () => {
    const { from, to } = setup()
    expect(screen.getByRole('group', { name: 'Date range' })).toBeInTheDocument()
    expect(from).toHaveValue('2026-12-01')
    expect(to).toHaveValue('2026-12-31')
    for (const field of [from, to]) {
      expect(field).toHaveAttribute('type', 'date')
      expect(field).toHaveAttribute('autocomplete', 'off')
      expect(field).not.toHaveAttribute('min')
      expect(field).not.toHaveAttribute('max')
    }
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  test('a valid edit reports the new range, with no confirm step', () => {
    const { onRange, to } = setup()
    fireEvent.change(to, { target: { value: '2027-02-10' } })
    expect(onRange).toHaveBeenCalledExactlyOnceWith({ start: '2026-12-01', end: '2027-02-10' })
  })

  test('one day, From equal to To, is valid', () => {
    const { onRange, from, to } = setup()
    fireEvent.change(to, { target: { value: '2026-12-01' } })
    expect(onRange).toHaveBeenLastCalledWith({ start: '2026-12-01', end: '2026-12-01' })
    fireEvent.change(from, { target: { value: '2026-12-01' } })
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument()
  })

  test('From after To shows the message, ties it to both fields and reports nothing', () => {
    const { onRange, from, to } = setup()
    fireEvent.change(from, { target: { value: '2027-01-05' } })
    const message = screen.getByText(MESSAGE)
    expect(message).toBeInTheDocument()
    expect(from).toHaveAccessibleDescription(MESSAGE)
    expect(to).toHaveAccessibleDescription(MESSAGE)
    expect(onRange).not.toHaveBeenCalled()
  })

  test('fixing the inverted range clears the message and reports the new range', () => {
    const { onRange, from, to } = setup()
    fireEvent.change(from, { target: { value: '2027-01-05' } })
    fireEvent.change(to, { target: { value: '2027-01-20' } })
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument()
    expect(onRange).toHaveBeenCalledExactlyOnceWith({ start: '2027-01-05', end: '2027-01-20' })
  })

  test('a blank date shows no message and reports nothing', () => {
    const { onRange, from, to } = setup()
    fireEvent.change(from, { target: { value: '' } })
    fireEvent.change(to, { target: { value: '' } })
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(onRange).not.toHaveBeenCalled()
  })

  test('a start after a blank end is not an inverted range: no message, nothing reported', () => {
    const { onRange, from, to } = setup()
    fireEvent.change(to, { target: { value: '' } })
    fireEvent.change(from, { target: { value: '2027-05-05' } })
    expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument()
    expect(onRange).not.toHaveBeenCalled()
  })
})
