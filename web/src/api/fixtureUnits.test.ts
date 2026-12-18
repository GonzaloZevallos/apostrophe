/**
 * The front fixtures of `GET /panel` and `GET /analysis` agree with themselves about Units
 * (GH-1590 part 1): in every period figure the `quantity_sold_by_unit` list matches the scalar
 * `quantity_sold`, every Unit it lists (and every Product row's `unit`) is in the top-level
 * `product_units`, and each list follows the order of `product_units` with no Unit twice.
 */

import { describe, expect, test } from 'vitest'
import analysisFixture from './fixtures/analysis.json'
import analysisEmptyFixture from './fixtures/analysis-empty.json'
import panelFixture from './fixtures/panel.json'
import type { Analysis } from './analysis'
import {
  analysisEmptyNoUnits,
  analysisEmptyOneUnit,
  analysisEmptySeveralUnits,
  analysisGramWithEmptyWeek,
  analysisMixed,
  analysisMixedLong,
  analysisMixedWithEmptyPeriods,
  panelEmptyNoUnits,
  panelEmptyOneUnit,
  panelEmptySeveralUnits,
  panelMixed,
} from './fixtures/unitVariants'

interface UnitQuantity {
  unit: string
  quantity: number
}

interface Figure {
  quantity_sold: number
  quantity_sold_by_unit: UnitQuantity[]
}

/** What is wrong with one figure's list, read against its own `quantity_sold` and `productUnits`. */
function listViolations(label: string, figure: Figure, productUnits: string[]): string[] {
  const found: string[] = []
  const list = figure.quantity_sold_by_unit
  if (list.length === 0 && figure.quantity_sold !== 0) found.push(`${label}: empty list but quantity_sold is ${figure.quantity_sold}`)
  const [only] = list
  if (list.length === 1 && only !== undefined && only.quantity !== figure.quantity_sold) {
    found.push(`${label}: ${only.unit} entry is ${only.quantity} but quantity_sold is ${figure.quantity_sold}`)
  }
  for (const entry of list) {
    if (!productUnits.includes(entry.unit)) found.push(`${label}: ${entry.unit} is not in product_units`)
  }
  const positions = list.map((entry) => productUnits.indexOf(entry.unit))
  const inOrder = positions.every((position, index) => index === 0 || position > (positions[index - 1] ?? position))
  if (!inOrder) found.push(`${label}: not in product_units order, or a Unit twice`)
  return found
}

interface ProductRow {
  unit: string
}

interface PanelDoc {
  periods: Record<'today' | 'week' | 'month', Figure>
  product_units: string[]
}

interface AnalysisDoc {
  month: Figure & { products: ProductRow[] }
  weeks: Figure[]
  months: Figure[]
  product_units: string[]
}

function panelViolations(doc: PanelDoc): string[] {
  return (['today', 'week', 'month'] as const).flatMap((key) =>
    listViolations(`periods.${key}`, doc.periods[key], doc.product_units),
  )
}

function analysisViolations(doc: AnalysisDoc): string[] {
  return [
    ...listViolations('month', doc.month, doc.product_units),
    ...doc.month.products
      .filter((row) => !doc.product_units.includes(row.unit))
      .map((row) => `month.products: ${row.unit} is not in product_units`),
    ...doc.weeks.flatMap((week, index) => listViolations(`weeks[${index}]`, week, doc.product_units)),
    ...doc.months.flatMap((month, index) => listViolations(`months[${index}]`, month, doc.product_units)),
  ]
}

describe('the front fixtures agree with themselves about Units', () => {
  test('panel.json', () => {
    expect(panelViolations(panelFixture as PanelDoc)).toEqual([])
  })

  test('analysis.json', () => {
    expect(analysisViolations(analysisFixture as AnalysisDoc)).toEqual([])
  })

  test('analysis-empty.json has no Unit anywhere', () => {
    const doc = analysisEmptyFixture as AnalysisDoc
    expect(doc.product_units).toEqual([])
    expect(analysisViolations(doc)).toEqual([])
  })
})

/** A typed variant as the check reads it: `VarietyRow` does not declare the `unit` the wire carries on a
 * Product row, so it is read off the row, and a row without a text `unit` stays out of the doc as a throw. */
function docOf(variant: Analysis): AnalysisDoc {
  return {
    ...variant,
    month: {
      ...variant.month,
      products: variant.month.products.map((row) => {
        const unit: unknown = Reflect.get(row, 'unit')
        if (typeof unit !== 'string') throw new Error(`product ${row.product_id} has no unit`)
        return { unit }
      }),
    },
  }
}

describe('the Unit variants agree with themselves about Units', () => {
  test.each([
    ['panelMixed', panelMixed],
    ['panelEmptyOneUnit', panelEmptyOneUnit],
    ['panelEmptySeveralUnits', panelEmptySeveralUnits],
    ['panelEmptyNoUnits', panelEmptyNoUnits],
  ])('%s', (_name, variant) => {
    expect(panelViolations(variant)).toEqual([])
  })

  test.each([
    ['analysisMixed', analysisMixed],
    ['analysisMixedLong', analysisMixedLong],
    ['analysisEmptyOneUnit', analysisEmptyOneUnit],
    ['analysisEmptySeveralUnits', analysisEmptySeveralUnits],
    ['analysisEmptyNoUnits', analysisEmptyNoUnits],
    ['analysisMixedWithEmptyPeriods', analysisMixedWithEmptyPeriods],
    ['analysisGramWithEmptyWeek', analysisGramWithEmptyWeek],
  ])('%s', (_name, variant) => {
    expect(analysisViolations(docOf(variant))).toEqual([])
  })
})

describe('the Unit check refuses a fixture that disagrees with itself', () => {
  const gram = (quantity: number): UnitQuantity => ({ unit: 'gram', quantity })
  const kilogram = (quantity: number): UnitQuantity => ({ unit: 'kilogram', quantity })

  test('a single entry that is not the scalar quantity', () => {
    const figure = { quantity_sold: 10, quantity_sold_by_unit: [gram(9)] }
    expect(listViolations('x', figure, ['gram'])).toEqual(['x: gram entry is 9 but quantity_sold is 10'])
  })

  test('an empty list next to a quantity sold', () => {
    const figure = { quantity_sold: 4, quantity_sold_by_unit: [] }
    expect(listViolations('x', figure, ['gram'])).toEqual(['x: empty list but quantity_sold is 4'])
  })

  test('a Unit missing from product_units', () => {
    const figure = { quantity_sold: 5, quantity_sold_by_unit: [kilogram(5)] }
    expect(listViolations('x', figure, ['gram'])).toEqual(['x: kilogram is not in product_units'])
  })

  test('a list out of order, and a Unit twice', () => {
    const swapped = { quantity_sold: 3, quantity_sold_by_unit: [kilogram(1), gram(2)] }
    const twice = { quantity_sold: 3, quantity_sold_by_unit: [gram(1), gram(2)] }
    const order = ['gram', 'kilogram']
    expect(listViolations('x', swapped, order)).toEqual(['x: not in product_units order, or a Unit twice'])
    expect(listViolations('x', twice, order)).toEqual(['x: not in product_units order, or a Unit twice'])
  })

  test('a Product row whose unit is not in product_units', () => {
    const doc: AnalysisDoc = {
      month: { quantity_sold: 0, quantity_sold_by_unit: [], products: [{ unit: 'liter' }] },
      weeks: [],
      months: [],
      product_units: ['gram'],
    }
    expect(analysisViolations(doc)).toEqual(['month.products: liter is not in product_units'])
  })
})
