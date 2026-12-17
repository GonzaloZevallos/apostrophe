import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import { UNIT_KEYS, UNIT_TEXT } from '../copy/units'
import type { Unit } from '../domain/units'
import { inputModeFor } from '../format/quantity'
import { QuantityInput } from './QuantityInput'

const LABEL = 'Threshold'

interface HostProps {
  unit: Unit | null
  text?: string
  checked?: boolean
  log?: string[]
}

function Host({ unit, text = '', checked = false, log }: HostProps) {
  const [state, setState] = useState({ text, checked })
  return (
    <QuantityInput
      label={LABEL}
      unit={unit}
      text={state.text}
      checked={state.checked}
      floor="positive"
      onTextChange={(next, nextChecked) => {
        log?.push(`${next}|${String(nextChecked)}`)
        setState({ text: next, checked: nextChecked })
      }}
    />
  )
}

describe('QuantityInput name and markup', () => {
  test('the label finds the input and the name is exactly the label, with no suffix and no refusal text', async () => {
    const user = userEvent.setup()
    render(<Host unit="gram" text="0" />)
    const input = screen.getByLabelText(LABEL, { exact: true })
    expect(input).toBe(screen.getByRole('textbox', { name: LABEL }))
    await user.click(input)
    await user.tab()
    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: LABEL })).toBe(input)
  })

  test('the input is a plain campo input with autocomplete off', () => {
    render(<Host unit="gram" />)
    const input = screen.getByLabelText(LABEL, { exact: true })
    expect(input).toHaveClass('campo__input')
    expect(input).toHaveAttribute('autocomplete', 'off')
  })
})

describe('QuantityInput follows the Unit', () => {
  test.each(UNIT_KEYS)('%s: the suffix is its abbreviation and the input mode is its own', (unit) => {
    render(<Host unit={unit} />)
    expect(screen.getByText(UNIT_TEXT[unit].abbr())).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByLabelText(LABEL, { exact: true })).toHaveAttribute('inputmode', inputModeFor(unit))
  })

  test('numeric for unit and decimal for gram', () => {
    const { rerender } = render(<Host unit="unit" />)
    expect(screen.getByLabelText(LABEL, { exact: true })).toHaveAttribute('inputmode', 'numeric')
    rerender(<Host unit="gram" />)
    expect(screen.getByLabelText(LABEL, { exact: true })).toHaveAttribute('inputmode', 'decimal')
  })
})

describe('QuantityInput refusal', () => {
  test('shows only after the blur, only once, and the input points at it', async () => {
    const user = userEvent.setup()
    const log: string[] = []
    render(<Host unit="unit" log={log} />)
    const input = screen.getByLabelText(LABEL, { exact: true })
    expect(input).not.toHaveAttribute('aria-describedby')
    await user.type(input, '2,5')
    expect(screen.queryByRole('alert')).toBeNull()
    await user.tab()
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Units take whole numbers only.')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAttribute('aria-describedby', alert.id)
    expect(log.at(-1)).toBe('2,5|true')
  })

  test('typing again hides it until the next blur', async () => {
    const user = userEvent.setup()
    render(<Host unit="unit" text="2,5" checked />)
    expect(screen.getByRole('alert')).toBeInTheDocument()
    await user.type(screen.getByLabelText(LABEL, { exact: true }), '1')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  test('the blur reformats an accepted figure and checks the field', async () => {
    const user = userEvent.setup()
    render(<Host unit="gram" text="12,50" />)
    const input = screen.getByLabelText(LABEL, { exact: true })
    await user.click(input)
    await user.tab()
    expect(input).toHaveValue('12,5')
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('QuantityInput without a Unit', () => {
  test('is read-only with no suffix, no input mode and no refusal, and the blur writes nothing', async () => {
    const user = userEvent.setup()
    const log: string[] = []
    render(<Host unit={null} text="abc" checked log={log} />)
    const input = screen.getByLabelText(LABEL, { exact: true })
    expect(input).toHaveAttribute('readonly')
    expect(input).not.toHaveAttribute('inputmode')
    expect(input).not.toHaveAttribute('aria-describedby')
    expect(screen.queryByRole('alert')).toBeNull()
    for (const unit of UNIT_KEYS) expect(screen.queryByText(UNIT_TEXT[unit].abbr(), { exact: true })).toBeNull()
    await user.click(input)
    await user.tab()
    expect(log).toEqual([])
  })
})
