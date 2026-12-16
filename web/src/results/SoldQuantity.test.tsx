/** `SoldQuantity`: the Sold text of a `Sold`, read back through Testing Library's `textContent`. */

import { render } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { Sold } from '../domain/sold'
import { gramsToHundredths } from '../domain/stockUnit'
import { SoldQuantity } from './SoldQuantity'

const at = gramsToHundredths

const mixed: Sold = {
  byUnit: [
    { unit: 'kilogram', quantity: at('1,5') },
    { unit: 'unit', quantity: at('3') },
  ],
  productUnits: ['kilogram', 'unit'],
}

test('mixed Units read "1,5 kg · 3 u sold" byte for byte', () => {
  const { container } = render(<SoldQuantity sold={mixed} suffix=" sold" amountClassName="figure" />)
  expect(container.textContent).toBe('1,5 kg · 3 u sold')
})

test('one gram entry reads "12 g sold"', () => {
  const sold: Sold = { byUnit: [{ unit: 'gram', quantity: at('12') }], productUnits: ['gram'] }
  const { container } = render(<SoldQuantity sold={sold} suffix=" sold" amountClassName="figure" />)
  expect(container.textContent).toBe('12 g sold')
})

test('each amount has its own span and the suffix sits inside the last one', () => {
  const { container } = render(<SoldQuantity sold={mixed} suffix=" sold" amountClassName="figure" />)
  const spans = [...container.querySelectorAll('span')]
  expect(spans.map((span) => span.textContent)).toEqual(['1,5 kg', '3 u sold'])
})

test('every amount carries nowrap and the caller class, and the separator is plain text between the spans', () => {
  const { container } = render(<SoldQuantity sold={mixed} amountClassName="figure big" />)
  const spans = [...container.querySelectorAll('span')]
  expect(spans.map((span) => [...span.classList])).toEqual([
    ['nowrap', 'figure', 'big'],
    ['nowrap', 'figure', 'big'],
  ])
  expect(container.childNodes[1]?.nodeType).toBe(Node.TEXT_NODE)
  expect(container.childNodes[1]?.textContent).toBe(' · ')
})

test('an empty period reads its zero with the suffix', () => {
  const sold: Sold = { byUnit: [], productUnits: ['gram'] }
  const { container } = render(<SoldQuantity sold={sold} suffix=" sold" amountClassName="figure" />)
  expect(container.textContent).toBe('0 g sold')
})

test('no suffix leaves just the amounts', () => {
  const sold: Sold = { byUnit: [{ unit: 'unit', quantity: at('3') }], productUnits: ['unit'] }
  const { container } = render(<SoldQuantity sold={sold} amountClassName="figure" />)
  expect(container.textContent).toBe('3 u')
})
