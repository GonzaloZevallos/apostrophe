/** Sales and collections (`sales.md`, `payments.md`): the forms, sheets and dialogs the walk visits. Nothing here reaches the backend: a save is answered by its stub. */

import { CUSTOMER, CUSTOMERS, HOME, SALE, SALE_NEW, SALES } from '../routes.ts'
import { common, emptyState, expenses, sales } from './copy.ts'
import { DETECTED_COUNTRY_BUTTON } from './countryField.ts'
import { CUSTOMERS_TEXT } from '../copy/customers.ts'
import { EXPENSES_TEXT } from '../copy/expenses.ts'
import { NO_PRICE_HINT, SALES_TEXT } from '../copy/sales.ts'
import { DAY_BEFORE_PIN } from './pin.ts'
import { GRAM_UNIT, SAMPLE_TYPED_CUSTOMER, SAMPLE_TYPES } from './statesRecords.ts'
import type { Expense } from '../api/expenses.ts'
import type { WalkState } from './states.ts'
import type { Account } from '../api/payments.ts'

/** The sale in progress the strip states and `DescartarGastoEnVenta` share: line 1's Product, its grams and the Total they make. */
export const SALE_IN_PROGRESS_LINE = { product: 'Sir Jack', grams: '5', total: '$ 55.000' }

/** The toast `sale/expense-returned` waits for. */
export const EXPENSE_RECORDED = SALES_TEXT.expenseRecorded

/** The create's answer: the expense the form sends, as the server would store it. */
export const RECORDED_EXPENSE_BODY = {
  id: 9001,
  spent_on: '2026-01-01',
  category_id: 1,
  amount: 1500,
  detail: 'Cinta',
  payment_method: null,
} satisfies Expense

/** Line 1 with a Product and its grams, then the Expense tile: the strip is over the form. The first tap is a click on the text, as the registry rows say it (a row's step text must be a copy value). */
const TO_THE_STRIP = [
  { click: common('common:pickAVariety') },
  { press: SALE_IN_PROGRESS_LINE.product },
  { fill: { label: SALES_TEXT.lineGrams(1), value: SALE_IN_PROGRESS_LINE.grams } },
  { click: SALES_TEXT.expense },
] as const

/**
 * Twelve listed Products, so a line's Product list shows its search. Seeded for this state's reads only.
 * Not declared `satisfies Variety` here for the reason `GRAM_UNIT` gives (`statesRecords.ts`): `states.test.ts` pins it.
 */
export const TWELVE_PRODUCTS = Array.from({ length: 12 }, (_unused, index) => ({
  id: 100 + index,
  name: `Variedad ${index + 1}`,
  archived: false,
  current_price: null,
  unit: GRAM_UNIT,
}))

/**
 * The shape of one `GET /sales` row, as `Sale` (`api/sales.ts`) spells it. Not imported: this core
 * is compiled under `tsconfig.node.json`, whose `nodenext` resolution refuses `api/sales.ts`'s own
 * extensionless imports (`npm --prefix web run typecheck` with the import in place: `src/api/sales.ts(11,31):
 * error TS2835 ... Did you mean './client.js'?`, and once those are fixed the same error spreads through
 * `sales/pricing.ts` to `screens/Variedades`). The real `Sale` check is `UNKNOWN_PAYMENT_SALES satisfies readonly Sale[]` in `states.test.ts`, which tsconfig.app compiles.
 */
interface StubSale {
  id: number
  number: number
  date: string
  customer: { id: number; name: string; vip: boolean; type_name: string | null } | null
  shipping_charged: number
  note: string | null
  payment: 'paid' | 'owing' | 'none'
  total: number
  lines: {
    product_id: number
    product_name: string
    quantity: number
    unit: StubUnit
    pricing_rule: 'list'
    customer_type_name: string | null
    price_per_gram: number
    line_total: number
  }[]
  still_owing: boolean
  payment_state: 'paid' | 'unpaid' | 'part_paid' | null
  still_owed: number | null
  paid: number | null
  payment_method: { id: number; name: string; icon: string } | null
}

/** The Units a stub line can carry. `domain/units.ts` imports without extensions, so this browserless core cannot import `Unit`; `states.test.ts` checks the stubs against `SaleDetail`, which fails if this drifts from it. */
type StubUnit = 'gram' | 'kilogram' | 'unit'

