/**
 * Semana's and Mes's figures on their own (Testing Library, no `fetch`): every figure is a
 * named group, in results.md's order, a missing withdrawal line is no group at all, a
 * negative Ganancia and Caja read "−$ X", and Hoy draws the headline with no figure group.
 */

import { render as renderBare, screen, within } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { expect, test } from 'vitest'
import panelFixture from '../../api/fixtures/panel.json'
import { toPanelView, type PanelAnswer, type PanelClosedPeriodView } from '../../api/panel'
import { GIFT_COSTS, closedPeriod } from '../../test-panelBuilders'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import { panelEmptyNoUnits, panelEmptyOneUnit, panelEmptySeveralUnits, panelMixed } from '../../api/fixtures/unitVariants'
import PeriodPanel, { PeriodFigures } from './PeriodFigures'

function Business({ children }: { children: ReactNode }) {
  return <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>{children}</MoneyFormatProvider>
}

/** Every figure is drawn for a "$"/0-decimals business, the one the strings below were written for. */
function render(ui: ReactElement) {
  return renderBare(ui, { wrapper: Business })
}

const PANEL = toPanelView(panelFixture as PanelAnswer)
const WEEK: PanelClosedPeriodView = PANEL.periods.week
const MONTH: PanelClosedPeriodView = PANEL.periods.month

const FIGURE_LABELS = [
  'You gave away',
  'Cost of goods sold',
  'Stock shortfall',
  'Marketing',
  'Own use',
  'Expenses',
  'Flower purchases',
  'Profit',
  'Cash',
]

/** The names of the figure groups on screen, in document order, from the closed list of
 * figure labels. */
function figureNames(): string[] {
  return screen
    .getAllByRole('group')
    .map((node) => node.getAttribute('aria-labelledby'))
    .map((id) => (id === null ? '' : (document.getElementById(id)?.textContent ?? '')))
    .filter((name) => FIGURE_LABELS.includes(name))
}

test('Semana draws the seven list figures in results.md order, then Ganancia and Caja', () => {
  render(<PeriodFigures tab="week" period={WEEK} />)

  expect(figureNames()).toEqual(FIGURE_LABELS)
  const gastos = screen.getByRole('group', { name: 'Expenses' })
  expect(within(gastos).getByText('$ 12.000')).toBeInTheDocument()
  expect(within(screen.getByRole('group', { name: 'You gave away' })).getByText('$ 1.200')).toBeInTheDocument()
})

test('a withdrawal line the period does not have is no group, never a $ 0 one', () => {
  render(<PeriodFigures tab="month" period={MONTH} />)

  expect(figureNames()).toEqual([
    'You gave away',
    'Cost of goods sold',
    'Marketing',
    'Expenses',
    'Flower purchases',
    'Profit',
    'Cash',
  ])
  for (const label of ['Stock shortfall', 'Own use']) {
    expect(screen.queryByRole('group', { name: label })).toBeNull()
  }
})

test('a reason with no amount reads its grams without cost and keeps its pending note', () => {
  const pendingOnly = {
    reason_id: 1,
    name: 'Marketing',
    amount: null,
    pending: true,
    pending_by_unit: [{ unit: 'gram' as const, quantity: 2 }],
  }
  render(<PeriodFigures tab="month" period={{ ...MONTH, withdrawals: [pendingOnly] }} />)

  const group = screen.getByRole('group', { name: 'Marketing' })
  expect(within(group).getByText('2 g without cost')).toBeInTheDocument()
  expect(within(group).getByText('includes pending cost')).toBeInTheDocument()
  expect(within(group).queryByText(/\$/)).toBeNull()
})

test('a reason with no amount in other Units reads each Unit in its own abbreviation', () => {
  const pendingOnly = {
    reason_id: 1,
    name: 'Marketing',
    amount: null,
    pending: true,
    pending_by_unit: [
      { unit: 'kilogram' as const, quantity: 1.5 },
      { unit: 'unit' as const, quantity: 3 },
    ],
  }
  render(<PeriodFigures tab="month" period={{ ...MONTH, withdrawals: [pendingOnly] }} />)

  const group = screen.getByRole('group', { name: 'Marketing' })
  expect(within(group).getByText('1,5 kg · 3 u without cost')).toBeInTheDocument()
  expect(within(group).getByText('includes pending cost')).toBeInTheDocument()
  expect(within(group).queryByText(/\$/)).toBeNull()
})

test('a partly pending reason keeps its amount and the fixed note, with no quantities', () => {
  const partly = {
    reason_id: 1,
    name: 'Marketing',
    amount: 2000,
    pending: true,
    pending_by_unit: [{ unit: 'gram' as const, quantity: 3 }],
  }
  render(<PeriodFigures tab="week" period={{ ...WEEK, withdrawals: [partly] }} />)

  const group = screen.getByRole('group', { name: 'Marketing' })
  expect(within(group).getByText('$ 2.000')).toBeInTheDocument()
  expect(within(group).getByText('includes pending cost')).toBeInTheDocument()
  expect(within(group).queryByText(/without cost/)).toBeNull()
})

