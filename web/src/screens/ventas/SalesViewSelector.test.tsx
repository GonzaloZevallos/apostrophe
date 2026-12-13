/**
 * `SalesViewSelector` at its props seam (`today`, `count`, `sums`, `onChange`), by role and
 * accessible name, on the phone's Sheet: the five options, the range each pick reports from a
 * `today` that is not the system date, the field with and without a count, the totals in the
 * Business's Money format, and when `onChange` is and is not called.
 */

import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { renderForm } from '../../components/selectorTestKit'
import { stubViewport } from '../../test-viewport'
import SalesViewSelector, { type SalesViewSelectorProps } from './SalesViewSelector'
import type { SalesSums } from './salesSums'

// A Wednesday; the system clock says 2031 on purpose.
const WEDNESDAY = '2026-12-09'
const NEXT_DAY = '2026-12-10'
const NEXT_MONTH = '2027-01-02'

const sumsOf = (count: number, total: number): SalesSums => ({ count, total, unpaid: { count: 0, stillOwed: 0 } })
const DIGIT_OR_MONEY = /[\d$€£]/

beforeEach(() => {
  stubViewport('phone')
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2031-05-17T12:00:00Z'))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

interface HostProps extends Omit<SalesViewSelectorProps, 'today'> {
  days: string[]
  decimals?: number
}

/** The selector over a Money format, with two controls that stand for the parent: the day changing, and any rerender. */
function Host({ days, decimals = 0, ...props }: HostProps) {
  const [day, setDay] = useState(0)
  const [, setTick] = useState(0)
  return (
    <MoneyFormatProvider format={{ symbol: '$', decimals }}>
      <SalesViewSelector {...props} today={days[day] ?? WEDNESDAY} />
      <button type="button" onClick={() => setDay((n) => n + 1)}>
        Next day
      </button>
      <button type="button" onClick={() => setTick((n) => n + 1)}>
        Rerender
      </button>
    </MoneyFormatProvider>
  )
}

function setup(props: Partial<HostProps> = {}) {
  const onChange = vi.fn()
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  renderForm(<Host days={[WEDNESDAY, NEXT_DAY, NEXT_MONTH]} onChange={onChange} {...props} />)
  return { onChange, user }
}

const field = () => screen.getByRole('button', { name: /^View/ })

async function openSheet(user: ReturnType<typeof userEvent.setup>) {
  await user.click(field())
  return screen.getByRole('dialog')
}

async function pick(user: ReturnType<typeof userEvent.setup>, name: RegExp) {
  const dialog = await openSheet(user)
  await user.click(within(dialog).getByRole('button', { name }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
}

describe('the options', () => {
  test('the Sheet is titled View and offers the five views, in order, each with its description', async () => {
    const { user } = setup()
    const dialog = await openSheet(user)
    expect(within(dialog).getByText('View')).toBeInTheDocument()
    const rows = within(dialog)
      .getAllByRole('button')
      .map((button) => button.textContent ?? '')
      .filter((text) => text !== '' && text !== 'Close')
    expect(rows).toHaveLength(5)
    const expected: [string, string][] = [
      ['Today', 'Sales dated today'],
      ['Week', 'Monday to Sunday of this week'],
      ['Month', 'The current calendar month'],
      ['Dates', 'A range you choose'],
      ['Unpaid', 'Sales not paid in full, today only'],
    ]
    expected.forEach(([name, description], index) => {
      expect(rows[index]).toContain(name)
      expect(rows[index]).toContain(description)
      expect(rows[index]?.startsWith(name)).toBe(true)
    })
  })
})

describe('what a pick reports, from today and never from the clock', () => {
  test.each([
    ['Week', /^Week/, { kind: 'week', date_from: '2026-12-07', date_to: '2026-12-13' }],
    ['Month', /^Month/, { kind: 'month', date_from: '2026-12-01', date_to: '2026-12-31' }],
    ['Unpaid', /^Unpaid/, { kind: 'unpaid', date_from: WEDNESDAY, date_to: WEDNESDAY }],
    ['Dates', /^Dates/, { kind: 'dates', date_from: '2026-12-01', date_to: '2026-12-31' }],
  ])('%s', async (_name, row, expected) => {
    const { onChange, user } = setup()
    await pick(user, row)
    expect(onChange).toHaveBeenCalledExactlyOnceWith(expected)
  })

  test('Today, picked again after another view', async () => {
    const { onChange, user } = setup()
    await pick(user, /^Week/)
    await pick(user, /^Today/)
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'today', date_from: WEDNESDAY, date_to: WEDNESDAY })
  })
})

describe('the field', () => {
  test('holds the view name alone, with no digit and no currency symbol, until a count is given', () => {
    setup()
    expect(field()).toHaveAccessibleName('View Today')
    expect(field().textContent).toBe('Today')
    expect(field().textContent).not.toMatch(DIGIT_OR_MONEY)
  })

  test.each([12, 0])('holds the name and the count %i once it is given', (count) => {
    setup({ count })
    expect(field()).toHaveAccessibleName(`View Today · ${count}`)
    expect(field().textContent).toBe(`Today · ${count}`)
  })

  test('keeps the view name in the label after a pick', async () => {
    const { user } = setup({ count: 12 })
    await pick(user, /^Week/)
    expect(field()).toHaveAccessibleName('View Week · 12')
  })
})

describe('the totals on the lines', () => {
  test('a line with no sums shows no digit and no currency symbol', async () => {
    const { user } = setup({ sums: { week: sumsOf(3, 1234.5) } })
    const dialog = await openSheet(user)
    const today = within(dialog).getByRole('button', { name: /^Today/ })
    expect(today.textContent).not.toMatch(DIGIT_OR_MONEY)
    expect(within(dialog).getByRole('button', { name: /^Week/ }).textContent).toMatch(DIGIT_OR_MONEY)
  })

  test('no sums at all: the whole Sheet holds no digit and no currency symbol', async () => {
    const { user } = setup()
    const dialog = await openSheet(user)
    expect(dialog.textContent).not.toMatch(DIGIT_OR_MONEY)
  })

  test('a Money format with no decimals writes the total without them', async () => {
    const { user } = setup({ sums: { today: sumsOf(3, 1234.5), unpaid: sumsOf(1, 0) } })
    const dialog = await openSheet(user)
    expect(within(dialog).getByRole('button', { name: /^Today/ })).toHaveAccessibleName(expect.stringMatching(/^Today Sales dated today \$\s1\.235/))
    expect(within(dialog).getByRole('button', { name: /^Unpaid/ })).toHaveAccessibleName(expect.stringMatching(/^Unpaid Sales not paid in full, today only \$\s0/))
  })

  test('a Money format with two decimals writes them', async () => {
    const { user } = setup({ decimals: 2, sums: { month: sumsOf(3, 1234.5) } })
    const dialog = await openSheet(user)
    expect(within(dialog).getByRole('button', { name: /^Month/ })).toHaveAccessibleName(expect.stringMatching(/^Month The current calendar month \$\s1\.234,50/))
  })
})

describe('the Dates range', () => {
  const from = () => screen.getByLabelText('From')
  const to = () => screen.getByLabelText('To')

  test('shows no Dates fields until Dates is picked, and opens them on the month of today', async () => {
    const { user } = setup()
    expect(screen.queryByRole('group', { name: 'Date range' })).not.toBeInTheDocument()
    await pick(user, /^Dates/)
    expect(from()).toHaveValue('2026-12-01')
    expect(to()).toHaveValue('2026-12-31')
  })

  test('a valid edit is reported as the Dates view', async () => {
    const { onChange, user } = setup()
    await pick(user, /^Dates/)
    fireEvent.change(to(), { target: { value: '2027-01-15' } })
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'dates', date_from: '2026-12-01', date_to: '2027-01-15' })
  })

  test('an inverted range shows the message and reports nothing more', async () => {
    const { onChange, user } = setup()
    await pick(user, /^Dates/)
    onChange.mockClear()
    fireEvent.change(from(), { target: { value: '2027-02-01' } })
    expect(screen.getByText('The start date is after the end date. Showing the previous range.')).toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  })

  test('picking Dates again reports the range already entered, and the fields keep it', async () => {
    const { onChange, user } = setup()
    await pick(user, /^Dates/)
    fireEvent.change(to(), { target: { value: '2027-01-15' } })
    await pick(user, /^Dates/)
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'dates', date_from: '2026-12-01', date_to: '2027-01-15' })
    expect(to()).toHaveValue('2027-01-15')
  })

  test('returning from another view brings back the edited range, not an inverted draft', async () => {
    const { onChange, user } = setup()
    await pick(user, /^Dates/)
    fireEvent.change(from(), { target: { value: '2026-12-05' } })
    fireEvent.change(to(), { target: { value: '2026-12-06' } })
    fireEvent.change(from(), { target: { value: '2027-03-01' } })
    await pick(user, /^Week/)
    expect(screen.queryByRole('group', { name: 'Date range' })).not.toBeInTheDocument()
    await pick(user, /^Dates/)
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'dates', date_from: '2026-12-05', date_to: '2026-12-06' })
    expect(from()).toHaveValue('2026-12-05')
    expect(to()).toHaveValue('2026-12-06')
  })
})