/** One ordinary line every stub sale below carries. */
const ORDINARY_LINE: StubSale['lines'][number] = {
  product_id: 1,
  product_name: 'Golden Cookies',
  quantity: 1000,
  unit: 'gram',
  pricing_rule: 'list',
  customer_type_name: null,
  price_per_gram: 10,
  line_total: 10000,
}

/** The sale whose payment facts cannot be reconciled: both fields null, so its card draws the degraded chip line. */
export const UNKNOWN_PAYMENT_ROW = {
  id: 9004,
  number: 4,
  date: '2026-09-16',
  customer: { id: 9004, name: 'Dora Vega', vip: false, type_name: null },
  shipping_charged: 0,
  note: null,
  payment: 'owing',
  total: 10000,
  lines: [ORDINARY_LINE],
  still_owing: true,
  payment_state: null,
  still_owed: null,
  paid: null,
  payment_method: null,
} satisfies StubSale

/** `GET /sales` for the unknown-payment state: a paid, an unpaid, a part-paid and an unknown-payment sale, each for its own customer. */
export const UNKNOWN_PAYMENT_SALES = [
  {
    id: 9001,
    number: 1,
    date: '2026-09-16',
    customer: { id: 9001, name: 'Ana Ruiz', vip: false, type_name: null },
    shipping_charged: 0,
    note: null,
    payment: 'paid',
    total: 10000,
    lines: [ORDINARY_LINE],
    still_owing: false,
    payment_state: 'paid',
    still_owed: 0,
    paid: null,
    payment_method: { id: 1, name: 'Cash', icon: 'banknote' },
  },
  {
    id: 9002,
    number: 2,
    date: '2026-09-16',
    customer: { id: 9002, name: 'Beto Sosa', vip: false, type_name: null },
    shipping_charged: 0,
    note: null,
    payment: 'owing',
    total: 10000,
    lines: [ORDINARY_LINE],
    still_owing: true,
    payment_state: 'unpaid',
    still_owed: 10000,
    paid: null,
    payment_method: null,
  },
  {
    id: 9003,
    number: 3,
    date: '2026-09-16',
    customer: { id: 9003, name: 'Caro Paz', vip: false, type_name: null },
    shipping_charged: 0,
    note: null,
    payment: 'owing',
    total: 10000,
    lines: [ORDINARY_LINE],
    still_owing: true,
    payment_state: 'part_paid',
    still_owed: 4000,
    paid: 6000,
    payment_method: null,
  },
  UNKNOWN_PAYMENT_ROW,
] satisfies readonly StubSale[]

/** The payment facts of one stubbed Sale detail, every figure a literal as the API would answer it: `paid` is typed, never worked out from the total and `still_owed`. */
interface DetailPayment {
  payment_state: StubSale['payment_state']
  still_owed: StubSale['still_owed']
  paid: StubSale['paid']
  total: StubSale['total']
  payment_method: StubSale['payment_method']
}

/** The body of `GET /sales/{id}` as these stubs write it. This browserless core cannot import `api/sales.ts` (its imports carry no extensions), so `states.test.ts` checks the stubs against `SaleDetail` with `satisfies`. */
interface DetailStub extends Omit<StubSale, 'customer' | 'lines'> {
  customer: { id: number; name: string; vip: boolean }
  lines: (StubSale['lines'][number] & { cost: { costed: number | null; pending_quantity: number } })[]
  total_quantity: number
  total_quantity_by_unit: { unit: StubUnit; quantity: number }[]
  bill: null
}

/** A payment method name of exactly 60 characters (the test in `states.test.ts` counts them). */
const METHOD_60 = 'Transferencia bancaria a la cuenta del comercio titular 0123'

