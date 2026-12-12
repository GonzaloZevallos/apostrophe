/**
 * The Selector's optional second line, row-end figure and composed field value
 * (`detail`, `detailFigure`, `valueLabel`, `valueFigure`), on a phone and on a computer.
 */

import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { stubViewport } from '../test-viewport'
import type { SelectorOption } from './Selector'
import { Controlled } from './SelectorTestHost'
import { numbered, renderForm, submitSpy } from './selectorTestKit'

afterEach(() => vi.unstubAllGlobals())

const base = {
  label: 'View',
  builtIn: true as const,
  required: true as const,
}

const views: [SelectorOption, ...SelectorOption[]] = [
  { value: 'today', label: 'Today', detail: 'Sales dated today', detailFigure: '$120.00' },
  { value: 'week', label: 'Week', detail: 'Monday to Sunday of this week' },
  { value: 'month', label: 'Month' },
]

const views3: [SelectorOption, ...SelectorOption[]] = [
  { value: 'v1', label: 'Option 1' },
  { value: 'v2', label: 'Option 2' },
]

function field() {
  return screen.getByRole('button', { name: /^View/ })
}

describe.each(['phone', 'computer'] as const)('on a %s', (viewport) => {
  beforeEach(() => {
    stubViewport(viewport)
    submitSpy.mockReset()
  })

  async function open() {
    const user = userEvent.setup()
    await user.click(field())
    return user
  }

  const rowRole = viewport === 'phone' ? 'button' : 'option'

  test('a row shows its detail and its figure, and both are part of its name', async () => {
    renderForm(<Controlled {...base} options={views} />)
    await open()
    const list = viewport === 'phone' ? screen.getByRole('dialog') : screen.getByRole('listbox')
    const row = within(list).getByRole(rowRole, { name: 'Today Sales dated today $120.00' })
    expect(within(row).getByText('Sales dated today')).toBeInTheDocument()
    expect(within(list).getByRole(rowRole, { name: 'Week Monday to Sunday of this week' })).toBeInTheDocument()
  })

  test('the figure is one element holding the whole text, currency symbol included', async () => {
    renderForm(<Controlled {...base} options={views} />)
    await open()
    expect(screen.getByText('$120.00')).toHaveClass('cifra-s')
  })

  test('nothing is drawn for a detail or a figure that is absent', async () => {
    renderForm(<Controlled {...base} options={views} />)
    await open()
    const row = screen.getByRole(rowRole, { name: 'Month' })
    expect(row.textContent).toBe('Month')
    expect(screen.getAllByText(/\$/)).toHaveLength(1)
  })

  test('the field never draws the detail or the row figure', () => {
    renderForm(<Controlled {...base} options={views} initial="today" />)
    expect(field()).toHaveTextContent('Today')
    expect(field()).not.toHaveTextContent('Sales dated today')
    expect(field()).not.toHaveTextContent('$120.00')
  })

  test('search matches the label only, never the detail', async () => {
    const options: [SelectorOption, ...SelectorOption[]] = [
      { value: 'x', label: 'Zeta', detail: 'findme', detailFigure: '$9.00' },
      ...numbered(8),
    ]
    renderForm(<Controlled {...base} options={options} />)
    const user = await open()
    const search = screen.getByRole('searchbox')
    await user.type(search, 'findme')
    expect(screen.getByText('No results')).toBeInTheDocument()
    expect(screen.queryByText('Zeta')).not.toBeInTheDocument()
    await user.clear(search)
    await user.type(search, 'zeta')
    expect(screen.getByText('Zeta')).toBeInTheDocument()
    await user.clear(search)
    await user.type(search, '9.00')
    expect(screen.queryByText('Zeta')).not.toBeInTheDocument()
  })

  test('the field shows valueLabel, and its accessible name includes the figure', () => {
    renderForm(<Controlled {...base} options={views} initial="week" valueLabel="Week · 12" valueFigure="12" />)
    const button = screen.getByRole('button', { name: 'View Week · 12' })
    expect(button).toHaveTextContent('Week · 12')
    expect(within(button).getByText('12')).toHaveClass('cifra-s')
    expect(button.textContent).toBe('Week · 12')
  })

  test('the list keeps the option label while the field shows valueLabel', async () => {
    renderForm(<Controlled {...base} options={views} initial="week" valueLabel="Week · 12" valueFigure="12" />)
    await open()
    expect(screen.getByRole(rowRole, { name: /^Week Monday to Sunday/ })).toBeInTheDocument()
  })

  test('without the four props, the row and the field render as before', async () => {
    renderForm(<Controlled {...base} options={views3} initial="v2" />)
    expect(field()).toHaveTextContent('Option 2')
    expect(field().textContent).toBe('Option 2')
    await open()
    const row = screen.getByRole(rowRole, { name: /^Option 2/ })
    expect(row.textContent).toBe('Option 2 Selected')
  })
})
