/** "Stock and entries" on a Product's page: each Stock entry's cost names its own movement's Unit. */

import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, test } from 'vitest'
import type { Movement, StockView } from '../../api/stock'
import type { Unit } from '../../domain/units'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import VarietyStockSection from './VarietyStockSection'

const NO_STOCK: StockView = { total: 0, products: [], entries: [] }

function entry(id: number, unit: Unit, costPerOne: number | null): Movement {
  return {
    kind: 'entry',
    id,
    date: '2026-10-02',
    product_id: 1,
    origin: 'purchase',
    unit,
    quantity: 50,
    total_cost: null,
    cost_per_gram: costPerOne,
    note: null,
  }
}

function renderSection(movements: Movement[]) {
  render(
    <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>
      <MemoryRouter>
        <VarietyStockSection stock={NO_STOCK} movements={movements} varietyId={1} today="2026-10-02" />
      </MemoryRouter>
    </MoneyFormatProvider>,
  )
  return screen.getAllByRole('listitem')
}

test("each Stock entry's cost is per its own movement's Unit", () => {
  const [sold, weighed] = renderSection([entry(1, 'unit', 5000), entry(2, 'gram', 9000)])

  expect(within(sold!).getByText('$ 5.000 per unit')).toBeInTheDocument()
  expect(within(weighed!).getByText('$ 9.000 per gram')).toBeInTheDocument()
})

test('a Stock entry without a cost shows no cost line', () => {
  const [row] = renderSection([entry(1, 'unit', null)])

  expect(within(row!).queryByText(/\$| per /)).not.toBeInTheDocument()
})
