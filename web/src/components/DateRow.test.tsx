/**
 * `DateRow` at the component seam: Testing Library, through what the user sees and does. The row says
 * "Today dd/mm", dd/mm or dd/mm/aaaa, the date input is named by the label, and the row only reports
 * days it accepts.
 */

import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState, type ComponentProps } from 'react'
import { describe, expect, test, vi } from 'vitest'
import DateRow from './DateRow'

const TODAY = '2026-11-25'

type Props = ComponentProps<typeof DateRow>

const input = () => screen.getByLabelText<HTMLInputElement>('Date')

function shown(props: Partial<Props> = {}) {
  const all: Props = { value: '2026-11-03', today: TODAY, label: 'Date', onChange: () => {}, ...props }
  const view = render(<DateRow {...all} />)
  return { ...view, update: (next: Partial<Props>) => view.rerender(<DateRow {...all} {...next} />) }
}

const type = (value: string) => fireEvent.change(input(), { target: { value } })

describe('the text', () => {
  test.each([
    ['today', TODAY, 'Today 25/11'],
    ['another day of this year', '2026-11-03', '03/11'],
    ['a day of another year', '2025-10-15', '15/10/2025'],
  ])('reads %s', (_name, value, text) => {
    shown({ value })
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(input()).toHaveAccessibleDescription(text)
  })

  test('an empty value shows only the label, with no description', () => {
    shown({ value: '' })
    expect(input()).toHaveValue('')
    expect(input()).not.toHaveAttribute('aria-describedby')
    expect(screen.queryByText(/\d\d\/\d\d/)).not.toBeInTheDocument()
  })
})

describe('the field', () => {
  test('is a date input named by the label, with autocomplete off and no implicit limit', () => {
    shown()
    expect(input()).toHaveAccessibleName('Date')
    expect(input()).toHaveAttribute('type', 'date')
    expect(input()).toHaveAttribute('autocomplete', 'off')
    expect(input()).toHaveValue('2026-11-03')
    expect(input()).not.toHaveAttribute('max')
    expect(input()).not.toHaveAttribute('min')
    expect(input()).not.toBeRequired()
    expect(input()).toBeEnabled()
    expect(input()).not.toHaveAttribute('aria-invalid')
  })

  test('carries its limits, required and disabled to the input', () => {
    shown({ min: '2026-01-01', max: TODAY, required: true, disabled: true })
    expect(input()).toHaveAttribute('min', '2026-01-01')
    expect(input()).toHaveAttribute('max', TODAY)
    expect(input()).toBeRequired()
    expect(input()).toBeDisabled()
  })

  test('describes the input by the day, then describedBy, then the error, and marks it invalid', () => {
    render(<p id="hint">A hint</p>)
    shown({ describedBy: 'hint', error: 'Pick another day' })
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Pick another day')
    expect(input()).toHaveAccessibleDescription('03/11 A hint Pick another day')
    expect(input().getAttribute('aria-describedby')?.split(' ').slice(1)).toEqual(['hint', alert.id])
    expect(input()).toHaveAttribute('aria-invalid', 'true')
  })

  test('keeps the same input when an error appears', () => {
    const { update } = shown()
    const before = input()
    update({ error: 'Pick another day' })
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(input()).toBe(before)
  })
})

describe('what it accepts', () => {
  const limits = { min: '2026-11-01', max: TODAY }

  test.each([
    ['the first day of the range', '2026-11-01'],
    ['the last day of the range', TODAY],
  ])('reports %s', (_name, typed) => {
    const onChange = vi.fn()
    shown({ ...limits, onChange })
    type(typed)
    expect(onChange).toHaveBeenCalledExactlyOnceWith(typed)
  })

  test.each([
    ['a day before min', '2026-10-31'],
    ['a day after max', '2026-11-26'],
    ['an unreal day', '10000-01-01'],
  ])('does not report %s', (_name, typed) => {
    const onChange = vi.fn()
    shown({ ...limits, onChange })
    type(typed)
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByText('03/11')).toBeInTheDocument()
  })

  test('reports an empty value only with allowEmpty', () => {
    const onChange = vi.fn()
    shown({ onChange })
    type('')
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByText('03/11')).toBeInTheDocument()
  })

  test('with allowEmpty, clearing the input reports an empty value', () => {
    const onChange = vi.fn()
    shown({ onChange, allowEmpty: true })
    type('')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('')
  })
})

