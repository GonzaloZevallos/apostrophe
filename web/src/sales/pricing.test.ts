/**
 * Re-pricing cases (`repricing` in `pricing-matrix.json`) run through the real `priceSale` and
 * `linesRepriced`. The matrix keeps the type rule as `vip` and `storedRule` maps it to `type`;
 * it has no date key, so a date change is a different quote on the same lines. A case fails
 * hard, naming itself, when a referenced entry has a line with an empty or duplicate id, when
 * its lines disagree on customerIsVip or settings, or when the pair differs in line ids or
 * their order, gramsHundredths, gift, specialPrice or shippingCharged. Entries no case names
 * keep their old shape (lines without ids).
 */
import { describe, expect, test } from 'vitest'
import { UNITS } from '../components/fixedSets'
import type { Variety } from '../screens/Variedades'
import matrix from './pricing-matrix.json'
import { QUANTITY_CEILING_HUNDREDTHS } from '../domain/stockUnit'
import { isUnit, type Unit } from '../domain/units'
import {
  LINE_STEP_HUNDREDTHS,
  GiftWithSpecialPrice,
  InvalidSpecialPrice,
  NonPositiveGrams,
  NoPriceThatDay,
  type LineInput,
  type PriceLinesInput,
  type PaymentChoice,
  type PricedSale,
  type PricedSaleLine,
  type PricingRule,
  type SaleLineInput,
  basisOf,
  bulkBasis,
  changeFor,
  fromHundredths,
  hundredthsOfApiGrams,
  linesRepriced,
  payStateOf,
  payStateOfEffective,
  paymentChoiceOf,
  priceLine,
  priceLines,
  priceLinesInputOf,
  priceSale,
  pricedWithType,
  productUnitOf,
  quantityOfHundredths,
  quoteOf,
  rowPrices,
  saleTotals,
  signedHundredthsOfApiGrams,
  toHundredths,
  validateSale,
} from './pricing'
import { aProduct } from '../test/products'

const ERRORS = {
  NonPositiveGrams,
  GiftWithSpecialPrice,
  InvalidSpecialPrice,
  NoPriceThatDay,
} as const

/** The matrix still names the type rule `vip`; a line priced by a type's price is `type` now
 * (the same mapping `tests/sales/test_pricing_matrix.py` makes). */
const storedRule = (rule: string): string => (rule === 'vip' ? 'type' : rule)

/** The seven Unit keys, read from the production `UNITS` set: no list of them is written here. */
const UNIT_KEYS: readonly string[] = UNITS.map((option) => option.value)

/** What `checkedUnits` reads of a summing row: a totals entry's lines carry a `unit`, a sales case
 * names a `units` map keyed like its `quotes` and covering every product its lines use. */
interface UnitCarrier {
  lines: readonly { unit?: unknown; product?: string }[]
  quotes?: Record<string, unknown>
  units?: Record<string, unknown>
}

function checkedUnit(caseName: string, where: string, holder: object, name: string): void {
  const found = Object.entries(holder).find(([entryName]) => entryName === name)
  if (found === undefined) throw new Error(`${caseName}: ${where} is missing`)
  const value = found[1]
  if (value === null) throw new Error(`${caseName}: ${where} is null`)
  if (typeof value !== 'string' || !UNIT_KEYS.includes(value)) {
    throw new Error(`${caseName}: ${where} is not a Unit: ${JSON.stringify(value)}`)
  }
}

/** The unit a summing row carries, refused naming the case when it is missing, null or not a Unit
 * (the same messages as `_check_units` in `tests/sales/test_pricing_matrix.py`). Nothing prices
 * with it yet. */
function checkedUnits(caseName: string, entry: UnitCarrier): void {
  const { quotes, units } = entry
  if (quotes === undefined) {
    entry.lines.forEach((line, index) => checkedUnit(caseName, `line ${index} unit`, line, 'unit'))
    return
  }
  if (units === undefined) throw new Error(`${caseName}: units is missing`)
  const products = [...Object.keys(quotes), ...entry.lines.map((line) => line.product ?? '')]
  for (const product of new Set(products)) checkedUnit(caseName, `units[${product}]`, units, product)
  for (const product of Object.keys(units)) {
    if (!(product in quotes)) throw new Error(`${caseName}: units[${product}] names no quote`)
  }
}

/** The Unit a matrix row names, narrowed by `isUnit` and refused naming the case and the field. The one
 * way a harness here turns a matrix string into a `Unit`: never a cast, never a default. */
function matrixUnit(caseName: string, where: string, value: unknown): Unit {
  if (!isUnit(value)) throw new Error(`${caseName}: ${where} is not a Unit: ${JSON.stringify(value)}`)
  return value
}

// The pricing matrix (`pricing-matrix.json`) is shared with `tests/sales/test_pricing_matrix.py`:
// a rule change in the domain that isn't mirrored here breaks one side or the other.
describe('priceLine, against the shared pricing matrix', () => {
  for (const line of matrix.lines) {
    test(line.name, () => {
      // A `lines` case is one line: its basis is its own quantity.
      const raw = line.input as Omit<LineInput, 'bulkBasisHundredths'>
      const input: LineInput = { ...raw, bulkBasisHundredths: raw.gramsHundredths }
      if ('error' in line.expect) {
        const ErrorClass = ERRORS[line.expect.error as keyof typeof ERRORS]
        expect(() => priceLine(input)).toThrow(ErrorClass)
      } else {
        const result = priceLine(input)
        expect(result.rule).toBe(storedRule(line.expect.rule) as PricingRule)
        expect(result.pricePerGram).toBe(line.expect.pricePerGram)
        expect(result.lineTotal).toBe(line.expect.lineTotal)
      }
    })
  }
})

describe('saleTotals, against the shared pricing matrix', () => {
  for (const entry of matrix.totals) {
    test(entry.name, () => {
      checkedUnits(entry.name, entry)
      const units = entry.lines.map((line, index) => matrixUnit(entry.name, `line ${index} unit`, line.unit))
      const basis = bulkBasis(entry.lines.map((line, index) => ({ ...line, unit: units[index] ?? null })))
      const results = entry.lines.map((line, index) => {
        const { unit: _unit, ...rest } = line
        const bulkBasisHundredths = basisOf(basis, units[index] ?? null)
        return priceLine({ ...(rest as Omit<LineInput, 'bulkBasisHundredths'>), bulkBasisHundredths })
      })
      if ('expectRules' in entry) {
        expect(results.map((r) => r.rule)).toEqual((entry.expectRules ?? []).map(storedRule))
      }
      const priced = results.map((result, i) => {
        const input = entry.lines[i] as Omit<LineInput, 'bulkBasisHundredths'>
        return { gift: input.gift, gramsHundredths: input.gramsHundredths, lineTotal: result.lineTotal }
      })
      const totals = saleTotals(priced, entry.shippingCharged)
      expect(totals.total).toBe(entry.expectTotal)
    })
  }
})

type SalesCase = {
  name: string
  quotes: Record<string, { listPrice: number; bulk: { price: number; minimumHundredths: number } | null; vipPrice: number | null } | undefined>
  settings: { bulk: boolean; vip: boolean }
  customerIsVip: boolean
  units: Record<string, string | undefined>
  lines: { product: string; gramsHundredths: number; gift: boolean; specialPrice: number | null }[]
  expect: { lines: { rule: string; pricePerGram: number; lineTotal: number }[]; total: number }
}

describe('priceLines and priceSale, against the shared sales matrix', () => {
  for (const sales of matrix.sales as SalesCase[]) {
    test(sales.name, () => {
      checkedUnits(sales.name, sales)
      const quoted = Object.entries(sales.quotes).flatMap(([name, quote]) => (quote === undefined ? [] : [[name, quote] as const]))
      const names = quoted.map(([name]) => name)
      const products = quoted.map(([name, quote], index) =>
        variety(
          index + 1,
          entry({
            list_price: quote.listPrice,
            bulk_price: quote.bulk === null ? null : quote.bulk.price,
            bulk_minimum: quote.bulk === null ? null : quote.bulk.minimumHundredths / 100,
            type_prices: quote.vipPrice === null ? [] : [{ customer_type_id: 1, price: quote.vipPrice }],
          }),
          matrixUnit(sales.name, `units[${name}]`, sales.units[name]),
        ),
      )
      const saleLines = sales.lines.map((line, index) => ({
        id: String(index),
        productId: names.indexOf(line.product) + 1,
        gramsHundredths: line.gramsHundredths,
        gift: line.gift,
        specialPrice: line.specialPrice,
      }))
      const common = { customerTypeId: sales.customerIsVip ? 1 : null, pricingSettings: sales.settings, products }
      const priced = priceLines({
        ...common,
        lines: saleLines.map((line) => ({
          id: line.id,
          productId: line.productId,
          gramsHundredths: line.gramsHundredths,
          gift: line.gift,
          special: line.specialPrice === null ? { kind: 'none' } : { kind: 'amount', value: line.specialPrice },
        })),
      })
      expect(priced.map((line) => line.pricing)).toEqual(
        sales.expect.lines.map((line) => ({
          rule: storedRule(line.rule),
          pricePerGram: line.pricePerGram,
          lineTotal: line.lineTotal,
        })),
      )
      expect(priceSale({ ...common, lines: saleLines, shippingCharged: 0 }).totals.total).toBe(sales.expect.total)
    })
  }
})

