/** `SoldQuantity`: the Sold text of a list, read back through Testing Library's `textContent`. */

import { render } from '@testing-library/react'
import { expect, test } from 'vitest'
import { gramsToHundredths } from '../domain/stockUnit'
import { SoldQuantity } from './SoldQuantity'

const at = gramsToHundredths

test('mixed Units read "1,5 kg · 3 u sold" byte for byte', () => {
  const { container } = render(
    <SoldQuantity
      list={[
        { unit: 'kilogram', quantity: at('1,5') },
        { unit: 'unit', quantity: at('3') },
      ]}
      productUnits={['kilogram', 'unit']}
      suffix=" sold"
    />,
  )
  expect(container.textContent).toBe('1,5 kg · 3 u sold')
})

test('one gram entry reads "12 g sold"', () => {
  const { container } = render(
    <SoldQuantity list={[{ unit: 'gram', quantity: at('12') }]} productUnits={['gram']} suffix=" sold" />,
  )
  expect(container.textContent).toBe('12 g sold')
})

test('each amount has its own span and the suffix sits inside the last one', () => {
  const { container } = render(
    <SoldQuantity
      list={[
        { unit: 'kilogram', quantity: at('1,5') },
        { unit: 'unit', quantity: at('3') },
      ]}
      productUnits={['kilogram', 'unit']}
      suffix=" sold"
    />,
  )
  const spans = [...container.querySelectorAll('span')]
  expect(spans.map((span) => span.textContent)).toEqual(['1,5 kg', '3 u sold'])
})

test('an empty period reads its bare zero with the suffix', () => {
  const { container } = render(<SoldQuantity list={[]} productUnits={['gram']} suffix=" sold" />)
  expect(container.textContent).toBe('0 g sold')
})

test('no suffix leaves just the amounts', () => {
  const { container } = render(<SoldQuantity list={[{ unit: 'unit', quantity: at('3') }]} productUnits={['unit']} />)
  expect(container.textContent).toBe('3 u')
})