/** `GET /sales/{id}` for the owing sale's id, with its payment facts replaced: the one builder of the detail's payment stubs. The ordinary line is drawn unless `withLine` is false: a four-letter symbol with decimals makes any line's price and total overflow a 246 px phone (the Detail's line row does not fit them, a Design question beside #1396), so the ABCD stub draws none and shows the payment block and the Total alone. */
function detailWith(payment: DetailPayment, withLine = true, lines: StubSale['lines'] = [ORDINARY_LINE]): DetailStub {
  return {
    id: 9100,
    number: 100,
    date: '2026-09-16',
    customer: { id: 9100, name: 'Dora Vega', vip: false },
    shipping_charged: 0,
    note: null,
    payment: payment.payment_state === 'paid' ? 'paid' : 'owing',
    total: payment.total,
    lines: withLine ? lines.map((line) => ({ ...line, cost: { costed: null, pending_quantity: 0 } })) : [],
    still_owing: payment.payment_state !== 'paid',
    payment_state: payment.payment_state,
    still_owed: payment.still_owed,
    paid: payment.paid,
    payment_method: payment.payment_method,
    total_quantity: 1000,
    total_quantity_by_unit: [{ unit: 'gram', quantity: 1000 }],
    bill: null,
  }
}

const SALE_DETAIL_PATH = /^\/sales\/\d+$/
const ME_PATH = /^\/auth\/me$/

export const DETAIL_UNPAID = detailWith({ payment_state: 'unpaid', still_owed: 9_999_999, paid: null, total: 9_999_999, payment_method: null })
export const DETAIL_PAID_METHOD = detailWith({
  payment_state: 'paid',
  still_owed: 0,
  paid: null,
  total: 11_000,
  payment_method: { id: 1, name: 'Cash', icon: 'banknote' },
})
export const DETAIL_PART_PAID_METHOD_60 = detailWith({
  payment_state: 'part_paid',
  still_owed: 6_000_000,
  paid: 3_999_999,
  total: 9_999_999,
  payment_method: { id: 2, name: METHOD_60, icon: 'banknote' },
})
export const DETAIL_PAID_NO_METHOD = detailWith({ payment_state: 'paid', still_owed: 0, paid: null, total: 11_000, payment_method: null })
export const DETAIL_UNKNOWN = detailWith({ payment_state: null, still_owed: null, paid: null, total: 11_000, payment_method: null })
/** Amounts in currency units with two decimals: .25 and .5 are exact in a double, so the three figures add up as written. */
export const DETAIL_PART_PAID_ABCD = detailWith({
  payment_state: 'part_paid',
  still_owed: 6.5,
  paid: 3.25,
  total: 9.75,
  payment_method: null,
}, false)

/** A Product name of exactly 60 characters: the one name that truncates on the detail's line. */
const NAME_60 = 'Variedad de flor seca con un nombre muy largo para cortar 12'

/** A kilogram line with a 60-character name, a four-digit quantity and nine-digit figures, a unit line and the ordinary gram line: the three Units a detail line can show, the widest first. The Total keeps seven digits, as every body here does (#1396); the stub is read as the API would answer it and nothing checks that the lines add up. */
export const DETAIL_LINES_UNITS_LONG: DetailStub = {
  ...detailWith(
    { payment_state: 'unpaid', still_owed: 9_999_999, paid: null, total: 9_999_999, payment_method: null },
    true,
    [
      { ...ORDINARY_LINE, product_id: 2, product_name: NAME_60, quantity: 1234.5, unit: 'kilogram', price_per_gram: 123_456_789, line_total: 987_654_321 },
      { ...ORDINARY_LINE, product_id: 3, product_name: 'Alfajor', quantity: 3, unit: 'unit', price_per_gram: 1_000, line_total: 3_000 },
      ORDINARY_LINE,
    ],
  ),
  total_quantity: 1000,
  total_quantity_by_unit: [
    { unit: 'gram', quantity: 1000 },
    { unit: 'kilogram', quantity: 1234.5 },
    { unit: 'unit', quantity: 3 },
  ],
}

/** Every stubbed Sale detail; `states.test.ts` checks them against the API's own type. */
export const SALE_DETAIL_STUBS = [
  DETAIL_UNPAID,
  DETAIL_PAID_METHOD,
  DETAIL_PART_PAID_METHOD_60,
  DETAIL_PAID_NO_METHOD,
  DETAIL_UNKNOWN,
  DETAIL_PART_PAID_ABCD,
  DETAIL_LINES_UNITS_LONG,
] as const

/** The `GET /auth/me` answer that sets the Money format to `ABCD` with two decimals. */
export const ME_ABCD = {
  email: 'owner@example.com',
  business_name: 'Cookies',
  today: '2026-09-16',
  shown_language: 'en',
  money: { symbol: 'ABCD', decimals: 2 },
}

