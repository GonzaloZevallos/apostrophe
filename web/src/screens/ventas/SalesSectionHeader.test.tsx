/**
 * `SalesSectionHeader` at its props seam (`viewName`, `figures`, `loading`), by role and accessible
 * name: the heading, the count phrase, the total in the Business's Money format, and the loading
 * and name-only states.
 */

import { render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import SalesSectionHeader from './SalesSectionHeader'
import { salesSums, type SalesSums } from './salesSums'

const NBSP = ' '

function figuresOf(count: number, total: number): SalesSums {
  return { count, total, unpaid: { count: 0, stillOwed: 0 } }
}

function renderHeader(figures: SalesSums | null, loading = false, decimals = 0) {
  return render(
    <MoneyFormatProvider format={{ symbol: '$', decimals }}>
      <SalesSectionHeader viewName="Week" figures={figures} loading={loading} />
    </MoneyFormatProvider>,
  )
}

const group = () => screen.getByRole('group', { name: 'Sales summary' })

/**
 * The level-2 heading whose full name is `Week · <phrase>`. Two exact assertions say it: the text
 * carries the real characters (no-break space, middle dot, space), and the accessible name is the
 * whole phrase as the name library computes it. That library trims each child's text
 * (dom-accessibility-api, `accumulatedText.trim()`), so it drops the count's leading no-break
 * space and reads "Week· 3 sales"; how a browser reads it is for the e2e of the screen to show.
 */
function headingOf(phrase: string): HTMLElement {
  const heading = within(group()).getByRole('heading', { level: 2, name: `Week· ${phrase}` })
  expect(heading.textContent).toBe(`Week${NBSP}· ${phrase}`)
  return heading
}

describe('with figures', () => {
  test('the group holds the heading "Week · 3 sales", its separator the real characters NBSP, middle dot, space', () => {
    renderHeader(figuresOf(3, 4500))
    headingOf('3 sales')
  })

  test('the separator is the first characters of the count text', () => {
    renderHeader(figuresOf(3, 4500))
    const count = within(group()).getByText('3 sales', { exact: false })
    expect(count.textContent).toBe(`${NBSP}· 3 sales`)
    expect(count.childNodes).toHaveLength(1)
  })

  test('one Sale reads "1 sale"', () => {
    renderHeader(figuresOf(1, 100))
    headingOf('1 sale')
  })

  test('the total reads in the Money format at 0 decimals', () => {
    renderHeader(figuresOf(3, 4500))
    expect(within(group()).getByText('$ 4.500', { exact: false })).toBeInTheDocument()
  })

  test('the total reads in the Money format at 2 decimals', () => {
    renderHeader(figuresOf(3, 4500.5), false, 2)
    expect(within(group()).getByText(/4\.500,50/)).toBeInTheDocument()
  })

  test('empty figures read "0 sales" with a zero total', () => {
    renderHeader(salesSums([]))
    headingOf('0 sales')
    expect(within(group()).getByText(/\$\s?0$/)).toBeInTheDocument()
  })
})

describe('without figures', () => {
  test('loading: the heading is the name only and the group holds no digit and no currency symbol', () => {
    renderHeader(null, true)
    expect(within(group()).getByRole('heading', { level: 2, name: 'Week' })).toBeInTheDocument()
    expect(group().textContent).toBe('Week')
    expect(group().textContent).not.toMatch(/\d|\$/)
  })

  test('loading draws placeholders that screen readers skip', () => {
    renderHeader(null, true)
    expect(group().querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(0)
  })

  test('not loading: the name only and no placeholder', () => {
    renderHeader(null, false)
    expect(within(group()).getByRole('heading', { level: 2, name: 'Week' })).toBeInTheDocument()
    expect(group().textContent).toBe('Week')
    expect(group().querySelectorAll('[aria-hidden="true"]')).toHaveLength(0)
  })
})