test('the reason lines follow the order the API answers, a renamed or new reason included', () => {
  const line = (id: number, name: string) => ({
    reason_id: id,
    name,
    amount: 100 * id,
    pending: false,
    pending_by_unit: [],
  })
  const withdrawals = [line(3, 'Gifts'), line(2, 'Own use'), line(1, 'Marketing')]
  render(<PeriodFigures tab="week" period={{ ...WEEK, withdrawals }} />)

  const names = screen
    .getAllByRole('group')
    .map((node) => document.getElementById(node.getAttribute('aria-labelledby') ?? '')?.textContent)
  expect(names.filter((name) => ['Gifts', 'Own use', 'Marketing'].includes(name ?? ''))).toEqual([
    'Gifts',
    'Own use',
    'Marketing',
  ])
})

test('each pending note sits inside the group it qualifies, and never inside Caja', () => {
  render(<PeriodFigures tab="week" period={{ ...WEEK, pending_cost: true }} />)

  const note = 'includes pending cost'
  const withNote = ['Cost of goods sold', 'Stock shortfall', 'Marketing', 'Profit']
  for (const label of FIGURE_LABELS) {
    const group = screen.getByRole('group', { name: label })
    if (withNote.includes(label)) expect(within(group).getByText(note)).toBeInTheDocument()
    else expect(within(group).queryByText(note)).toBeNull()
  }
  expect(screen.getAllByText(note)).toHaveLength(withNote.length)
})

test('a negative Ganancia and Caja read "−$ X", and Ganancia keeps its accent', () => {
  render(<PeriodFigures tab="week" period={{ ...WEEK, profit: -5000, cash: -12000 }} />)

  const ganancia = within(screen.getByRole('group', { name: 'Profit' })).getByText('−$ 5.000')
  expect(ganancia).toHaveClass('panel-resultados__valor--acento')
  const caja = within(screen.getByRole('group', { name: 'Cash' })).getByText('−$ 12.000')
  expect(caja).not.toHaveClass('panel-resultados__valor--acento')
})

test('the periods wrapper carries the figures modifier on Semana and Mes, never on Hoy', () => {
  const { container, rerender } = render(<PeriodPanel tab="today" period={PANEL.periods.today} />)
  expect(container.querySelector('.panel-periodo')).not.toBeNull()
  expect(container.querySelector('.panel-periodo--con-cifras')).toBeNull()
  expect(container.querySelector('.panel-cifras')).toBeNull()
  expect(screen.getByText('You sold today')).toBeInTheDocument()
  expect(screen.queryAllByRole('group')).toHaveLength(0)

  rerender(<PeriodPanel tab="week" period={WEEK} />)
  expect(container.querySelector('.panel-periodo--con-cifras')).not.toBeNull()
  expect(screen.getByText('You sold this week')).toBeInTheDocument()

  rerender(<PeriodPanel tab="month" period={MONTH} />)
  expect(container.querySelector('.panel-periodo--con-cifras')).not.toBeNull()
  expect(screen.getByText('You sold this month')).toBeInTheDocument()
})

test('two instances together: every aria-labelledby resolves to exactly one element, and no id repeats', () => {
  render(
    <>
      <PeriodFigures tab="week" period={WEEK} />
      <PeriodFigures tab="month" period={MONTH} />
    </>,
  )

  const groups = screen.getAllByRole('group')
  const ids = groups.map((group) => group.getAttribute('aria-labelledby'))
  expect(ids).toHaveLength(9 + 7)
  expect(new Set(ids).size).toBe(ids.length)
  for (const id of ids) {
    expect(id).not.toBeNull()
    expect(document.querySelectorAll(`[id="${id}"]`)).toHaveLength(1)
  }
})

/** The value span of a figure group: the one that carries the formatted figure. */
function valueOf(label: string, text: string): HTMLElement {
  return within(screen.getByRole('group', { name: label })).getByText(text)
}

test('data-largo carries the length of the formatted figure, 8 to 14, and is absent below 8', () => {
  render(<PeriodFigures tab="week" period={{ ...WEEK, expenses: 93000, purchases: 9000 }} />)

  expect(valueOf('Expenses', '$ 93.000')).toHaveAttribute('data-largo', '8')
  expect(valueOf('Flower purchases', '$ 9.000')).not.toHaveAttribute('data-largo')
  expect(valueOf('You gave away', '$ 1.200')).not.toHaveAttribute('data-largo')
})