describe('bulkBasis', () => {
  const quote = (bulk: boolean) => ({
    listPrice: 1000,
    bulk: bulk ? { price: 700, minimumHundredths: 1000 } : null,
    vipPrice: null,
  })
  const line = (over: Partial<Parameters<typeof bulkBasis>[0][number]> = {}): Parameters<typeof bulkBasis>[0][number] => ({
    gift: false,
    specialPrice: null,
    quote: quote(true),
    gramsHundredths: 500,
    unit: 'gram',
    ...over,
  })

  test('adds the lines that can reach a bulk price, exactly', () => {
    expect(basisOf(bulkBasis([line({ gramsHundredths: 499 }), line({ gramsHundredths: 501 })]), 'gram')).toBe(1000)
  })

  test('a gift, a special price, no quote, no bulk, no Unit and a quantity of 0 or less add nothing', () => {
    const basis = bulkBasis([
      line(),
      line({ gift: true }),
      line({ specialPrice: 100 }),
      line({ quote: null }),
      line({ quote: quote(false) }),
      line({ gramsHundredths: 0 }),
      line({ gramsHundredths: -5 }),
      line({ unit: null }),
    ])
    expect([...basis]).toEqual([['gram', 500]])
    expect(bulkBasis([]).size).toBe(0)
  })

  test('500 gram + 500 unit gives exactly two keys, each its own sum', () => {
    const basis = bulkBasis([line(), line({ unit: 'unit' })])
    expect([...basis].sort()).toEqual([
      ['gram', 500],
      ['unit', 500],
    ])
  })

  test('two lines at 9999999999999,99 give an exact sum', () => {
    expect(basisOf(bulkBasis([line({ gramsHundredths: 999999999999999 }), line({ gramsHundredths: 999999999999999 })]), 'gram')).toBe(
      1999999999999998,
    )
  })
})

describe('basisOf', () => {
  test('is 0 for a null Unit and for a Unit with no sum, and the sum otherwise', () => {
    const basis = new Map<Unit, number>([['gram', 300]])
    expect(basisOf(basis, null)).toBe(0)
    expect(basisOf(basis, 'liter')).toBe(0)
    expect(basisOf(basis, 'gram')).toBe(300)
  })
})

describe('productUnitOf', () => {
  test('gives the Unit of a Product that has one', () => {
    expect(productUnitOf(variety(1, null, 'liter'))).toBe('liter')
  })

  test.each([undefined, 'grams', 'constructor', 'toString', '__proto__', null, 5])('gives null for a unit of %j', (value) => {
    expect(productUnitOf(varietyWithUnitValue(1, null, value))).toBeNull()
  })

  test('gives null for an absent Product', () => {
    expect(productUnitOf(undefined)).toBeNull()
  })
})

describe('priceLines, the Bulk basis per Unit', () => {
  const BULK = entry({ list_price: 14000, bulk_price: 13000, bulk_minimum: 10 })
  const PRODUCTS = [
    variety(1, BULK, 'gram'),
    variety(2, BULK, 'unit'),
    variety(3, BULK, 'gram'),
    varietyWithUnitValue(4, BULK, undefined),
    varietyWithUnitValue(5, entry({ list_price: 14000, bulk_price: 13000, bulk_minimum: 0 }), 'grams'),
  ]
  const typed = (productId: number, gramsHundredths: number, over: Partial<PriceLinesInput> = {}): PriceLinesInput => ({
    id: String(productId),
    productId,
    gramsHundredths,
    gift: false,
    special: { kind: 'none' },
    ...over,
  })
  const rules = (lines: PriceLinesInput[]) =>
    priceLines({ lines, products: PRODUCTS, customerTypeId: null, pricingSettings: { bulk: true, vip: true } }).map(
      (line) => line.pricing?.rule ?? null,
    )

  test('500 g of A and 500 u of G are both list', () => {
    expect(rules([typed(1, 500), typed(2, 500)])).toEqual(['list', 'list'])
  })

  test('adding 500 g of B makes A and B bulk while G stays list', () => {
    expect(rules([typed(1, 500), typed(2, 500), typed(3, 500)])).toEqual(['bulk', 'list', 'bulk'])
  })

  test('a line with no valid Unit never takes bulk, and a Gift or a Special price keeps its price', () => {
    expect(rules([typed(4, 5000), typed(1, 5000)])).toEqual(['list', 'bulk'])
    expect(rules([typed(4, 500, { gift: true }), typed(4, 500, { special: { kind: 'amount', value: 900 } })])).toEqual([
      'gift',
      'special',
    ])
  })

  test('a line with no valid Unit and a bulk minimum of 0 is list', () => {
    expect(rules([typed(5, 500), typed(4, 500)])).toEqual(['list', 'list'])
  })
})

describe('priceLines, the lines that stay unpriced', () => {
  const PRODUCTS = [
    gramVariety(1, entry({ list_price: 14000, bulk_price: 13000, bulk_minimum: 10 })),
    gramVariety(2, entry({ list_price: 14000, bulk_price: 13000, bulk_minimum: 10 })),
    gramVariety(3, null),
  ]
  const run = (lines: PriceLinesInput[]) =>
    priceLines({ lines, products: PRODUCTS, customerTypeId: null, pricingSettings: { bulk: true, vip: true } })
  const typed = (id: string, over: Partial<PriceLinesInput> = {}): PriceLinesInput => ({
    id,
    productId: 1,
    gramsHundredths: 500,
    gift: false,
    special: { kind: 'none' },
    ...over,
  })

  test('half-typed lines, an invalid special and a gift with an amount are null and the rest keep bulk', () => {
    const result = run([
      typed('a'),
      typed('b', { productId: 2 }),
      typed('no product', { productId: null }),
      typed('no grams', { gramsHundredths: null }),
      typed('zero grams', { gramsHundredths: 0 }),
      typed('invalid', { special: { kind: 'invalid' } }),
      typed('gift amount', { gift: true, special: { kind: 'amount', value: 5 } }),
      typed('no price that day', { productId: 3 }),
    ])
    expect(result.map((line) => line.id)).toEqual(['a', 'b', 'no product', 'no grams', 'zero grams', 'invalid', 'gift amount', 'no price that day'])
    expect(result.map((line) => line.pricing?.rule ?? null)).toEqual(['bulk', 'bulk', null, null, null, null, null, null])
  })

  test('a special price on a product with no price that day is priced special and adds 0', () => {
    const result = run([typed('a', { productId: 3, special: { kind: 'amount', value: 900 } }), typed('b', { productId: 2 })])
    expect(result[0]?.pricing).toMatchObject({ rule: 'special', lineTotal: 900 })
    expect(result[1]?.pricing?.rule).toBe('list')
  })

  test('removing a line takes its quantity out of the basis', () => {
    expect(run([typed('a'), typed('b', { productId: 2 })]).map((line) => line.pricing?.rule)).toEqual(['bulk', 'bulk'])
    expect(run([typed('a')]).map((line) => line.pricing?.rule)).toEqual(['list'])
  })
})

// The candidate filter `priceLines` applies to one line, as a table: it protects the routed
// `NuevaVenta.tsx`, which builds its lines from typed text and calls `priceLines` directly.
describe('priceLines, which lines are candidates (the shared filter)', () => {
  const PRODUCTS = [gramVariety(1, entry({ list_price: 14000, bulk_price: 13000, bulk_minimum: 10 })), gramVariety(3, null)]
  const only = (over: Partial<PriceLinesInput>) =>
    priceLines({
      lines: [{ id: 'x', productId: 1, gramsHundredths: 500, gift: false, special: { kind: 'none' }, ...over }],
      products: PRODUCTS,
      customerTypeId: null,
      pricingSettings: { bulk: true, vip: true },
    })[0]?.pricing ?? null

  test.each<[string, Partial<PriceLinesInput>, string | null]>([
    ['a priced line', {}, 'list'],
    ['no product', { productId: null }, null],
    ['no quantity', { gramsHundredths: null }, null],
    ['a quantity of 0', { gramsHundredths: 0 }, null],
    ['a negative quantity', { gramsHundredths: -5 }, null],
    ['an invalid special price', { special: { kind: 'invalid' } }, null],
    ['a gift with an amount', { gift: true, special: { kind: 'amount', value: 5 } }, null],
    ['no quote, no gift and no special price', { productId: 3 }, null],
    ['a product the list does not hold, with a gift', { productId: 99, gift: true }, 'gift'],
    ['a product the list does not hold, with a special price', { productId: 99, special: { kind: 'amount', value: 900 } }, 'special'],
  ])('%s', (_name, over, rule) => {
    expect(only(over)?.rule ?? null).toBe(rule)
  })
})

describe('saleTotals', () => {
  test('splits grams sold from grams gifted', () => {
    const totals = saleTotals(
      [
        { gift: false, gramsHundredths: 350, lineTotal: 1000 },
        { gift: true, gramsHundredths: 50, lineTotal: 0 },
      ],
      0,
    )
    expect(totals.gramsSoldHundredths).toBe(350)
    expect(totals.gramsGiftedHundredths).toBe(50)
    expect(totals.goods).toBe(1000)
  })
})

describe('toHundredths', () => {
  test.each([
    ['3', 300],
    ['3.5', 350],
    ['3.05', 305],
    ['0.01', 1],
    ['10', 1000],
  ])('%s grams -> %i hundredths', (grams, expected) => {
    expect(toHundredths(grams)).toBe(expected)
  })

  test.each(['abc', '3,5', '3.555', '-3', ''])(
    'rejects %j, which parse.ts should never have let through',
    (grams) => {
      expect(() => toHundredths(grams)).toThrow()
    },
  )
})

