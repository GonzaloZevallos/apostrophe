/**
 * `PriceFields` with `ownLabels`: what each control is described by. Only Onboarding sets it, always
 * in `gram`, so no screen can show a field whose help line is not drawn.
 */

import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { MoneyFormatProvider } from '../../format/MoneyFormatProvider'
import type { Unit } from '../../domain/units'
import PriceFields from './PriceFields'
import type { PriceErrors } from './priceFieldRules'

const SETTINGS = { is_bulk_pricing: true, is_vip_customers: false }
const NONE = { listPrice: '', bulkPrice: '', bulkMinimum: '', vipPrice: '' }
const REFUSED: PriceErrors = { listPrice: 'List refused', bulkMinimum: 'Minimum refused' }

function renderFields(unit: Unit | null, errors: PriceErrors = {}) {
  render(
    <MoneyFormatProvider format={{ symbol: '$', decimals: 0 }}>
      <PriceFields ownLabels unit={unit} settings={SETTINGS} values={NONE} errors={errors} onChange={() => undefined} />
    </MoneyFormatProvider>,
  )
}

function field(name: string): HTMLElement {
  return screen.getByRole('textbox', { name })
}

test('with no Unit and no error, List price and the minimum have no description', () => {
  renderFields(null)

  expect(field('List price')).not.toHaveAttribute('aria-describedby')
  expect(field('Minimum')).not.toHaveAttribute('aria-describedby')
})

test('with no Unit and a refusal, each field is described by its refusal alone', () => {
  renderFields(null, REFUSED)

  const list = screen.getByText('List refused')
  const minimum = screen.getByText('Minimum refused')
  expect(field('List price')).toHaveAttribute('aria-describedby', list.id)
  expect(field('Minimum')).toHaveAttribute('aria-describedby', minimum.id)
  expect(field('List price')).toHaveAccessibleDescription('List refused')
  expect(field('Minimum')).toHaveAccessibleDescription('Minimum refused')
})

test.each<[string, string]>([
  ['List price', 'Per kilo, in whole pesos'],
  ['Minimum in kg', 'From how many kilos it applies'],
])('by the kilogram, "%s" is described by its help line', (name, help) => {
  renderFields('kilogram')

  expect(field(name)).toHaveAttribute('aria-describedby', screen.getByText(help).id)
  expect(field(name)).toHaveAccessibleDescription(help)
})

test.each<[string, string, string]>([
  ['List price', 'Per kilo, in whole pesos', 'List refused'],
  ['Minimum in kg', 'From how many kilos it applies', 'Minimum refused'],
])('by the kilogram, a refused "%s" is described by its help line and then the refusal', (name, help, refusal) => {
  renderFields('kilogram', REFUSED)

  expect(field(name)).toHaveAttribute('aria-describedby', `${screen.getByText(help).id} ${screen.getByText(refusal).id}`)
})