test('data-largo is 14 for "−$ 999.999.999" and stays 14 for anything longer', () => {
  render(
    <PeriodFigures
      tab="week"
      period={{ ...WEEK, profit: -999999999, cash: 1000000000, cost_of_goods: 12345678 }}
    />,
  )

  expect(valueOf('Profit', '−$ 999.999.999')).toHaveAttribute('data-largo', '14')
  expect(valueOf('Cash', '$ 1.000.000.000')).toHaveAttribute('data-largo', '14')
  expect(valueOf('Cost of goods sold', '$ 12.345.678')).toHaveAttribute('data-largo', '12')
})

test('data-largo counts the sign as the character it is, and says nothing else', () => {
  render(<PeriodFigures tab="week" period={{ ...WEEK, profit: -5000, cash: 5000 }} />)

  expect(valueOf('Profit', '−$ 5.000')).toHaveAttribute('data-largo', '8')
  expect(valueOf('Cash', '$ 5.000')).not.toHaveAttribute('data-largo')
})

function gaveAway(): HTMLElement {
  return screen.getByRole('group', { name: 'You gave away' })
}

test('a known gift cost reads as Money with no note', () => {
  render(<PeriodFigures tab="week" period={closedPeriod(WEEK, GIFT_COSTS.known)} />)

  expect(within(gaveAway()).getByText('$ 1.200')).toBeInTheDocument()
  expect(within(gaveAway()).queryByText('includes pending cost')).toBeNull()
})

test('a partly pending gift cost reads the costed amount with the pending note', () => {
  render(<PeriodFigures tab="month" period={closedPeriod(MONTH, GIFT_COSTS.partly)} />)

  expect(within(gaveAway()).getByText('$ 1.200')).toBeInTheDocument()
  expect(within(gaveAway()).getByText('includes pending cost')).toBeInTheDocument()
})

test('an all pending gift cost reads "without cost" with the note, never a Money zero', () => {
  render(<PeriodFigures tab="week" period={closedPeriod(WEEK, GIFT_COSTS.allPending)} />)

  expect(within(gaveAway()).getByText('without cost')).toBeInTheDocument()
  expect(within(gaveAway()).getByText('includes pending cost')).toBeInTheDocument()
  expect(within(gaveAway()).queryByText(/\$/)).toBeNull()
})

test('no Gifts, and a Gift from a $0 Lot, read the Money zero with no note', () => {
  render(<PeriodFigures tab="week" period={closedPeriod(WEEK, GIFT_COSTS.none)} />)

  expect(within(gaveAway()).getByText('$ 0')).toBeInTheDocument()
  expect(within(gaveAway()).queryByText('includes pending cost')).toBeNull()
})

test('the gift cost follows the Business\'s Money format: 2 decimals', () => {
  renderBare(<PeriodFigures tab="week" period={closedPeriod(WEEK, { ...GIFT_COSTS.known, amount: 12.5 })} />, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <MoneyFormatProvider format={{ symbol: '$', decimals: 2 }}>{children}</MoneyFormatProvider>
    ),
  })

  expect(within(gaveAway()).getByText('$ 12,50')).toBeInTheDocument()
})

test('Hoy draws no You gave away', () => {
  render(<PeriodPanel tab="today" period={PANEL.periods.today} />)

  expect(screen.queryByRole('group', { name: 'You gave away' })).toBeNull()
})

/** The sales subtitle: the last child of the block that holds the period's headline. */
function salesSubtitle(headline: string): Element {
  const subtitle = screen.getByText(headline).parentElement?.lastElementChild
  if (subtitle === null || subtitle === undefined) throw new Error('no sales subtitle')
  return subtitle
}

test('the Home sales subtitle is the count and the average, with nothing after them', () => {
  render(<PeriodFigures tab="week" period={WEEK} />)
  expect(salesSubtitle('You sold this week').textContent).toBe('5 sales · average $ 8.400')
  expect(screen.queryByText(/28 g/)).toBeNull()
})

test.each([
  ['one Unit', panelEmptyOneUnit],
  ['several Units', panelEmptySeveralUnits],
  ['no Unit', panelEmptyNoUnits],
])('the Home sales subtitle of an empty period with %s is only the count', (_name, answer) => {
  render(<PeriodFigures tab="week" period={toPanelView(answer).periods.week} />)
  expect(salesSubtitle('You sold this week').textContent).toBe('0 sales')
})

test.each([
  ['week', 'You sold this week'],
  ['month', 'You sold this month'],
] as const)('the Home sales subtitle of a %s with several Units sold names no quantity', (tab, heading) => {
  render(<PeriodFigures tab={tab} period={toPanelView(panelMixed).periods[tab]} />)
  expect(salesSubtitle(heading).textContent).toMatch(/^\d+ sales · average \$ [\d.]+$/)
})