describe('fromHundredths', () => {
  test('is the inverse of toHundredths, for display', () => {
    expect(fromHundredths(toHundredths('3.5'))).toBe(3.5)
  })
})

const NO_PAYMENT = { payState: null, method: null, total: 0 } as const

describe('validateSale', () => {
  test('flags a line with no price that day, naming the variety from the screen\'s own line', () => {
    const errors = validateSale({
      ...NO_PAYMENT,
      hasCustomer: false,
      lines: [
        { id: 'a', varietyName: 'Sativa', gift: false, specialPrice: null, quote: null },
      ],
    })
    expect(errors).toEqual([
      { field: 'line:a', message: 'Sativa has no price for that date' },
    ])
  })

  test('does not flag a gift line or a special-price line with no quote', () => {
    const errors = validateSale({
      ...NO_PAYMENT,
      hasCustomer: false,
      lines: [
        { id: 'a', varietyName: 'Sativa', gift: true, specialPrice: null, quote: null },
        { id: 'b', varietyName: 'Indica', gift: false, specialPrice: 500, quote: null },
      ],
    })
    expect(errors).toEqual([])
  })

  test('flags Debiendo with no customer', () => {
    const errors = validateSale({ ...NO_PAYMENT, payState: 'owing', hasCustomer: false, lines: [] })
    expect(errors).toEqual([
      { field: 'customer', message: 'To leave it owing, pick a customer' },
    ])
  })

  test('does not flag Debiendo once a customer is chosen', () => {
    const errors = validateSale({ ...NO_PAYMENT, payState: 'owing', hasCustomer: true, lines: [] })
    expect(errors).toEqual([])
  })

  test('does not flag a Paid sale with a method, or a sale with no state chosen', () => {
    expect(validateSale({ payState: 'paid', method: 1, total: 500, hasCustomer: false, lines: [] })).toEqual([])
    expect(validateSale({ ...NO_PAYMENT, hasCustomer: false, lines: [] })).toEqual([])
  })

  test('flags Paid above $0 with no method, on the method field', () => {
    const errors = validateSale({ payState: 'paid', method: null, total: 500, hasCustomer: false, lines: [] })
    expect(errors).toEqual([{ field: 'method' }])
  })

  test('a Paid sale of $0 needs no method', () => {
    expect(validateSale({ payState: 'paid', method: null, total: 0, hasCustomer: false, lines: [] })).toEqual([])
  })

  test('a method held under Owing is not a missing method', () => {
    expect(validateSale({ payState: 'owing', method: null, total: 500, hasCustomer: true, lines: [] })).toEqual([])
  })
})

describe('paymentChoiceOf', () => {
  test('Owing is owing, whatever method is still held', () => {
    expect(paymentChoiceOf('owing', null, 500)).toEqual({ kind: 'owing' })
    expect(paymentChoiceOf('owing', 1, 500)).toEqual({ kind: 'owing' })
  })

  test('Paid sends the chosen method', () => {
    expect(paymentChoiceOf('paid', 1, 500)).toEqual({ kind: 'paid', payment_method_id: 1 })
    expect(paymentChoiceOf('paid', 2, 500)).toEqual({ kind: 'paid', payment_method_id: 2 })
  })

  test('Paid with no method sends nothing (allowed only at $0)', () => {
    expect(paymentChoiceOf('paid', null, 0)).toBeNull()
    expect(paymentChoiceOf('paid', null, 500)).toBeNull()
  })

  test('no state chosen sends nothing, even with a method held', () => {
    expect(paymentChoiceOf(null, null, 500)).toBeNull()
    expect(paymentChoiceOf(null, 2, 500)).toBeNull()
  })
})

// The only place a bulk minimum's API grams (a JSON float, QuantityOut) may turn into
// hundredths (plan, invariants: "no Math.round, toFixed or float multiplication on
// grams"; Tech Lead review: a screen calling `toFixed` on grams is a violation).
describe('hundredthsOfApiGrams', () => {
  test('a whole number of grams', () => {
    expect(hundredthsOfApiGrams(10)).toBe(1000)
  })

  test('one and two decimal places', () => {
    expect(hundredthsOfApiGrams(0.5)).toBe(50)
    expect(hundredthsOfApiGrams(3.33)).toBe(333)
  })

  test('rejects a shape toHundredths itself would reject', () => {
    expect(() => hundredthsOfApiGrams(Number.NaN)).toThrow()
  })
})

// The type candidate, one case per way the preview can go (ADR-0059): the tie order is type,
// bulk, list, so the preview names the same rule the save records.
describe('priceLine, the Customer type candidate', () => {
  const BOTH_ON = { bulk: true, vip: true }
  const quote = (typePrice: number | null) => ({
    listPrice: 12000,
    bulk: { price: 10000, minimumHundredths: 10000 },
    vipPrice: typePrice,
  })
  const price = (over: Partial<LineInput>) => {
    const input = {
      gift: false,
      specialPrice: null,
      customerIsVip: true,
      settings: BOTH_ON,
      quote: quote(9000),
      gramsHundredths: 5000,
      ...over,
    }
    return priceLine({ ...input, bulkBasisHundredths: input.bulkBasisHundredths ?? input.gramsHundredths })
  }

  test('the type price is lowest: the line is the type', () => {
    expect(price({})).toMatchObject({ rule: 'type', pricePerGram: 9000 })
  })

  test('the type price ties with bulk at the minimum: the line is the type', () => {
    expect(price({ quote: quote(10000), gramsHundredths: 10000 })).toMatchObject({ rule: 'type', pricePerGram: 10000 })
  })

  test('the type price above bulk at a large quantity: the line is bulk', () => {
    expect(price({ quote: quote(11000), gramsHundredths: 15000 })).toMatchObject({ rule: 'bulk', pricePerGram: 10000 })
  })

  test('a customer with no type, no customer, or the switch off: priced as list or bulk', () => {
    expect(price({ customerIsVip: false })).toMatchObject({ rule: 'list', pricePerGram: 12000 })
    expect(price({ settings: { bulk: true, vip: false } })).toMatchObject({ rule: 'list', pricePerGram: 12000 })
    expect(price({ quote: quote(null) })).toMatchObject({ rule: 'list', pricePerGram: 12000 })
  })
})

type PriceEntry = NonNullable<Variety['current_price']>

const entry = (over: Partial<PriceEntry> = {}): PriceEntry => ({
  id: 1,
  effective_from: '2026-09-01',
  list_price: 1000,
  bulk_price: null,
  bulk_minimum: null,
  vip_price: null,
  ...over,
})
const variety = (id: number, price: PriceEntry | null, unit: Unit): Variety =>
  aProduct({ id, name: `Variety ${id}`, archived: false, current_price: price, unit })

/** A gram Product, spelled out: for the cases whose rows name no Unit (no matrix key carries one). */
const gramVariety = (id: number, price: PriceEntry | null): Variety => variety(id, price, 'gram')

/** A Product whose `unit` is whatever `value` is (missing, a string that is no Unit): what an API fault
 * would leave. `Object.assign` types the result as `Variety` without a cast. */
const varietyWithUnitValue = (id: number, price: PriceEntry | null, value: unknown): Variety =>
  Object.assign({}, variety(id, price, 'gram'), { unit: value })

/** A Product with no `unit` key at all, built with `aProduct` and then stripped: the request's
 * `delete unit`, done the typed way. `Reflect.deleteProperty` needs no cast and no suppression. */
function varietyWithoutUnit(id: number, price: PriceEntry | null): Variety {
  const product = variety(id, price, 'gram')
  Reflect.deleteProperty(product, 'unit')
  return product
}

describe('quoteOf', () => {
  test('no current price gives null', () => {
    expect(quoteOf(gramVariety(1, null), 7)).toBeNull()
  })

  test('a bulk price without a bulk minimum, and the reverse, give no bulk', () => {
    expect(quoteOf(gramVariety(1, entry({ bulk_price: 900 })), null)?.bulk).toBeNull()
    expect(quoteOf(gramVariety(1, entry({ bulk_minimum: 10 })), null)?.bulk).toBeNull()
  })

  test('a bulk price with a minimum gives the minimum in hundredths', () => {
    expect(quoteOf(gramVariety(1, entry({ bulk_price: 900, bulk_minimum: 10.05 })), null)?.bulk).toEqual({
      price: 900,
      minimumHundredths: 1005,
    })
  })

  test('a null type gives a null vipPrice even when a type has a price', () => {
    const v = gramVariety(1, entry({ type_prices: [{ customer_type_id: 7, price: 800 }] }))
    expect(quoteOf(v, null)?.vipPrice).toBeNull()
  })

  test('a type with no price gives a null vipPrice, with type_prices omitted or empty', () => {
    expect(quoteOf(gramVariety(1, entry()), 7)?.vipPrice).toBeNull()
    expect(quoteOf(gramVariety(1, entry({ type_prices: [] })), 7)?.vipPrice).toBeNull()
    expect(quoteOf(gramVariety(1, entry({ type_prices: [{ customer_type_id: 8, price: 800 }] })), 7)?.vipPrice).toBeNull()
  })

  test('a type that has a price gives that price', () => {
    const v = gramVariety(1, entry({ type_prices: [{ customer_type_id: 7, price: 800 }] }))
    expect(quoteOf(v, 7)).toEqual({ listPrice: 1000, bulk: null, vipPrice: 800 })
  })
})