export const SALES_STATES: readonly WalkState[] = [
  {
    screen: 'NuevaVentaConLinea',
    route: SALE_NEW,
    steps: [
      { press: `${SALES_TEXT.lineVariety(1)} ${common('common:pickAVariety')}` },
      { press: 'Golden Cookies' },
      { fill: { label: SALES_TEXT.lineGrams(1), value: '10' } },
      { click: common('common:addAnotherVariety') },
    ],
    visible: '$ 120.000',
  },
  {
    // The same form once Paid and Cash are chosen: Save is drawn as the primary button, not the secondary one.
    screen: 'NuevaVentaConLineaYPago',
    route: SALE_NEW,
    steps: [
      { press: `${SALES_TEXT.lineVariety(1)} ${common('common:pickAVariety')}` },
      { press: 'Golden Cookies' },
      { fill: { label: SALES_TEXT.lineGrams(1), value: '10' } },
      { click: common('common:addAnotherVariety') },
      { click: common('common:paid') },
      { press: common('common:paymentMethod') },
      { press: common('common:cashMethod') },
    ],
    visible: '$ 120.000',
  },
  {
    // Paid chosen and the Payment method list open: the form is inert beneath it.
    screen: 'new-sale/method-selector-open',
    route: SALE_NEW,
    steps: [{ click: common('common:paid') }, { press: common('common:paymentMethod') }],
    visible: common('common:transfer'),
  },
  {
    // The business's methods list failed on a server error: the open field says so; a tap on it reads again.
    screen: 'new-sale/method-selector-failed',
    route: SALE_NEW,
    steps: [{ click: common('common:paid') }, { press: common('common:paymentMethod') }],
    visible: emptyState('emptyStates:selectorPaymentMethodsFailed'),
    reads: [{ path: /^\/api\/payment-methods$/, status: 500 }],
  },
  {
    // The connection dropped while the methods list was read: Estados' "Sin conexión" notice, the form stays.
    screen: 'new-sale/method-selector-offline',
    route: SALE_NEW,
    steps: [{ click: common('common:paid') }],
    visible: common('common:offline'),
    reads: [{ path: /^\/api\/payment-methods$/, status: 0, offline: true }],
  },
  {
    // Saved with a method archived meanwhile: the form stays, the field keeps the method and says it is gone.
    screen: 'new-sale/method-no-longer-available',
    route: SALE_NEW,
    steps: [
      { press: `${SALES_TEXT.lineVariety(1)} ${common('common:pickAVariety')}` },
      { press: 'Golden Cookies' },
      { fill: { label: SALES_TEXT.lineGrams(1), value: '10' } },
      { click: common('common:addAnotherVariety') },
      { click: common('common:paid') },
      { press: common('common:paymentMethod') },
      { press: common('common:cashMethod') },
      { click: SALES_TEXT.saveSale },
    ],
    visible: common('common:paymentMethodUnavailable'),
    writes: [{ method: 'POST', path: /^\/sales$/, status: 404, body: { code: 'payment_method.unavailable' } }],
  },
  {
    screen: 'new-sale/line-variety-selector-open',
    route: SALE_NEW,
    steps: [{ press: `${SALES_TEXT.lineVariety(1)} ${common('common:pickAVariety')}` }],
    visible: 'Variedad 1',
    reads: [{ path: /^\/api\/products$/, status: 200, body: TWELVE_PRODUCTS }],
  },
  {
    // No product has a price: line 1 is open on arrival with the hint, so no picker is opened.
    screen: 'new-sale/nothing-priced',
    route: SALE_NEW,
    steps: [],
    visible: NO_PRICE_HINT,
    reads: [{ path: /^\/api\/products$/, status: 200, body: TWELVE_PRODUCTS }],
    offendersAs: 'NuevaVenta',
  },
  {
    // The same form with the Products read again after the date changed: the hint must keep its room while it loads.
    screen: 'new-sale/date-change-refetching',
    route: SALE_NEW,
    steps: [],
    visible: NO_PRICE_HINT,
    reads: [{ path: /^\/api\/products$/, status: 200, body: TWELVE_PRODUCTS }],
    refetch: {
      holds: /^\/api\/products$/,
      steps: [{ fill: { label: common('common:date'), value: DAY_BEFORE_PIN } }],
    },
    offendersAs: 'NuevaVenta',
  },
  {
    screen: 'ElegirCliente',
    route: SALE_NEW,
    steps: [{ click: SALES_TEXT.pickCustomer }, { fill: { label: SALES_TEXT.search, value: 'Nico' } }],
    visible: 'Nico Parra',
  },
  {
    screen: 'NuevoClienteEnVenta',
    route: SALE_NEW,
    steps: [{ click: SALES_TEXT.pickCustomer }, { click: common('common:newCustomer') }],
    visible: SALES_TEXT.createCustomer,
  },
  {
    // The Phone country list open inside Pick a customer's new-customer sheet.
    screen: 'sale/customer-country-selector-open',
    route: SALE_NEW,
    steps: [
      { click: SALES_TEXT.pickCustomer },
      { click: common('common:newCustomer') },
      { press: DETECTED_COUNTRY_BUTTON },
    ],
    visible: CUSTOMERS_TEXT.phoneCountryOther,
  },
  {
    screen: 'DescartarVenta',
    answers: true,
    route: SALE_NEW,
    steps: [
      { press: `${SALES_TEXT.lineVariety(1)} ${common('common:pickAVariety')}` },
      { press: SALE_IN_PROGRESS_LINE.product },
      { fill: { label: SALES_TEXT.lineGrams(1), value: SALE_IN_PROGRESS_LINE.grams } },
      { press: common('common:close') },
    ],
    visible: SALES_TEXT.discardSale,
  },
  {
    // A typed Expense over New sale, with no Product chosen (so no strip: the strip's own layout is
    // walked where it is drawn). Close asks first; the detail is the common "loses what you entered".
    screen: 'sale/expense-discard',
    route: SALE_NEW,
    steps: [
      { click: SALES_TEXT.expense },
      { fill: { label: expenses('expenses:form.detailsOptional'), value: 'Cinta' } },
      { activate: common('common:close') },
    ],
    visible: EXPENSES_TEXT.discardTheExpense,
  },
  {
    // The same question over a sale with a line, so the "Sale in progress" strip is on screen: the version with the strip.
    screen: 'DescartarGastoEnVenta',
    answers: true,
    route: SALE_NEW,
    steps: [
      { press: `${SALES_TEXT.lineVariety(1)} ${common('common:pickAVariety')}` },
      { press: SALE_IN_PROGRESS_LINE.product },
      { fill: { label: SALES_TEXT.lineGrams(1), value: SALE_IN_PROGRESS_LINE.grams } },
      { click: SALES_TEXT.expense },
      { fill: { label: common('common:amount'), value: '1500' } },
      // The strip's Back, not Close: the sale form's own Close is also a button under the Sheet and a step cannot tell the two apart.
      { press: SALES_TEXT.saleInProgressName(SALES_TEXT.products(1), SALE_IN_PROGRESS_LINE.total) },
    ],
    visible: EXPENSES_TEXT.discardTheExpense,
  },
  {
    // The Expense over a sale in progress, settled: the strip reads "Sale in progress · 1 product · total · Back".
    // The wait reads text, not an accessible name, so it waits on the total figure: a figure, never a loading
    // label, and the strip's own figure is drawn only once repricing has settled. Repricing is never walked.
    screen: 'sale/expense-strip',
    route: SALE_NEW,
    steps: TO_THE_STRIP,
    visible: SALE_IN_PROGRESS_LINE.total,
  },
  {
    // The same sale, an Expense saved and the way back: New sale with the toast and line 1 still there.
    // The required fields of the expense form (`ExpenseForm`): Category (`common:category`, a Selector) and Amount
    // (`common:amount`); Details is optional (`expenses:form.detailsOptional`) and Date starts at today. Save carries
    // the amount (`expenses:form.saveWithAmount`).
    screen: 'sale/expense-returned',
    route: SALE_NEW,
    steps: [
      ...TO_THE_STRIP,
      { click: EXPENSES_TEXT.pickACategory },
      { press: 'Packaging' },
      { fill: { label: common('common:amount'), value: '1500' } },
      { fill: { label: expenses('expenses:form.detailsOptional'), value: 'Cinta' } },
      { click: expenses('expenses:form.saveWithAmount', { amount: '$ 1.500' }) },
      // Line 1's total is on New sale again: the sale is intact.
      { wait: SALE_IN_PROGRESS_LINE.total },
    ],
    visible: EXPENSE_RECORDED,
    // The walk ends on New sale itself, so the page is NuevaVenta's: its listed offenders are that row's.
    offendersAs: 'NuevaVenta',
    writes: [{ method: 'POST', path: /^\/expenses$/, status: 201, body: RECORDED_EXPENSE_BODY }],
  },
  {
    screen: 'VentaAsignarCliente',
    route: SALES,
    steps: [{ click: SALES_TEXT.noCustomer }, { click: SALES_TEXT.assignCustomer }],
    visible: SALES_TEXT.pickCustomer,
  },
  {
    screen: 'VentaBorrar',
    answers: true,
    route: SALE.replace(':id', '{owing_sale}'),
    steps: [{ click: sales('sales:detail.void') }],
    visible: sales('sales:detail.yesVoid'),
  },
  {
    screen: 'CobroDesdeClientes',
    route: CUSTOMERS,
    steps: [{ click: 'Nico Parra' }, { click: common('common:recordPayment') }],
    visible: common('common:save'),
  },
  {
    screen: 'CobroDesdeInicio',
    route: HOME,
    steps: [{ click: 'Nico Parra' }, { click: common('common:recordPayment') }],
    visible: common('common:save'),
  },
  {
    screen: 'payment/method-selector-failed',
    route: CUSTOMERS,
    steps: [
      { click: 'Nico Parra' },
      { click: common('common:recordPayment') },
      { press: common('common:paymentMethod') },
    ],
    visible: emptyState('emptyStates:selectorPaymentMethodsFailed'),
    reads: [{ path: /^\/api\/payment-methods$/, status: 500 }],
  },
  {
    screen: 'payment/method-selector-offline',
    route: CUSTOMERS,
    steps: [{ click: 'Nico Parra' }, { click: common('common:recordPayment') }],
    visible: common('common:offline'),
    reads: [{ path: /^\/api\/payment-methods$/, status: 0, offline: true }],
  },
  {
    screen: 'payment/method-no-longer-available',
    route: CUSTOMERS,
    steps: [
      { click: 'Nico Parra' },
      { click: common('common:recordPayment') },
      { fill: { label: common('common:amount'), value: '1000' } },
      { press: common('common:paymentMethod') },
      { press: common('common:cashMethod') },
      { click: common('common:save') },
    ],
    visible: common('common:paymentMethodUnavailable'),
    writes: [{ method: 'POST', path: /^\/customers\/\d+\/payments$/, status: 404, body: { code: 'payment_method.unavailable' } }],
  },
  {
    screen: 'CobroBorrar',
    route: CUSTOMER.replace(':id', '{debtor}'),
    steps: [{ click: CUSTOMERS_TEXT.deletePayment }],
    visible: common('common:yesDelete'),
  },
  {
    // The card showing the bar and its +, nothing opened over it. The customer is a stub with no payment rows: the sample debtor's card also draws a "Delete payment" button, whose touch-action cell is listed under ClienteFicha and CobroBorrar only, and no offender entry may be added.
    screen: 'customer/card-with-bar',
    route: CUSTOMER.replace(':id', '{debtor}'),
    steps: [],
    visible: `${CUSTOMERS_TEXT.newSaleTo}${SAMPLE_TYPED_CUSTOMER.name}`,
    reads: [
      { path: /^\/api\/customer-types$/, status: 200, body: SAMPLE_TYPES },
      { path: /^\/customers\/\d+$/, status: 200, body: SAMPLE_TYPED_CUSTOMER },
      { path: /^\/customers\/\d+\/account$/, status: 200, body: { balance: 0, owing_since: null, standing: 'settled', age_days: null, still_owing: [], rows: [] } satisfies Account },
    ],
  },
  {
    screen: 'VentasFechas',
    route: SALES,
    steps: [{ click: SALES_TEXT.dates }],
    visible: SALES_TEXT.to,
  },
  {
    // The Sales list of a period with no sales: the full header ("0 sales", a zero) and the one empty line.
    screen: 'sales/empty',
    route: SALES,
    steps: [],
    visible: emptyState('emptyStates:salesList'),
    reads: [{ path: /^\/sales$/, status: 200, body: [] }],
    offendersAs: 'Ventas',
  },
  {
    // The Sales list with a sale whose payment cannot be shown, so the walk visits the degraded chip line beside the other three.
    // The stub answers `/sales` for any date range. The wait is the sale's own customer: the degraded sentence lives in the `sales:` namespace the browserless core cannot load.
    screen: 'sales/unknown-payment',
    route: SALES,
    steps: [],
    visible: UNKNOWN_PAYMENT_ROW.customer.name,
    reads: [{ path: /^\/sales$/, status: 200, body: UNKNOWN_PAYMENT_SALES }],
    offendersAs: 'Ventas',
  },
  {
    // The detail's payment block, unpaid, with a seven-digit owed figure; nothing covered yet.
    screen: 'sale/payment-unpaid',
    route: SALE.replace(':id', '{owing_sale}'),
    steps: [],
    visible: sales('sales:detail.payment.unpaid'),
    offendersAs: 'VentaDetalle',
    reads: [{ path: SALE_DETAIL_PATH, status: 200, body: DETAIL_UNPAID }],
  },
  {
    screen: 'sale/payment-paid-method',
    route: SALE.replace(':id', '{owing_sale}'),
    steps: [],
    visible: sales('sales:detail.payment.paidMethod', { method: 'Cash' }),
    offendersAs: 'VentaDetalle',
    reads: [{ path: SALE_DETAIL_PATH, status: 200, body: DETAIL_PAID_METHOD }],
  },
  {
    // Part-paid with seven-digit figures and a 60-character method name the sentence does not carry.
    screen: 'sale/payment-part-paid-long-method',
    route: SALE.replace(':id', '{owing_sale}'),
    steps: [],
    visible: sales('sales:detail.payment.partPaid', { paid: '$ 3.999.999' }),
    offendersAs: 'VentaDetalle',
    reads: [{ path: SALE_DETAIL_PATH, status: 200, body: DETAIL_PART_PAID_METHOD_60 }],
  },
  {
    screen: 'sale/payment-paid-no-method',
    route: SALE.replace(':id', '{owing_sale}'),
    steps: [],
    visible: sales('sales:detail.payment.paid'),
    offendersAs: 'VentaDetalle',
    reads: [{ path: SALE_DETAIL_PATH, status: 200, body: DETAIL_PAID_NO_METHOD }],
  },
  {
    screen: 'sale/payment-unknown',
    route: SALE.replace(':id', '{owing_sale}'),
    steps: [],
    visible: sales('sales:detail.payment.unknown'),
    offendersAs: 'VentaDetalle',
    reads: [{ path: SALE_DETAIL_PATH, status: 200, body: DETAIL_UNKNOWN }],
  },
  {
    // The Money format answered as ABCD with two decimals: the widest figure the block draws.
    screen: 'sale/payment-part-paid-abcd',
    route: SALE.replace(':id', '{owing_sale}'),
    steps: [],
    visible: sales('sales:detail.payment.partPaid', { paid: 'ABCD 3,25' }),
    offendersAs: 'VentaDetalle',
    reads: [
      { path: ME_PATH, status: 200, body: ME_ABCD },
      { path: SALE_DETAIL_PATH, status: 200, body: DETAIL_PART_PAID_ABCD },
    ],
  },
  {
    // The detail's lines in three Units: a 60-character name with a four-digit kilogram figure and nine-digit amounts, a unit line and a gram line.
    screen: 'sale/lines-units-long',
    route: SALE.replace(':id', '{owing_sale}'),
    steps: [],
    visible: NAME_60,
    offendersAs: 'VentaDetalle',
    reads: [{ path: SALE_DETAIL_PATH, status: 200, body: DETAIL_LINES_UNITS_LONG }],
  },
  {
    screen: 'sale/payment-part-paid',
    route: SALE.replace(':id', '{owing_sale}'),
    steps: [],
    // The seeded part-paid sale: its own figures come from the API, so the wait is its customer.
    visible: 'Nico Parra',
    offendersAs: 'VentaDetalle',
  },
  {
    screen: 'sale/payment-no-customer',
    route: SALES,
    steps: [{ click: SALES_TEXT.noCustomer }],
    visible: SALES_TEXT.assignCustomer,
    offendersAs: 'VentaDetalle',
  },
]
