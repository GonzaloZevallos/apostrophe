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
  analysisGramWithEmptyWeek,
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

const panelSold = (answer: Parameters<typeof toPanelView>[0]): Sold => toPanelView(structuredClone(answer)).periods.week.sold
const analysisView = (answer: Parameters<typeof toAnalysisView>[0]) => toAnalysisView(structuredClone(answer))
const analysisSold = (answer: Parameters<typeof toAnalysisView>[0]): Sold => analysisView(answer).month.sold

describe('the zero of an empty period', () => {
  test.each([
    ['panelEmptyOneUnit', panelSold(panelEmptyOneUnit), '0 g'],
    ['panelEmptySeveralUnits', panelSold(panelEmptySeveralUnits), '0 g · 0 kg'],
    ['panelEmptyNoUnits', panelSold(panelEmptyNoUnits), ''],
  ])('the default mode reads %s as Home does', (_name, sold, expected) => {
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

describe('with a tail', () => {
  const gramWeek = (): Sold => {
    const week = analysisView(analysisGramWithEmptyWeek).weeks[4]
    if (week === undefined) throw new Error('fixture has no such week')
    return week.sold
  }
  const empty = analysisSold(analysisEmptyNoUnits)
  const noUnits = panelSold(panelEmptyNoUnits)

  test('an all-gram Sold with a suffix reads the suffix, the separator, then the tail', () => {
    const { container } = render(<SoldQuantity sold={gramWeek()} suffix=" sold" tail="see more" />)
    expect(container.textContent).toBe('12,5 g sold · see more')
  })

  test('the tail is a direct sibling of the amount spans, after the one that holds the suffix', () => {
    const { container } = render(
      <SoldQuantity sold={panelSold(panelMixed)} suffix=" sold" tail={<b>tail</b>} amountClassName="cifra-n" />,
    )
    expect([...container.children].map((child) => child.tagName)).toEqual(['SPAN', 'SPAN', 'B'])
    expect([...container.childNodes].map((node) => node.textContent)).toEqual(['3 u', ' · ', '1,5 kg sold', ' · ', 'tail'])
    expect(container.childNodes[3]?.nodeType).toBe(Node.TEXT_NODE)
  })

  test.each([
    ['a lead and a tail, no amount', { lead: '0', sold: noUnits }, '0 · tail'],
    ['a tail alone', { sold: noUnits }, 'tail'],
    ['amounts and a tail', { sold: panelSold(panelMixed) }, '3 u · 1,5 kg · tail'],
    ['a lead, amounts and a tail', { lead: '12', sold: panelSold(panelMixed) }, '12 · 3 u · 1,5 kg · tail'],
    ['a lead and a collapsed zero, then a tail', { lead: '12', sold: empty, zero: 'collapsed' as const }, '12 · 0 · tail'],
    ['a collapsed zero and a tail', { sold: empty, zero: 'collapsed' as const }, '0 · tail'],
  ])('the separator before the tail: %s', (_name, props, expected) => {
    const { container } = render(<SoldQuantity {...props} tail="tail" />)
    expect(container.textContent).toBe(expected)
  })

  test('with no tail nothing is written after the last amount', () => {
    const { container } = render(<SoldQuantity sold={panelSold(panelMixed)} />)
    expect(container.textContent).toBe('3 u · 1,5 kg')
    expect(container.lastChild?.nodeName).toBe('SPAN')
  })

  test('Home keeps its markup when it passes no option', () => {
    const { container } = render(<SoldQuantity lead="0" sold={panelSold(panelEmptySeveralUnits)} amountClassName="cifra-n" />)
    expect(container.innerHTML).toBe(
      '<span class="nowrap">0</span> · <span class="nowrap cifra-n">0 g</span> · <span class="nowrap cifra-n">0 kg</span>',
    )
  })
})