describe('priceSale', () => {
  const BOTH_ON = { bulk: true, vip: true }
  const PRODUCTS = [
    gramVariety(
      1,
      entry({
        list_price: 1000,
        bulk_price: 900,
        bulk_minimum: 10,
        type_prices: [
          { customer_type_id: 7, price: 800 },
          { customer_type_id: 8, price: 800 },
        ],
      }),
    ),
  ]
  const line = (over: Partial<SaleLineInput> = {}): SaleLineInput => ({
    id: 'a',
    productId: 1,
    gramsHundredths: 350,
    gift: false,
    specialPrice: null,
    ...over,
  })
  const sale = (lines: SaleLineInput[], over: Partial<Parameters<typeof priceSale>[0]> = {}) =>
    priceSale({
      lines,
      customerTypeId: null,
      pricingSettings: BOTH_ON,
      products: PRODUCTS,
      shippingCharged: 0,
      ...over,
    })

  test('a Special price on an unknown product is priced at its total', () => {
    const result = sale([line({ productId: 99, specialPrice: 5000 })])
    expect(result.lines[0]?.pricing).toMatchObject({ rule: 'special', lineTotal: 5000, customerTypeId: null })
    expect(result.totals.goods).toBe(5000)
  })

  test('a Gift on an unknown product gives gift, $0', () => {
    const result = sale([line({ productId: 99, gift: true })])
    expect(result.lines[0]?.pricing).toEqual({ rule: 'gift', pricePerGram: 0, lineTotal: 0, customerTypeId: null })
    expect(result.totals).toMatchObject({ goods: 0, gramsGiftedHundredths: 350 })
  })

  test('a list line on an unknown product gives null and adds 0', () => {
    const result = sale([line({ productId: 99 })])
    expect(result.lines[0]).toEqual({ id: 'a', gift: false, gramsHundredths: 350, pricing: null })
    expect(result.totals).toMatchObject({ goods: 0, gramsSoldHundredths: 0, gramsGiftedHundredths: 0 })
  })

  test('an unpriced line keeps its grams but adds none to the totals', () => {
    const result = sale([line({ id: 'a' }), line({ id: 'b', productId: 99, gramsHundredths: 500 })])
    expect(result.lines[1]?.gramsHundredths).toBe(500)
    expect(result.totals.gramsSoldHundredths).toBe(350)
    expect(result.totals.goods).toBe(result.lines[0]?.pricing?.lineTotal)
  })

  test('a Gift with 0 grams gives null pricing and no gifted grams', () => {
    const result = sale([line({ gift: true, gramsHundredths: 0 })])
    expect(result.lines[0]?.pricing).toBeNull()
    expect(result.totals.gramsGiftedHundredths).toBe(0)
  })

  test('a malformed bulk minimum makes it throw, not a null line', () => {
    const bad = [gramVariety(1, entry({ bulk_price: 900, bulk_minimum: 1e21 }))]
    expect(() => sale([line()], { products: bad })).toThrow(Error)
    expect(() => sale([line()], { products: bad })).not.toThrow(NoPriceThatDay)
  })

  test('totals include shipping', () => {
    const result = sale([line()], { shippingCharged: 1500 })
    expect(result.totals).toMatchObject({ shippingCharged: 1500, goods: 3500, total: 5000 })
  })

  test('a typed customer with the switch off gives list and a null type', () => {
    const result = sale([line()], { customerTypeId: 7, pricingSettings: { bulk: true, vip: false } })
    expect(result.lines[0]?.pricing).toMatchObject({ rule: 'list', customerTypeId: null })
  })

  const TABLE: { name: string; settings: { bulk: boolean; vip: boolean }; typeId: number | null; grams: number }[] = [
    { name: 'no rules, typed customer', settings: { bulk: false, vip: false }, typeId: 7, grams: 350 },
    { name: 'both on, with a type', settings: BOTH_ON, typeId: 7, grams: 350 },
    { name: 'both on, without a type', settings: BOTH_ON, typeId: null, grams: 350 },
    { name: 'a bulk line at its minimum, no type', settings: BOTH_ON, typeId: null, grams: 1000 },
    { name: 'a bulk line at its minimum, with a type', settings: BOTH_ON, typeId: 7, grams: 1000 },
  ]
  test.each(TABLE)('agrees with priceLine: $name', ({ settings, typeId, grams }) => {
    const product = PRODUCTS[0] as Variety
    const direct = priceLine({
      gift: false,
      specialPrice: null,
      customerIsVip: typeId !== null,
      settings,
      quote: quoteOf(product, typeId),
      gramsHundredths: grams,
      bulkBasisHundredths: grams,
    })
    const result = sale([line({ gramsHundredths: grams })], { customerTypeId: typeId, pricingSettings: settings })
    expect(result.lines[0]?.pricing).toEqual({
      ...direct,
      customerTypeId: direct.rule === 'type' ? typeId : null,
    })
  })
})

describe('linesRepriced', () => {
  type Pricing = NonNullable<PricedSaleLine['pricing']>
  const pricing = (over: Partial<Pricing> = {}): Pricing => ({
    rule: 'list',
    pricePerGram: 1000,
    lineTotal: 1000,
    customerTypeId: null,
    ...over,
  })
  const priced = (id: string, p: Pricing | null): PricedSaleLine => ({
    id,
    gift: p?.rule === 'gift',
    gramsHundredths: 100,
    pricing: p,
  })
  const result = (...lines: PricedSaleLine[]): PricedSale => ({
    lines,
    totals: saleTotals([], 0),
  })
  const typed = (typeId: number, price = 800) =>
    pricing({ rule: 'type', pricePerGram: price, customerTypeId: typeId })

  test('a line added or removed is not compared', () => {
    expect(linesRepriced(result(priced('a', pricing())), result(priced('a', pricing()), priced('b', typed(7))))).toBe(false)
    expect(linesRepriced(result(priced('a', pricing()), priced('b', typed(7))), result(priced('a', pricing())))).toBe(false)
  })

  test('lines are matched by id, not by position', () => {
    const before = result(priced('a', pricing()), priced('b', typed(7)))
    const after = result(priced('b', typed(7)), priced('a', pricing()))
    expect(linesRepriced(before, after)).toBe(false)
    expect(linesRepriced(before, result(priced('b', pricing()), priced('a', pricing())))).toBe(true)
  })

  test('a line becoming unpriced is not compared', () => {
    expect(linesRepriced(result(priced('a', pricing())), result(priced('a', null)))).toBe(false)
  })

  test('type A to type B at the same price is repriced', () => {
    expect(linesRepriced(result(priced('a', typed(7))), result(priced('a', typed(8))))).toBe(true)
  })

  test('the same type at the same price is not', () => {
    expect(linesRepriced(result(priced('a', typed(7))), result(priced('a', typed(7))))).toBe(false)
  })

  test('list to Special is not compared', () => {
    const special = pricing({ rule: 'special', pricePerGram: 500, lineTotal: 500 })
    expect(linesRepriced(result(priced('a', pricing())), result(priced('a', special)))).toBe(false)
  })

  test('a Gift kept and a Special kept are not compared', () => {
    const gift = pricing({ rule: 'gift', pricePerGram: 0, lineTotal: 0 })
    const special = pricing({ rule: 'special', pricePerGram: 500, lineTotal: 500 })
    const other = pricing({ rule: 'special', pricePerGram: 600, lineTotal: 500 })
    expect(linesRepriced(result(priced('a', gift), priced('b', special)), result(priced('a', gift), priced('b', other)))).toBe(false)
  })

  test('a price change is repriced', () => {
    expect(linesRepriced(result(priced('a', pricing())), result(priced('a', pricing({ pricePerGram: 1100 }))))).toBe(true)
  })

  test('list to bulk is repriced', () => {
    const bulk = pricing({ rule: 'bulk', pricePerGram: 900 })
    expect(linesRepriced(result(priced('a', pricing())), result(priced('a', bulk)))).toBe(true)
  })

  test('type to bulk is repriced', () => {
    const bulk = pricing({ rule: 'bulk', pricePerGram: 800 })
    expect(linesRepriced(result(priced('a', typed(7))), result(priced('a', bulk)))).toBe(true)
  })

  test('type to list because the switch turned off is repriced', () => {
    const product = gramVariety(1, entry({ type_prices: [{ customer_type_id: 7, price: 800 }] }))
    const run = (vip: boolean) =>
      priceSale({
        lines: [{ id: 'a', productId: 1, gramsHundredths: 350, gift: false, specialPrice: null }],
        customerTypeId: 7,
        pricingSettings: { bulk: false, vip },
        products: [product],
        shippingCharged: 0,
      })
    expect(linesRepriced(run(true), run(false))).toBe(true)
    expect(linesRepriced(run(true), run(true))).toBe(false)
  })
})

/** The Unit a preview line names: `null` only for a literal `null`, anything else through `matrixUnit`.
 * A missing `unit` key is refused naming the case, never read as `undefined`. */
function previewUnit(caseName: string, where: string, line: object): Unit | null {
  const found = Object.entries(line).find(([name]) => name === 'unit')
  if (found === undefined) throw new Error(`${caseName}: ${where} is missing`)
  return found[1] === null ? null : matrixUnit(caseName, where, found[1])
}

const hasKey = (holder: object, name: string): boolean => Object.entries(holder).some(([key]) => key === name)

const fieldOf = (holder: object, name: string): unknown => Object.entries(holder).find(([key]) => key === name)?.[1]

/** The structure rules of a `preview` case, checked before any pricing: each fails naming the case and
 * the field (the same fields `_check_preview` reads in `tests/sales/test_pricing_matrix.py`). */