/** `DateRow` with a caller that takes each reported day as its new value. */
function Caller({ onChange, value: first, ...rest }: Props) {
  const [value, setValue] = useState(first)
  return (
    <DateRow
      {...rest}
      value={value}
      onChange={(day) => {
        onChange(day)
        setValue(day)
      }}
    />
  )
}

const leave = () => fireEvent.blur(input())

/** jsdom has no `badInput`: the date the person is still typing. */
function halfTyped() {
  Object.defineProperty(input(), 'validity', { configurable: true, value: { badInput: true } })
}

describe('the draft', () => {
  const YEARS = ['0002-11-03', '0020-11-03', '0202-11-03', '2026-11-04']

  test('keeps each unfinished year in the input against a min, and judges none of them', () => {
    const onChange = vi.fn()
    const onRefused = vi.fn()
    render(<Caller value="2026-11-03" today={TODAY} min="2026-01-01" label="Date" onChange={onChange} onRefused={onRefused} />)
    for (const year of YEARS) {
      type(year)
      expect(input()).toHaveValue(year)
    }
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-11-04')
    expect(onRefused).not.toHaveBeenCalled()
    expect(screen.getByText('04/11')).toBeInTheDocument()
  })

  test('without a min each unfinished year is a day, and the input is never wiped', () => {
    const onChange = vi.fn()
    render(<Caller value="2026-11-03" today={TODAY} max={TODAY} label="Date" onChange={onChange} />)
    for (const year of YEARS) {
      type(year)
      expect(input()).toHaveValue(year)
    }
    expect(onChange.mock.calls).toEqual(YEARS.map((year) => [year]))
    expect(screen.getByText('04/11')).toBeInTheDocument()
  })

  test('31/12 then 31/01 against a max ends on 31/01', () => {
    const onChange = vi.fn()
    render(<Caller value="2026-11-03" today={TODAY} max={TODAY} label="Date" onChange={onChange} />)
    type('2026-12-31')
    expect(input()).toHaveValue('2026-12-31')
    expect(screen.getByText('03/11')).toBeInTheDocument()
    type('2026-01-31')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-01-31')
    expect(input()).toHaveValue('2026-01-31')
  })

  test('a changed value drops the draft', () => {
    const { update } = shown({ max: TODAY, onRefused: () => {} })
    type('2026-12-31')
    update({ value: '2026-11-10' })
    expect(input()).toHaveValue('2026-11-10')
  })

  test('a refused day stays through blur when the caller takes refusals', () => {
    shown({ max: TODAY, onRefused: () => {} })
    type('2026-12-31')
    leave()
    expect(input()).toHaveValue('2026-12-31')
    expect(screen.getByText('03/11')).toBeInTheDocument()
  })

  test.each([
    ['a day after max', '2026-12-31'],
    ['an empty input', ''],
  ])('without onRefused, blur drops %s', (_name, typed) => {
    const onChange = vi.fn()
    shown({ max: TODAY, onChange })
    type(typed)
    leave()
    expect(input()).toHaveValue('2026-11-03')
    expect(onChange).not.toHaveBeenCalled()
  })

  test('blur writes an empty value back over a half-typed date', () => {
    shown({ value: '' })
    halfTyped()
    const written = vi.spyOn(input(), 'value', 'set')
    leave()
    expect(written).toHaveBeenCalledWith('')
  })

  test('an empty value reported while the date is half typed never reaches onChange, even with allowEmpty', () => {
    const onChange = vi.fn()
    shown({ allowEmpty: true, onChange })
    halfTyped()
    type('')
    expect(onChange).not.toHaveBeenCalled()
    expect(input()).toHaveValue('')
  })
})

