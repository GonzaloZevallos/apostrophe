/** `SoldQuantity`: the Sold text of a `Sold`, read back through Testing Library's `textContent`. */

import { render } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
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

const LEAD = '12 · average $ 11.000'
const gramSold: Sold = { byUnit: [{ unit: 'gram', quantity: at('3,5') }], productUnits: ['gram'] }

describe('with a lead', () => {
  test.each([
    ['gram', gramSold, '12 · average $ 11.000 · 3,5 g'],
    ['mixed', mixed, '12 · average $ 11.000 · 1,5 kg · 3 u'],
    ['empty with one Unit', { byUnit: [], productUnits: ['gram'] } satisfies Sold, '12 · average $ 11.000 · 0 g'],
    ['empty with several Units', { byUnit: [], productUnits: ['kilogram', 'unit'] } satisfies Sold, '12 · average $ 11.000 · 0 kg · 0 u'],
    ['empty with no Unit', { byUnit: [], productUnits: [] } satisfies Sold, '12 · average $ 11.000'],
  ])('%s reads %s', (_name, sold, expected) => {
    const { container } = render(<SoldQuantity lead={LEAD} sold={sold} />)
    expect(container.textContent).toBe(expected)
  })

  test('the lead sits in its own nowrap span, ahead of the amounts', () => {
    const { container } = render(<SoldQuantity lead={LEAD} sold={mixed} />)
    const spans = [...container.querySelectorAll('span')]
    expect(spans.map((span) => span.textContent)).toEqual([LEAD, '1,5 kg', '3 u'])
    expect(spans.map((span) => span.className)).toEqual(['nowrap', 'nowrap', 'nowrap'])
  })

  test('with no amount there is no separator after the lead', () => {
    const { container } = render(<SoldQuantity lead="0" sold={{ byUnit: [], productUnits: [] }} />)
    expect(container.textContent).toBe('0')
    expect(container.querySelectorAll('span')).toHaveLength(1)
  })
})

describe('the class of an amount', () => {
  test('is exactly nowrap without a caller class', () => {
    const { container } = render(<SoldQuantity sold={gramSold} />)
    expect(container.querySelector('span')?.className).toBe('nowrap')
  })

  test('is nowrap plus the caller class', () => {
    const { container } = render(<SoldQuantity sold={gramSold} amountClassName="cifra-n" />)
    expect(container.querySelector('span')?.className).toBe('nowrap cifra-n')
  })
})