function checkedPreviewCase(caseName: string, previewCase: object): void {
  const settings = fieldOf(previewCase, 'settings')
  if (typeof settings !== 'object' || settings === null) throw new Error(`${caseName}: settings is missing`)
  for (const flag of ['bulk', 'vip']) {
    if (typeof fieldOf(settings, flag) !== 'boolean') throw new Error(`${caseName}: settings.${flag} is not a boolean`)
  }
  if (typeof fieldOf(previewCase, 'customerIsVip') !== 'boolean') throw new Error(`${caseName}: customerIsVip is not a boolean`)
  const lines = fieldOf(previewCase, 'lines')
  if (!Array.isArray(lines) || lines.length === 0) throw new Error(`${caseName}: lines is not a non-empty list`)
  lines.forEach((line: unknown, index) => {
    if (typeof line !== 'object' || line === null) throw new Error(`${caseName}: line ${index} is not an object`)
    for (const key of ['quote', 'unit']) {
      if (!hasKey(line, key)) throw new Error(`${caseName}: line ${index} ${key} is missing`)
    }
    previewUnit(caseName, `line ${index} unit`, line)
    if (typeof fieldOf(line, 'gramsHundredths') !== 'number') throw new Error(`${caseName}: line ${index} gramsHundredths is not a number`)
    if (typeof fieldOf(line, 'gift') !== 'boolean') throw new Error(`${caseName}: line ${index} gift is not a boolean`)
    if (!hasKey(line, 'specialPrice')) throw new Error(`${caseName}: line ${index} specialPrice is missing`)
  })
  const expected = fieldOf(fieldOf(previewCase, 'expect') ?? {}, 'lines')
  if (!Array.isArray(expected) || expected.length !== lines.length) {
    throw new Error(`${caseName}: expect.lines is not a list with one entry per line`)
  }
}

describe('priceLines, against the shared preview matrix', () => {
  for (const previewCase of matrix.preview) {
    test(previewCase.name, () => {
      checkedPreviewCase(previewCase.name, previewCase)
      const products = previewCase.lines.map((line, index) => {
        const { quote } = line
        const price =
          quote === null
            ? null
            : entry({
                list_price: quote.listPrice,
                bulk_price: quote.bulk === null ? null : quote.bulk.price,
                bulk_minimum: quote.bulk === null ? null : quote.bulk.minimumHundredths / 100,
                type_prices: quote.vipPrice === null ? [] : [{ customer_type_id: 1, price: quote.vipPrice }],
              })
        const unit = previewUnit(previewCase.name, `line ${index} unit`, line)
        if (unit !== null) return variety(index + 1, price, unit)
        const product = varietyWithoutUnit(index + 1, price)
        expect(Object.hasOwn(product, 'unit')).toBe(false)
        return product
      })
      const priced = priceLines({
        customerTypeId: previewCase.customerIsVip ? 1 : null,
        pricingSettings: previewCase.settings,
        products,
        lines: previewCase.lines.map((line, index) => ({
          id: String(index),
          productId: index + 1,
          gramsHundredths: line.gramsHundredths,
          gift: line.gift,
          special: line.specialPrice === null ? { kind: 'none' } : { kind: 'amount', value: line.specialPrice },
        })),
      })
      expect(priced.map((line) => line.pricing)).toEqual(
        previewCase.expect.lines.map((line) => ({
          rule: storedRule(line.rule),
          pricePerGram: line.pricePerGram,
          lineTotal: line.lineTotal,
        })),
      )
    })
  }
})

describe('the preview structure rules', () => {
  const base = matrix.preview.find((candidate) => candidate.name === 'a no-Unit line at its Bulk minimum stays list')
  if (base === undefined) throw new Error('the preview matrix lost its first case')
  const broken = (edit: (copy: Record<string, unknown>) => void): (() => void) => {
    const copy: Record<string, unknown> = structuredClone(base)
    edit(copy)
    return () => checkedPreviewCase('a case', copy)
  }
  const lineOf = (copy: Record<string, unknown>): object => {
    const lines = copy['lines']
    if (!Array.isArray(lines)) throw new Error('lines is not a list')
    const first: unknown = lines[0]
    if (typeof first !== 'object' || first === null) throw new Error('the first line is not an object')
    return first
  }

  test('the first case passes', () => {
    expect(() => checkedPreviewCase('a case', base)).not.toThrow()
  })

  test.each([
    ['a missing unit key', (copy: Record<string, unknown>) => Reflect.deleteProperty(lineOf(copy), 'unit'), 'a case: line 0 unit is missing'],
    ['a unit that is no Unit', (copy: Record<string, unknown>) => Object.assign(lineOf(copy), { unit: 'grams' }), 'a case: line 0 unit is not a Unit: "grams"'],
    ['a missing quote key', (copy: Record<string, unknown>) => Reflect.deleteProperty(lineOf(copy), 'quote'), 'a case: line 0 quote is missing'],
    ['a missing specialPrice key', (copy: Record<string, unknown>) => Reflect.deleteProperty(lineOf(copy), 'specialPrice'), 'a case: line 0 specialPrice is missing'],
    ['a non-boolean gift', (copy: Record<string, unknown>) => Object.assign(lineOf(copy), { gift: 'yes' }), 'a case: line 0 gift is not a boolean'],
    ['a non-number quantity', (copy: Record<string, unknown>) => Object.assign(lineOf(copy), { gramsHundredths: '5' }), 'a case: line 0 gramsHundredths is not a number'],
    ['missing settings', (copy: Record<string, unknown>) => Reflect.deleteProperty(copy, 'settings'), 'a case: settings is missing'],
    ['a non-boolean customerIsVip', (copy: Record<string, unknown>) => Object.assign(copy, { customerIsVip: 1 }), 'a case: customerIsVip is not a boolean'],
    ['no lines', (copy: Record<string, unknown>) => Object.assign(copy, { lines: [] }), 'a case: lines is not a non-empty list'],
    ['a short expect.lines', (copy: Record<string, unknown>) => Object.assign(copy, { expect: { lines: [] } }), 'a case: expect.lines is not a list with one entry per line'],
  ])('%s is refused naming the case and the field', (_label, edit, message) => {
    expect(broken(edit)).toThrow(new Error(message))
  })
})

type MatrixLine = (typeof matrix.totals)[number]['lines'][number]
type MatrixEntry = (typeof matrix.totals)[number]
type RepricingCase = (typeof matrix.repricing)[number]

const entryNamed = (caseName: string, side: string, name: string): MatrixEntry => {
  const found = matrix.totals.find((candidate) => candidate.name === name)
  if (found === undefined) throw new Error(`${caseName}: ${side} ${JSON.stringify(name)} names no totals entry`)
  return found
}

const idOf = (line: MatrixLine): unknown => (line as { id?: unknown }).id

/** The structure rules, checked before any pricing: they fail naming the case. */
function checkedEntry(caseName: string, side: string, entry: MatrixEntry): MatrixLine[] {
  const lines: MatrixLine[] = entry.lines
  checkedUnits(caseName, entry)
  const ids = lines.map(idOf)
  if (!ids.every((id) => typeof id === 'string' && id !== '')) {
    throw new Error(`${caseName}: ${side} has a line without a non-empty id`)
  }
  if (new Set(ids).size !== ids.length) throw new Error(`${caseName}: ${side} has duplicate line ids`)
  if (new Set(lines.map((line) => line.customerIsVip)).size > 1) {
    throw new Error(`${caseName}: ${side} lines disagree on customerIsVip`)
  }
  const settings = JSON.stringify(lines[0]?.settings)
  if (lines.some((line) => JSON.stringify(line.settings) !== settings)) {
    throw new Error(`${caseName}: ${side} lines disagree on settings`)
  }
  return lines
}

const PAIR_FIELDS = ['gramsHundredths', 'gift', 'specialPrice', 'unit'] as const

/** Both entries of a re-pricing case, once the pair is known to differ only in what may differ. */
function checkedPair(repricing: RepricingCase, resolve: typeof entryNamed = entryNamed) {
  const { name } = repricing
  const before = resolve(name, 'before', repricing.before)
  const after = resolve(name, 'after', repricing.after)
  const beforeLines = checkedEntry(name, 'before', before)
  const afterLines = checkedEntry(name, 'after', after)
  if (JSON.stringify(beforeLines.map(idOf)) !== JSON.stringify(afterLines.map(idOf))) {
    throw new Error(`${name}: before and after differ in line ids or their order`)
  }
  for (const field of PAIR_FIELDS) {
    if (JSON.stringify(beforeLines.map((line) => line[field])) !== JSON.stringify(afterLines.map((line) => line[field]))) {
      throw new Error(`${name}: before and after differ in ${field}`)
    }
  }
  if (before.shippingCharged !== after.shippingCharged) {
    throw new Error(`${name}: before and after differ in shippingCharged`)
  }
  return { before, after }
}

const CUSTOMER_TYPE_ID = 1

/** An API-shaped Variety for one line: id index+1, the quote as the API would answer it. No
 * arithmetic but the bulk minimum's /100 (hundredths of a gram to API grams). */
function varietyOf(caseName: string, line: MatrixLine, index: number): Variety {
  const { quote } = line
  const unit = matrixUnit(caseName, `line ${index} unit`, line.unit)
  if (quote === null) return variety(index + 1, null, unit)
  return variety(
    index + 1,
    entry({
      list_price: quote.listPrice,
      bulk_price: quote.bulk === null ? null : quote.bulk.price,
      bulk_minimum: quote.bulk === null ? null : quote.bulk.minimumHundredths / 100,
      type_prices: quote.vipPrice === null ? [] : [{ customer_type_id: CUSTOMER_TYPE_ID, price: quote.vipPrice }],
    }),
    unit,
  )
}

