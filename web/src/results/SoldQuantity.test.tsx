/** `SoldQuantity`: the Sold text of a `Sold`, read back through Testing Library's `textContent`. */

import { render } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import type { Sold } from '../domain/sold'
import { gramsToHundredths } from '../domain/stockUnit'
import { toAnalysisView } from '../api/analysis'
import {
  analysisEmptyNoUnits,
  analysisEmptyOneUnit,
  analysisEmptySeveralUnits,
  analysisMixed,
  panelEmptyNoUnits,
  panelEmptyOneUnit,
  panelEmptySeveralUnits,
  panelMixed,
} from '../api/fixtures/unitVariants'
import { toPanelView } from '../api/panel'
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

const gramSold: Sold = { byUnit: [{ unit: 'gram', quantity: at('3,5') }], productUnits: ['gram'] }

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

const panelSold = (answer: Parameters<typeof toPanelView>[0]): Sold => toPanelView(structuredClone(answer)).periods.week.sold
const analysisView = (answer: Parameters<typeof toAnalysisView>[0]) => toAnalysisView(structuredClone(answer))
const analysisSold = (answer: Parameters<typeof toAnalysisView>[0]): Sold => analysisView(answer).month.sold

describe('the zero of an empty period', () => {
  test.each([
    ['panelEmptyOneUnit', panelSold(panelEmptyOneUnit), '0 g'],
    ['panelEmptySeveralUnits', panelSold(panelEmptySeveralUnits), '0 g · 0 kg'],
    ['panelEmptyNoUnits', panelSold(panelEmptyNoUnits), ''],
  ])('the default mode reads %s as one zero per Unit', (_name, sold, expected) => {
    const { container } = render(<SoldQuantity sold={sold} />)
    expect(container.textContent).toBe(expected)
    const { container: explicit } = render(<SoldQuantity sold={sold} zero="perUnit" />)
    expect(explicit.innerHTML).toBe(container.innerHTML)
  })

  test.each([
    ['analysisEmptyOneUnit', analysisSold(analysisEmptyOneUnit), '0 g'],
    ['analysisEmptySeveralUnits', analysisSold(analysisEmptySeveralUnits), '0'],
    ['analysisEmptyNoUnits', analysisSold(analysisEmptyNoUnits), '0'],
  ])("'collapsed' reads %s as one amount span", (_name, sold, expected) => {
    const { container } = render(<SoldQuantity sold={sold} zero="collapsed" amountClassName="cifra-n" />)
    expect(container.textContent).toBe(expected)
    expect([...container.querySelectorAll('span')].map((span) => span.className)).toEqual(['nowrap cifra-n'])
  })

  test.each([
    ['panelMixed', panelSold(panelMixed)],
    ['analysisMixed', analysisSold(analysisMixed)],
  ])('a mixed list reads the same in both modes: %s', (_name, sold) => {
    const { container: perUnit } = render(<SoldQuantity sold={sold} zero="perUnit" amountClassName="cifra-n" />)
    const { container: collapsed } = render(<SoldQuantity sold={sold} zero="collapsed" amountClassName="cifra-n" />)
    expect(perUnit.textContent).toBe('3 u · 1,5 kg')
    expect(collapsed.innerHTML).toBe(perUnit.innerHTML)
  })
})