describe('refusals', () => {
  const limits = { min: '2026-01-01', max: TODAY }

  test.each([
    ['future', '2026-11-26'],
    ['past', '2025-12-31'],
    ['past', '1000-01-01'],
  ])('reports a %s day as soon as it is typed, and only once', (reason, typed) => {
    const onChange = vi.fn()
    const onRefused = vi.fn()
    shown({ ...limits, onChange, onRefused })
    type(typed)
    expect(onRefused).toHaveBeenCalledExactlyOnceWith(reason)
    leave()
    expect(onRefused).toHaveBeenCalledOnce()
    expect(onChange).not.toHaveBeenCalled()
  })

  test('judges a day with a year under 1000 on blur, once', () => {
    const onRefused = vi.fn()
    shown({ ...limits, onRefused })
    type('0999-01-01')
    expect(onRefused).not.toHaveBeenCalled()
    leave()
    leave()
    expect(onRefused).toHaveBeenCalledExactlyOnceWith('past')
    expect(input()).toHaveValue('0999-01-01')
  })

  test.each([
    ['emptied', '', false],
    ['half typed', '', true],
    ['unreal', '10000-01-01', false],
  ])('after a refusal, leaving the input %s gives the value back to the caller once', (_name, typed, partial) => {
    const onChange = vi.fn()
    shown({ ...limits, onChange, onRefused: () => {} })
    type('2026-12-31')
    if (partial) halfTyped()
    type(typed)
    expect(onChange).not.toHaveBeenCalled()
    leave()
    leave()
    expect(onChange).toHaveBeenCalledExactlyOnceWith('2026-11-03')
    expect(input()).toHaveValue('2026-11-03')
  })

  test('with no refusal, leaving a half-typed date calls nothing', () => {
    const onChange = vi.fn()
    shown({ ...limits, onChange, onRefused: () => {} })
    halfTyped()
    type('')
    leave()
    expect(input()).toHaveValue('2026-11-03')
    expect(onChange).not.toHaveBeenCalled()
  })

  test.each([
    ['an accepted day', (update: (next: Partial<Props>) => void) => (type(TODAY), update({}))],
    ['an emptied input with allowEmpty', () => type('')],
    ['a new value', (update: (next: Partial<Props>) => void) => update({ value: '2026-11-10' })],
  ])('%s clears the refusal, so a later blur gives nothing back', (_name, act) => {
    const onChange = vi.fn()
    const { update } = shown({ ...limits, allowEmpty: true, onChange, onRefused: () => {} })
    type('2026-12-31')
    act(update)
    const calls = onChange.mock.calls.length
    type('10000-01-01')
    leave()
    expect(onChange).toHaveBeenCalledTimes(calls)
  })

  test('never gives back an empty value the field does not accept', () => {
    const onChange = vi.fn()
    shown({ ...limits, value: '', onChange, onRefused: () => {} })
    type('2026-12-31')
    type('')
    leave()
    expect(onChange).not.toHaveBeenCalled()
    expect(input()).toHaveValue('')
  })

  test('never gives back a value outside the limits', () => {
    const onChange = vi.fn()
    shown({ ...limits, value: '2027-01-05', onChange, onRefused: () => {} })
    type('2026-12-31')
    type('')
    leave()
    expect(onChange).not.toHaveBeenCalled()
    expect(input()).toHaveValue('2027-01-05')
  })
})

describe('inside a form', () => {
  function inForm(props: Partial<Props>) {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault())
    render(
      <form onSubmit={onSubmit}>
        <DateRow value="2026-11-03" today={TODAY} label="Date" max={TODAY} required onChange={() => {}} {...props} />
        <button type="submit">Save</button>
      </form>,
    )
    return onSubmit
  }

  const enter = () => userEvent.type(input(), '{Enter}', { skipClick: true })
  const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  test.each([
    ['a cleared required input', '', {}],
    ['a day over max with onRefused', '2026-12-31', { onRefused: () => {} }],
  ])('sends nothing with %s, by Enter or by click', async (_name, typed, props) => {
    const onSubmit = inForm(props)
    type(typed)
    input().focus()
    await enter()
    save()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  test('sends once with a valid day', async () => {
    const onSubmit = inForm({})
    type(TODAY)
    input().focus()
    await enter()
    expect(onSubmit).toHaveBeenCalledOnce()
  })
})