function pricedEntry(entryToPrice: MatrixEntry, lines: MatrixLine[]): PricedSale {
  const first = lines[0]
  if (first === undefined) throw new Error(`${entryToPrice.name}: has no lines`)
  return priceSale({
    lines: lines.map((line, index) => ({
      id: idOf(line) as string,
      productId: index + 1,
      gramsHundredths: line.gramsHundredths,
      gift: line.gift,
      specialPrice: line.specialPrice,
    })),
    customerTypeId: first.customerIsVip ? CUSTOMER_TYPE_ID : null,
    pricingSettings: first.settings,
    products: lines.map((line, index) => varietyOf(entryToPrice.name, line, index)),
    shippingCharged: entryToPrice.shippingCharged,
  })
}

function repriced(repricing: RepricingCase) {
  const { before, after } = checkedPair(repricing)
  const priced = (side: MatrixEntry) => pricedEntry(side, side.lines)
  return { before, after, was: priced(before), now: priced(after) }
}

describe('priceSale and linesRepriced, against the shared re-pricing matrix', () => {
  // The matrix has no date key: a date change is a different quote on the same lines. The type
  // rule stays `vip` in the JSON; `storedRule` maps it to `type`.
  for (const repricing of matrix.repricing) {
    test(repricing.name, () => {
      const { before, after, was, now } = repriced(repricing)
      for (const [side, priced] of [[before, was], [after, now]] as const) {
        expect(priced.lines.map((line) => line.pricing?.rule)).toEqual((side.expectRules ?? []).map(storedRule))
        expect(priced.totals.total).toBe(side.expectTotal)
      }
      expect(linesRepriced(was, now)).toBe(repricing.expectChanged)
    })
  }

  test('the comparison is load-bearing: a flipped expectChanged would fail', () => {
    const repricing = matrix.repricing[0] as RepricingCase
    const { was, now } = repriced(repricing)
    expect(linesRepriced(was, now)).not.toBe(!repricing.expectChanged)
  })
})

describe('the re-pricing structure rules', () => {
  const base = matrix.repricing.find((candidate) => candidate.name === 'date change') as RepricingCase
  /** `base` with its `after` entry replaced by an edited copy. */
  const broken = (edit: (copy: MatrixEntry) => void): (() => unknown) => {
    const copy = structuredClone(entryNamed(base.name, 'after', base.after))
    edit(copy)
    const resolve = (caseName: string, side: string, name: string) =>
      name === base.after ? copy : entryNamed(caseName, side, name)
    return () => checkedPair(base, resolve)
  }
  const lineOf = (copy: MatrixEntry, index: number) => copy.lines[index] as MatrixLine & { id?: string }

  test('a well-formed pair is accepted', () => {
    expect(broken(() => undefined)).not.toThrow()
  })

  test.each([
    ['an empty id', (c: MatrixEntry) => { lineOf(c, 1).id = '' }, 'after has a line without a non-empty id'],
    ['a missing id', (c: MatrixEntry) => { delete lineOf(c, 1).id }, 'after has a line without a non-empty id'],
    ['a duplicate id', (c: MatrixEntry) => { lineOf(c, 1).id = 'a' }, 'after has duplicate line ids'],
    ['another id', (c: MatrixEntry) => { lineOf(c, 0).id = 'z' }, 'before and after differ in line ids or their order'],
    ['another order', (c: MatrixEntry) => { c.lines.reverse() }, 'before and after differ in line ids or their order'],
    ['customerIsVip', (c: MatrixEntry) => { lineOf(c, 1).customerIsVip = true }, 'after lines disagree on customerIsVip'],
    ['settings', (c: MatrixEntry) => { lineOf(c, 1).settings = { bulk: false, vip: true } }, 'after lines disagree on settings'],
    ['grams', (c: MatrixEntry) => { lineOf(c, 0).gramsHundredths = 999 }, 'before and after differ in gramsHundredths'],
    ['gift', (c: MatrixEntry) => { lineOf(c, 0).gift = true }, 'before and after differ in gift'],
    ['specialPrice', (c: MatrixEntry) => { lineOf(c, 0).specialPrice = 5 }, 'before and after differ in specialPrice'],
    ['unit', (c: MatrixEntry) => { lineOf(c, 0).unit = 'kilogram' }, 'before and after differ in unit'],
    ['shipping', (c: MatrixEntry) => { c.shippingCharged += 7 }, 'before and after differ in shippingCharged'],
  ])('%s is refused, naming the case', (_label, edit, message) => {
    expect(broken(edit)).toThrow(`date change: ${message}`)
  })

  test.each<[string, UnitCarrier, string]>([
    ['a totals line with no unit', { lines: [{ unit: 'gram' }, {}] }, 'line 1 unit is missing'],
    ['a totals line with a null unit', { lines: [{ unit: 'gram' }, { unit: null }] }, 'line 1 unit is null'],
    ['a totals line with a unit that is not one', { lines: [{ unit: 'grams' }] }, 'line 0 unit is not a Unit: "grams"'],
    ['a totals line with a unit that is not a string', { lines: [{ unit: 5 }] }, 'line 0 unit is not a Unit: 5'],
    ['a sales case with no units map', { quotes: { A: {} }, lines: [{ product: 'A' }] }, 'units is missing'],
    ['a product with no unit', { quotes: { A: {}, B: {} }, units: { A: 'gram' }, lines: [{ product: 'A' }] }, 'units[B] is missing'],
    ['a product with a null unit', { quotes: { A: {} }, units: { A: null }, lines: [{ product: 'A' }] }, 'units[A] is null'],
    ['a product with a unit that is not one', { quotes: { A: {} }, units: { A: 'grams' }, lines: [{ product: 'A' }] }, 'units[A] is not a Unit: "grams"'],
    ['a unit for a product with no quote', { quotes: { A: {} }, units: { A: 'gram', Z: 'gram' }, lines: [{ product: 'A' }] }, 'units[Z] names no quote'],
    ['a line for a product with no unit', { quotes: { A: {} }, units: { A: 'gram' }, lines: [{ product: 'A' }, { product: 'Z' }] }, 'units[Z] is missing'],
  ])('%s is refused, naming the case', (_label, carrier, message) => {
    expect(() => checkedUnits('a case', carrier)).toThrow(new Error(`a case: ${message}`))
  })

  test('a well-formed unit row is accepted', () => {
    expect(() => checkedUnits('a case', { lines: [{ unit: 'gram' }] })).not.toThrow()
    expect(() => checkedUnits('a case', { quotes: { A: {} }, units: { A: 'liter' }, lines: [{ product: 'A' }] })).not.toThrow()
  })

  test('a case naming no totals entry is refused', () => {
    expect(() => checkedPair({ ...base, after: 'no such entry' })).toThrow('date change: after "no such entry" names no totals entry')
  })
})

describe('changeFor', () => {
  const whole = { symbol: '$', decimals: 0 }
  const cents = { symbol: '$', decimals: 2 }

  test.each([
    ['short', '10.000', 11000, null],
    ['equal', '11.000', 11000, 0],
    ['over', '12.000', 11000, 1000],
    ['empty', '', 11000, null],
    ['not a number', 'abc', 11000, null],
    ['negative', '-5', 11000, null],
    ['zero against a $0 sale', '0', 0, 0],
    ['zero against a sale above $0', '0', 11000, null],
    ['positive against a $0 sale', '5', 0, 5],
    ['too many decimals', '10,5', 11000, null],
  ])('0 decimals, %s', (_label, received, total, expected) => {
    expect(changeFor(received, total, whole)).toBe(expected)
  })

  test.each([
    ['10,10', 10.1, 0],
    ['10,20', 10.1, 0.1],
    ['0,07', 0.07, 0],
    ['1.234,56', 1000, 234.56],
    ['1,234', 1, null],
    ['10,00', 10.1, null],
    ['0,00', 0, 0],
    ['0', 0, 0],
    ['0,00', 10.1, null],
    ['0,001', 0, null],
  ])('2 decimals, %s against %s', (received, total, expected) => {
    expect(changeFor(received, total, cents)).toBe(expected)
  })

  test('a Received near the safe-integer limit gives the exact difference', () => {
    expect(changeFor('90071992547408,00', 90071992547407, cents)).toBe(1)
  })
})

describe('payStateOf', () => {
  test('an unset choice is no state and no method', () => {
    expect(payStateOf(null)).toEqual({ payState: null, method: null })
  })

  test('owing has no method', () => {
    expect(payStateOf({ kind: 'owing' })).toEqual({ payState: 'owing', method: null })
  })

  test('paid carries its method', () => {
    expect(payStateOf({ kind: 'paid', payment_method_id: 7 })).toEqual({ payState: 'paid', method: 7 })
  })

  test('is the inverse of paymentChoiceOf', () => {
    const choices: (PaymentChoice | null)[] = [null, { kind: 'owing' }, { kind: 'paid', payment_method_id: 7 }]
    for (const choice of choices) {
      const { payState, method } = payStateOf(choice)
      expect(paymentChoiceOf(payState, method, 1000)).toEqual(choice)
    }
  })

  test('validateSale does not refuse an unset choice above zero: the API does', () => {
    expect(validateSale({ ...payStateOf(null), total: 1000, hasCustomer: false, lines: [] })).toEqual([])
  })
})