describe('when onChange is called on a change of today', () => {
  test('mounting reports nothing', () => {
    const { onChange } = setup()
    expect(onChange).not.toHaveBeenCalled()
  })

  test('a rerender with the same today reports nothing', async () => {
    const { onChange, user } = setup()
    await user.click(screen.getByRole('button', { name: 'Rerender' }))
    expect(onChange).not.toHaveBeenCalled()
  })

  test('a new today reports the current view on the new day, once', async () => {
    const { onChange, user } = setup()
    await pick(user, /^Week/)
    onChange.mockClear()
    await user.click(screen.getByRole('button', { name: 'Next day' }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ kind: 'week', date_from: '2026-12-07', date_to: '2026-12-13' })
    await user.click(screen.getByRole('button', { name: 'Rerender' }))
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  test('a new today reports Today as the new day', async () => {
    const { onChange, user } = setup()
    await user.click(screen.getByRole('button', { name: 'Next day' }))
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ kind: 'today', date_from: NEXT_DAY, date_to: NEXT_DAY })
  })

  test('a new today on Dates reports nothing and keeps the range', async () => {
    const { onChange, user } = setup()
    await pick(user, /^Dates/)
    onChange.mockClear()
    await user.click(screen.getByRole('button', { name: 'Next day' }))
    await user.click(screen.getByRole('button', { name: 'Next day' }))
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByLabelText('From')).toHaveValue('2026-12-01')
    expect(screen.getByLabelText('To')).toHaveValue('2026-12-31')
  })

  test('a new today before the first pick of Dates: Dates then opens on the new month', async () => {
    const { onChange, user } = setup()
    await user.click(screen.getByRole('button', { name: 'Next day' }))
    await user.click(screen.getByRole('button', { name: 'Next day' }))
    onChange.mockClear()
    await pick(user, /^Dates/)
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ kind: 'dates', date_from: '2027-01-01', date_to: '2027-01-31' })
    expect(screen.getByLabelText('From')).toHaveValue('2027-01-01')
  })
})
