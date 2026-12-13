/**
 * `MonthPhone`: the phone's summary card. `summarize` is stubbed with values no local calculation
 * would give (a share of 0.9 beside a percent of 12), so each assertion proves the card reads the
 * summary and computes nothing. The card is also where the census reads the colour of the bar and
 * the legend dots (`colorCensus.ts`): the bar's accessible name and the legend's names carry the
 * breakdown without the colour.
 */

import { render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { MonthlyView } from '../../api/expenses'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import type { Segment, Summary } from './expensesSummary'
import { summarize } from './expensesSummary'
import MonthPhone from './MonthPhone'
import MonthPhoneSkeleton from './MonthPhoneSkeleton'

vi.mock('./expensesSummary', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./expensesSummary')>()),
  summarize: vi.fn(),
}))

const summarizeStub = vi.mocked(summarize)

const TODAY = '2026-10-02'

function segment(overrides: Partial<Segment> & Pick<Segment, 'key' | 'name'>): Segment {
  return { amount: 1, percent: 0, share: 0, short: { unit: 'none', value: 1 }, colorIndex: 0, ...overrides }
}

const VIEW: MonthlyView = {
  month: '2026-10',
  total: 999,
  categories: [{ id: 1, name: 'Rent', subtotal: 999, expenses: [{ id: 1, spent_on: '2026-10-01', category_id: 1, amount: 999, detail: '', payment_method: null }] }],
}

const EMPTY: MonthlyView = { month: '2026-10', total: 0, categories: [] }

const THREE: Summary = {
  total: 54321,
  segments: [
    segment({ key: 1, name: 'Rent', percent: 12, share: 0.9, short: { unit: 'thousand', value: 77 }, colorIndex: 0 }),
    segment({ key: 2, name: 'Tea', percent: 71, share: 0.07, short: { unit: 'none', value: 640 }, colorIndex: 1 }),
    segment({ key: 'others', name: null, percent: 5, share: 0.03, short: { unit: 'million', value: 12346 }, colorIndex: 'others' }),
  ],
}

function renderCard(view: MonthlyView = VIEW) {
  return render(
    <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>
      <MonthPhone view={view} month="2026-10" today={TODAY} />
    </MoneyFormatProvider>,
  )
}

beforeEach(() => {
  summarizeStub.mockReset()
})