describe('payStateOfEffective', () => {
  test('no method is paying with none known: refused above zero, allowed at zero', () => {
    expect(payStateOfEffective(null)).toEqual({ payState: 'paid', method: null })
    expect(validateSale({ ...payStateOfEffective(null), total: 1000, hasCustomer: false, lines: [] })).toEqual([
      { field: 'method' },
    ])
    expect(validateSale({ ...payStateOfEffective(null), total: 0, hasCustomer: false, lines: [] })).toEqual([])
  })

  test('a $0 sale with no method sends no payment', () => {
    const { payState, method } = payStateOfEffective(null)
    expect(paymentChoiceOf(payState, method, 0)).toBeNull()
  })

  test('any other choice is read as payStateOf reads it', () => {
    const choices: PaymentChoice[] = [{ kind: 'owing' }, { kind: 'paid', payment_method_id: 7 }]
    for (const choice of choices) expect(payStateOfEffective(choice)).toEqual(payStateOf(choice))
    expect(
      validateSale({ ...payStateOfEffective({ kind: 'paid', payment_method_id: 7 }), total: 1000, hasCustomer: false, lines: [] }),
    ).toEqual([])
  })
})

describe('quantityOfHundredths', () => {
  test.each([
    [350, '3.5'],
    [300, '3'],
    [5, '0.05'],
    [10, '0.1'],
    [0, '0'],
    [12345, '123.45'],
  ])('%s is %s', (hundredths, expected) => {
    expect(quantityOfHundredths(hundredths)).toBe(expected)
  })

  test.each([1, 5, 10, 300, 350, 12345, QUANTITY_CEILING_HUNDREDTHS - 1])('%s round-trips through toHundredths', (h) => {
    expect(toHundredths(quantityOfHundredths(h))).toBe(h)
  })

  test.each([-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 2])('%s is refused', (h) => {
    expect(() => quantityOfHundredths(h)).toThrow('quantityOfHundredths expects a safe integer of hundredths, 0 or more')
  })
})

describe('rowPrices', () => {
  const BOTH_ON = { bulk: true, vip: true }
  const PRODUCTS = [
    gramVariety(1, entry({ list_price: 1000 })),
    gramVariety(2, entry({ list_price: 1000, bulk_price: 900, bulk_minimum: 5 })),
    gramVariety(3, entry({ list_price: 1000, type_prices: [{ customer_type_id: 7, price: 800 }] })),
    gramVariety(4, null),
    gramVariety(5, entry({ list_price: 1000, bulk_price: 900, bulk_minimum: 1e-7 })),
    gramVariety(6, entry({ list_price: 1000, bulk_price: 900, bulk_minimum: 1 })),
  ]
  const rows = (over: Partial<Parameters<typeof rowPrices>[0]> = {}) =>
    rowPrices({
      lines: [],
      productIds: [1, 2, 3, 4, 99],
      products: PRODUCTS,
      customerTypeId: null,
      pricingSettings: BOTH_ON,
      ...over,
    })

  test('a row is priced at one step, at the list price', () => {
    expect(rows().get(1)).toEqual({ rule: 'list', pricePerGram: 1000, lineTotal: 1000 })
  })

  test('a bulk price whose minimum is above one step is not met', () => {
    expect(rows().get(2)).toEqual({ rule: 'list', pricePerGram: 1000, lineTotal: 1000 })
  })

  test('a Customer-type price applies when the customer has that type', () => {
    expect(rows({ customerTypeId: 7 }).get(3)).toEqual({ rule: 'type', pricePerGram: 800, lineTotal: 800 })
  })

  test('a Customer-type price of another type, or no type, is not used', () => {
    expect(rows({ customerTypeId: 8 }).get(3)).toMatchObject({ rule: 'list' })
    expect(rows().get(3)).toMatchObject({ rule: 'list' })
  })

  test('with the switch off the type price is not used', () => {
    expect(rows({ customerTypeId: 7, pricingSettings: { bulk: true, vip: false } }).get(3)).toMatchObject({
      rule: 'list',
      pricePerGram: 1000,
    })
  })

  test('with the bulk switch off a bulk price met at one step is not used', () => {
    expect(rows({ productIds: [6] }).get(6)).toEqual({ rule: 'bulk', pricePerGram: 900, lineTotal: 900 })
    expect(rows({ productIds: [6], pricingSettings: { bulk: false, vip: true } }).get(6)).toEqual({
      rule: 'list',
      pricePerGram: 1000,
      lineTotal: 1000,
    })
  })

  test('a Product with no price, and a Product that is missing, are null', () => {
    const result = rows()
    expect(result.get(4)).toBeNull()
    expect(result.has(99)).toBe(true)
    expect(result.get(99)).toBeNull()
  })

  test('every id asked for is in the map', () => {
    expect([...rows().keys()]).toEqual([1, 2, 3, 4, 99])
  })

  test('an error that is not a broken sale rule propagates', () => {
    expect(() => rows({ productIds: [5] })).toThrow('toHundredths expects grams already validated by parse.ts')
  })

  test('agrees with a one-line priceSale at one step', () => {
    const result = rows({ customerTypeId: 7, productIds: [1, 2, 3, 4] })
    for (const id of [1, 2, 3, 4]) {
      const sold = priceSale({
        lines: [{ id: 'x', productId: id, gramsHundredths: LINE_STEP_HUNDREDTHS, gift: false, specialPrice: null }],
        customerTypeId: 7,
        pricingSettings: BOTH_ON,
        products: PRODUCTS,
        shippingCharged: 0,
      }).lines[0]?.pricing
      const expected =
        sold === null || sold === undefined
          ? null
          : { rule: sold.rule, pricePerGram: sold.pricePerGram, lineTotal: sold.lineTotal }
      expect(result.get(id)).toEqual(expected)
    }
  })
})

describe('rowPrices, the Bulk basis per Unit', () => {
  const BOTH_ON = { bulk: true, vip: true }
  const bulkEntry = (minimum: number) => entry({ list_price: 1000, bulk_price: 900, bulk_minimum: minimum })
  const typed = (productId: number, gramsHundredths: number): PriceLinesInput => ({
    id: String(productId),
    productId,
    gramsHundredths,
    gift: false,
    special: { kind: 'none' },
  })
  const rowRule = (products: Variety[], lines: PriceLinesInput[], id: number) =>
    rowPrices({ lines, productIds: [id], products, customerTypeId: null, pricingSettings: BOTH_ON }).get(id)?.rule ?? null

  test('a unit Product with minimum 10 prices its row at list', () => {
    expect(rowRule([variety(1, bulkEntry(10), 'unit')], [], 1)).toBe('list')
  })

  test('a unit row over a 9,99 g draft is list', () => {
    const products = [variety(1, bulkEntry(10), 'gram'), variety(2, bulkEntry(10), 'unit')]
    expect(rowRule(products, [typed(1, 999)], 2)).toBe('list')
  })

  test('a 900 g draft does not lift a unit row, while a gram row at the same draft is bulk', () => {
    const products = [variety(1, bulkEntry(10), 'gram'), variety(2, bulkEntry(10), 'unit'), variety(3, bulkEntry(10), 'gram')]
    expect(rowRule(products, [typed(1, 900)], 2)).toBe('list')
    expect(rowRule(products, [typed(1, 900)], 3)).toBe('bulk')
  })

  test('a row with no valid Unit and a bulk quote is list, with no step added', () => {
    const products = [variety(1, bulkEntry(10), 'gram'), varietyWithUnitValue(2, bulkEntry(10), 'grams')]
    expect(rowRule(products, [typed(1, 900)], 2)).toBe('list')
    expect(rowRule([varietyWithUnitValue(2, bulkEntry(0), undefined)], [], 2)).toBe('list')
  })

  test('a unit row after 9 u of draft, at minimum 10, is bulk; with no bulk price it is list', () => {
    const draft = [typed(1, 900)]
    expect(rowRule([variety(1, bulkEntry(10), 'unit'), variety(2, bulkEntry(10), 'unit')], draft, 2)).toBe('bulk')
    expect(rowRule([variety(1, bulkEntry(10), 'unit'), variety(2, entry({ list_price: 1000 }), 'unit')], draft, 2)).toBe('list')
  })
})