describe('MonthPhone', () => {
  test('draws every figure from the summary: the bar widths, its name, the legend and the total', () => {
    summarizeStub.mockReturnValue(THREE)
    renderCard()

    expect(screen.getByText('You spent in October 2026')).toBeInTheDocument()
    expect(screen.getByText('$ 54.321')).toBeInTheDocument()

    const bar = screen.getByRole('img', { name: 'Spending by category: Rent 12%, Tea 71%, Others 5%' })
    const grows = Array.from(bar.children).map((child) => (child as HTMLElement).style.flexGrow)
    expect(grows).toEqual(['0.9', '0.07', '0.03'])

    const legend = screen.getAllByRole('listitem').map((item) => item.textContent)
    expect(legend).toEqual(['Rent$77k', 'Tea$ 640', 'Others$1.234,6M'])
  })

  test('a segment sets its grow, shrink and basis as separate properties, never the flex shorthand', () => {
    summarizeStub.mockReturnValue(THREE)
    renderCard()
    const bar = screen.getByRole('img')
    const first = bar.children[0] as HTMLElement

    expect(first.style.flexGrow).toBe('0.9')
    expect(first.style.flexShrink).toBe('0')
    expect(first.style.flexBasis).toBe('0px')
    expect(first.style.minWidth).toBe('0px')
  })

  test('one category is one segment and 100% in the name', () => {
    summarizeStub.mockReturnValue({
      total: 500,
      segments: [segment({ key: 1, name: 'Rent', percent: 100, share: 1, short: { unit: 'none', value: 500 } })],
    })
    renderCard()

    const bar = screen.getByRole('img', { name: 'Spending by category: Rent 100%' })
    expect(bar.children).toHaveLength(1)
    expect((bar.children[0] as HTMLElement).style.flexGrow).toBe('1')
  })

  test('Others comes last, in the bar and in the legend', () => {
    summarizeStub.mockReturnValue(THREE)
    renderCard()

    const names = screen.getByRole('img').getAttribute('aria-label') ?? ''
    expect(names.endsWith('Others 5%')).toBe(true)
    const items = screen.getAllByRole('listitem')
    expect(items[items.length - 1]).toHaveTextContent('Others')
  })

  test('a segment of 0% has almost no width, no minimum, a place in the name and a legend entry', () => {
    summarizeStub.mockReturnValue({
      total: 1000,
      segments: [
        segment({ key: 1, name: 'Rent', percent: 100, share: 0.996, short: { unit: 'thousand', value: 1 } }),
        segment({ key: 2, name: 'Tea', percent: 0, share: 0.004, short: { unit: 'none', value: 4 }, colorIndex: 1 }),
      ],
    })
    renderCard()

    const bar = screen.getByRole('img', { name: 'Spending by category: Rent 100%, Tea 0%' })
    const zero = bar.children[1] as HTMLElement
    expect(zero.style.flexGrow).toBe('0.004')
    expect(zero.style.minWidth).toBe('0px')
    expect(zero.style.width).toBe('')
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[1]).toHaveTextContent('Tea$ 4')
  })

  test("a seller's own category called Others is its own segment, not the remainder", () => {
    summarizeStub.mockReturnValue({
      total: 100,
      segments: [
        segment({ key: 7, name: 'Others', percent: 60, share: 0.6, colorIndex: 0 }),
        segment({ key: 8, name: 'Tea', percent: 30, share: 0.3, colorIndex: 1 }),
        segment({ key: 'others', name: null, percent: 10, share: 0.1, colorIndex: 'others' }),
      ],
    })
    renderCard()

    expect(screen.getByRole('img', { name: 'Spending by category: Others 60%, Tea 30%, Others 10%' }).children).toHaveLength(3)
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  test('the colour comes from the rank class of the bar and of the legend dot, and no legend entry holds a %', () => {
    summarizeStub.mockReturnValue(THREE)
    renderCard()

    const bar = screen.getByRole('img')
    expect(Array.from(bar.children).map((child) => child.className)).toEqual([
      'gastos__segmento gastos__segmento--0',
      'gastos__segmento gastos__segmento--1',
      'gastos__segmento gastos__segmento--otros',
    ])
    for (const item of screen.getAllByRole('listitem')) {
      expect(item.textContent).not.toContain('%')
      expect(item.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    }
    const dots = screen.getAllByRole('listitem').map((item) => item.firstElementChild?.className)
    expect(dots).toEqual([
      'gastos__punto gastos__segmento gastos__segmento--0',
      'gastos__punto gastos__segmento gastos__segmento--1',
      'gastos__punto gastos__segmento gastos__segmento--otros',
    ])
  })

  test('nothing on the card can be tapped', () => {
    summarizeStub.mockReturnValue(THREE)
    renderCard()

    const card = screen.getByText('You spent in October 2026').closest('div') as HTMLElement
    expect(within(card).queryByRole('button')).toBeNull()
    expect(within(card).queryByRole('link')).toBeNull()
  })

  test('an empty month shows the total under its own label, no card and no count line', () => {
    summarizeStub.mockReturnValue({ total: 0, segments: [] })
    renderCard({ ...VIEW, total: 1234 })

    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.queryByText('You spent in October 2026')).toBeNull()
    expect(screen.getByText('You spent this month')).toBeInTheDocument()
    expect(screen.getByText('$ 1.234')).toBeInTheDocument()
    expect(screen.queryByText(/expense/i)).toBeNull()
    // The rows still follow.
    expect(screen.getByText('Latest')).toBeInTheDocument()
  })

  test('an empty month with no rows shows only the total', () => {
    summarizeStub.mockReturnValue({ total: 0, segments: [] })
    renderCard(EMPTY)

    expect(screen.getByText('You spent this month')).toBeInTheDocument()
    expect(screen.queryByText('Latest')).toBeNull()
  })
})

describe('MonthPhoneSkeleton', () => {
  test('has exactly one progressbar and no digit, symbol or word', () => {
    const { container } = render(<MonthPhoneSkeleton />)

    expect(screen.getAllByRole('progressbar')).toHaveLength(1)
    expect(container.textContent?.replace(/\s/g, '')).toBe('')
    const shapes = Array.from(container.querySelectorAll('[aria-hidden="true"]'))
    expect(shapes).toHaveLength(5)
    for (const shape of shapes) expect(shape).not.toHaveAttribute('role')
  })
})