describe("rowPrices, with the Sale's draft", () => {
  const BOTH_ON = { bulk: true, vip: true }
  const bulkEntry = (over: Partial<PriceEntry> = {}) =>
    entry({ list_price: 1000, bulk_price: 900, bulk_minimum: 10, ...over })
  const typed = (id: string, productId: number, gramsHundredths: number, over: Partial<PriceLinesInput> = {}): PriceLinesInput => ({
    id,
    productId,
    gramsHundredths,
    gift: false,
    special: { kind: 'none' },
    ...over,
  })
  const idsOf = (result: ReadonlyMap<number, unknown>) => Array.from(result, ([id]) => id)

  test('a row is priced on the basis of the draft plus its own step when it has a bulk price', () => {
    const products = [gramVariety(1, bulkEntry()), gramVariety(2, bulkEntry()), gramVariety(3, entry({ list_price: 1000 }))]
    const result = rowPrices({
      lines: [typed('1', 1, 900)],
      productIds: [1, 2, 3],
      products,
      customerTypeId: null,
      pricingSettings: BOTH_ON,
    })
    expect(result.has(1)).toBe(false)
    expect(result.get(2)).toEqual({ rule: 'bulk', pricePerGram: 900, lineTotal: 900 })
    expect(result.get(3)).toEqual({ rule: 'list', pricePerGram: 1000, lineTotal: 1000 })
  })

  test('one hundredth short of the minimum with the step is still list', () => {
    const result = rowPrices({
      lines: [typed('1', 1, 899)],
      productIds: [2],
      products: [gramVariety(1, bulkEntry()), gramVariety(2, bulkEntry())],
      customerTypeId: null,
      pricingSettings: BOTH_ON,
    })
    expect(result.get(2)).toMatchObject({ rule: 'list' })
  })

  test('a gift, a special price and a half-typed line add nothing to the basis', () => {
    const products = [1, 2, 3, 4].map((id) => gramVariety(id, bulkEntry()))
    const lines = [
      typed('1', 1, 900, { gift: true }),
      typed('2', 2, 900, { special: { kind: 'amount', value: 500 } }),
      typed('3', 3, 0),
    ]
    const result = rowPrices({ lines, productIds: [4], products, customerTypeId: null, pricingSettings: BOTH_ON })
    expect(result.get(4)).toMatchObject({ rule: 'list' })
  })

  test('a product that is in the draft, even half-typed, is absent from the map', () => {
    const result = rowPrices({
      lines: [typed('1', 1, 0)],
      productIds: [1, 2],
      products: [gramVariety(1, bulkEntry()), gramVariety(2, bulkEntry())],
      customerTypeId: null,
      pricingSettings: BOTH_ON,
    })
    expect(idsOf(result)).toEqual([2])
  })

  const matrixRows = matrix.rows as unknown as RowsCase[]
  for (const rowCase of matrixRows) {
    test(`matrix: ${rowCase.name}`, () => {
      expect(rowCase.frontOnly).toBe(true)
      expect(rowCase.reason.trim()).not.toBe('')
      const quoted = Object.entries(rowCase.quotes).flatMap(([name, quote]) => (quote === undefined ? [] : [[name, quote] as const]))
      const names = quoted.map(([name]) => name)
      const products = quoted.map(([, quote], index) => gramVariety(index + 1, entry(entryOf(quote))))
      const draft = rowCase.lines.map((line, index) =>
        typed(String(index), names.indexOf(line.product) + 1, line.gramsHundredths, {
          gift: line.gift,
          special: line.specialPrice === null ? { kind: 'none' } : { kind: 'amount', value: line.specialPrice },
        }),
      )
      const customerTypeId = rowCase.customerIsVip ? 1 : null
      const draftIds = new Set(draft.map((line) => line.productId))
      const productIds = products.map((product) => product.id)
      const result = rowPrices({ lines: draft, productIds, products, customerTypeId, pricingSettings: rowCase.settings })
      for (const id of draftIds) expect(result.has(id ?? -1)).toBe(false)
      expect(result.size).toBe(productIds.filter((id) => !draftIds.has(id)).length)
      const own = result.get(names.indexOf(rowCase.product) + 1) ?? null
      expect(own === null ? null : { rule: own.rule, pricePerGram: own.pricePerGram }).toEqual(
        rowCase.expect === null ? null : { rule: storedRule(rowCase.expect.rule), pricePerGram: rowCase.expect.pricePerGram },
      )
      expectSameAsAPassOverTheDraft({ draft, result, products, customerTypeId, pricingSettings: rowCase.settings })
    })
  }

  test('50 rows over one draft agree with a full pass over the draft plus one step of each', () => {
    const products: Variety[] = Array.from({ length: 50 }, (_, index) => {
      const id = index + 1
      return gramVariety(
        id,
        entry({
          list_price: 1000 + id,
          bulk_price: id % 2 === 0 ? 900 + id : null,
          bulk_minimum: id % 2 === 0 ? 5 + (id % 7) : null,
          type_prices: id % 5 === 0 ? [{ customer_type_id: 1, price: 800 + id }] : [],
        }),
      )
    })
    const draft = [
      typed('2', 2, 350),
      typed('4', 4, 120),
      typed('6', 6, 90, { gift: true }),
      typed('8', 8, 400, { special: { kind: 'amount', value: 5000 } }),
      typed('10', 10, 0),
      typed('12', 12, 75, { special: { kind: 'invalid' } }),
      typed('16', 16, 600),
    ]
    const productIds = [...products.map((product) => product.id), 999]
    const draftIds = new Set(draft.map((line) => line.productId))
    for (const customerTypeId of [null, 1]) {
      const result = rowPrices({ lines: draft, productIds, products, customerTypeId, pricingSettings: BOTH_ON })
      expect(result.size).toBe(productIds.length - draftIds.size)
      expect(result.get(999)).toBeNull()
      expect(Array.from(result.values()).filter((row) => row !== null)).toHaveLength(result.size - 1)
      expectSameAsAPassOverTheDraft({ draft, result, products, customerTypeId, pricingSettings: BOTH_ON })
    }
  })
})

type RowsCase = {
  name: string
  frontOnly: boolean
  reason: string
  quotes: SalesCase['quotes']
  settings: { bulk: boolean; vip: boolean }
  customerIsVip: boolean
  lines: SalesCase['lines']
  product: string
  expect: { rule: string; pricePerGram: number } | null
}

function entryOf(quote: { listPrice: number; bulk: { price: number; minimumHundredths: number } | null; vipPrice: number | null }): Partial<PriceEntry> {
  return {
    list_price: quote.listPrice,
    bulk_price: quote.bulk === null ? null : quote.bulk.price,
    bulk_minimum: quote.bulk === null ? null : quote.bulk.minimumHundredths / 100,
    type_prices: quote.vipPrice === null ? [] : [{ customer_type_id: 1, price: quote.vipPrice }],
  }
}

/** The oracle of `rowPrices`: for every row in `result`, a full `priceLines` pass over the draft plus one
 * step of that Product, no gift and no special price, gives the same rule and price per gram. A row the
 * pass leaves unpriced is `null` in the map. */
function expectSameAsAPassOverTheDraft(input: {
  draft: PriceLinesInput[]
  result: ReadonlyMap<number, { rule: string; pricePerGram: number } | null>
  products: Variety[]
  customerTypeId: number | null
  pricingSettings: { bulk: boolean; vip: boolean }
}): void {
  const { draft, result, products, customerTypeId, pricingSettings } = input
  for (const [id, row] of result) {
    const step: PriceLinesInput = { id: 'row', productId: id, gramsHundredths: LINE_STEP_HUNDREDTHS, gift: false, special: { kind: 'none' } }
    const pass = priceLines({ lines: [...draft, step], products, customerTypeId, pricingSettings })
    const priced = pass[pass.length - 1]?.pricing ?? null
    expect(row === null ? null : { rule: row.rule, pricePerGram: row.pricePerGram }).toEqual(
      priced === null ? null : { rule: priced.rule, pricePerGram: priced.pricePerGram },
    )
  }
}

describe('priceLinesInputOf', () => {
  const line = (over: Partial<SaleLineInput> = {}): SaleLineInput => ({
    id: 'a',
    productId: 1,
    gramsHundredths: 300,
    gift: false,
    specialPrice: null,
    ...over,
  })

  test('a null special price is none, any other is an amount, and the order is kept', () => {
    expect(priceLinesInputOf([line(), line({ id: 'b', productId: 2, specialPrice: 500, gift: true })])).toEqual([
      { id: 'a', productId: 1, gramsHundredths: 300, gift: false, special: { kind: 'none' } },
      { id: 'b', productId: 2, gramsHundredths: 300, gift: true, special: { kind: 'amount', value: 500 } },
    ])
  })

  test('a special price of 0 or less stays an amount, so priceLines leaves that line unpriced', () => {
    const lines = priceLinesInputOf([line({ specialPrice: 0 }), line({ id: 'b', specialPrice: -4 })])
    expect(lines.map((one) => one.special)).toEqual([
      { kind: 'amount', value: 0 },
      { kind: 'amount', value: -4 },
    ])
    const products = [gramVariety(1, entry({ list_price: 1000 }))]
    const priced = priceLines({ lines, products, customerTypeId: null, pricingSettings: { bulk: true, vip: true } })
    expect(priced.map((one) => one.pricing)).toEqual([null, null])
  })
})

describe('pricedWithType', () => {
  const pricing = (rule: PricingRule) => ({ rule, pricePerGram: 800, lineTotal: 800 })

  test('stamps the Customer type only on the type rule', () => {
    expect(pricedWithType(pricing('type'), 7)).toEqual({ ...pricing('type'), customerTypeId: 7 })
    expect(pricedWithType(pricing('type'), null)).toEqual({ ...pricing('type'), customerTypeId: null })
    for (const rule of ['list', 'bulk', 'gift', 'special'] as const) {
      expect(pricedWithType(pricing(rule), 7)).toEqual({ ...pricing(rule), customerTypeId: null })
    }
  })

  test('a null pricing stays null', () => {
    expect(pricedWithType(null, 7)).toBeNull()
  })
})

describe('signedHundredthsOfApiGrams', () => {
  test('zero and negative zero give 0, never -0', () => {
    expect(Object.is(signedHundredthsOfApiGrams(0), 0)).toBe(true)
    expect(Object.is(signedHundredthsOfApiGrams(-0), 0)).toBe(true)
  })

  test.each([
    [-3.5, -350],
    [1.5, 150],
    [3, 300],
    [-0.05, -5],
  ])('%s gives %s', (grams, expected) => {
    expect(signedHundredthsOfApiGrams(grams)).toBe(expected)
  })

  test.each([1e-7, 1e21, -1e21])('%s, written with an exponent, throws instead of rendering blank', (grams) => {
    expect(() => signedHundredthsOfApiGrams(grams)).toThrow('toHundredths expects grams already validated by parse.ts')
  })
})
