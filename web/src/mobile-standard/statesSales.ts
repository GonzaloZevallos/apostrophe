/** Sales and collections (`sales.md`, `payments.md`): the forms, sheets and dialogs the walk visits. Nothing here reaches the backend: a save is answered by its stub. */

import { CUSTOMER, CUSTOMERS, HOME, SALE, SALE_NEW, SALES } from '../routes.ts'
import { common, emptyState, products, sales } from './copy.ts'
import { DETECTED_COUNTRY_BUTTON } from './countryField.ts'
import { CUSTOMERS_TEXT } from '../copy/customers.ts'
import { NO_PRICE_HINT, SALES_TEXT } from '../copy/sales.ts'
import { DAY_BEFORE_PIN } from './pin.ts'
import { GRAM_UNIT, SAMPLE_TYPED_CUSTOMER, SAMPLE_TYPES } from './statesRecords.ts'
import type { WalkState, WalkStep } from './states.ts'
import type { Account } from '../api/payments.ts'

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
  photo_version: null,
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
  total_quantity_by_unit: { unit: StubUnit; quantity: number }[]
  bill: null
  void_effect: {
    on_the_spot: { amount: number; method: string } | null
    balance_after: { balance: number; standing: 'owes' | 'credit' | 'settled' } | null
  }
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
    total_quantity_by_unit: [{ unit: 'gram', quantity: 1000 }],
    bill: null,
    void_effect: { on_the_spot: null, balance_after: null },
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
  total_quantity_by_unit: [
    { unit: 'gram', quantity: 1000 },
    { unit: 'kilogram', quantity: 1234.5 },
    { unit: 'unit', quantity: 3 },
  ],
}

/** A Customer name of exactly 60 characters with no space to wrap at (the test in `states.test.ts` counts them). */
const CUSTOMER_60 = 'MariadelosAngelesFernandezdelaFuenteyGutierrezVillavicencioS'

/** The longest Void confirmation: both long names and nine-digit figures in `void_effect`. The Sale's own total stays small, because a nine-digit Total on the page behind already overflows at 320 px (#1396), so the figures do not add up on purpose. */
export const DETAIL_VOID_LONG: DetailStub = {
  ...detailWith({ payment_state: 'paid', still_owed: 0, paid: null, total: 11_000, payment_method: { id: 2, name: METHOD_60, icon: 'banknote' } }),
  customer: { id: 9100, name: CUSTOMER_60, vip: false },
  void_effect: {
    on_the_spot: { amount: 987_654_321, method: METHOD_60 },
    balance_after: { balance: -999_999_999, standing: 'credit' },
  },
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
  DETAIL_VOID_LONG,
] as const

/** The `GET /auth/me` answer that sets the Money format to `ABCD` with two decimals. */
export const ME_ABCD = {
  email: 'owner@example.com',
  business_name: 'Cookies',
  today: '2026-09-16',
  shown_language: 'en',
  money: { symbol: 'ABCD', decimals: 2 },
}

/**
 * Collect's method field with nothing chosen. Its name takes the placeholder once the list has been read
 * or has failed; the label alone names it only while it loads, when it is disabled.
 */
const METHOD_FIELD = `${SALES_TEXT.howTheyPay} ${SALES_TEXT.chooseMethod}`

/** A Product added the way a seller does on the phone: searched, its + tapped, its quantity typed: Golden Cookies, 10 g. */
export const ADD_GOLDEN_COOKIES: readonly WalkStep[] = [
  { fill: { label: SALES_TEXT.newSale.productSearchLabel, value: 'Golden' } },
  { click: SALES_TEXT.newSale.productAdd('Golden Cookies') },
  {
    fill: { label: products('products:quantityField.name', { product: 'Golden Cookies', unitPluralLower: 'grams' }), value: '10' },
  },
]
/** What the sale of ADD_GOLDEN_COOKIES comes to, in the bar and in Collect. */
export const GOLDEN_TOTAL = '$ 120.000'
/** Collect opened with Cash chosen in How they pay. */
export const CHOOSE_CASH: readonly WalkStep[] = [
  { click: SALES_TEXT.collectShort },
  { press: METHOD_FIELD },
  { press: common('common:cashMethod') },
]
const NEW_CUSTOMER_NAME = 'Nuevo Cliente'
const TYPE_NEW_CUSTOMER: readonly WalkStep[] = [
  { fill: { label: SALES_TEXT.customerSearch.searchLabel, value: NEW_CUSTOMER_NAME } },
]
const NEW_CUSTOMER_BUTTON = SALES_TEXT.customerSearch.createName(NEW_CUSTOMER_NAME)

/** Collect with its date row open, over a sale with a Product in it: where both date-change states start. */
const OPEN_COLLECT_DETAILS: readonly WalkStep[] = [
  ...ADD_GOLDEN_COOKIES,
  { click: SALES_TEXT.collectShort },
  { click: SALES_TEXT.dateShippingNoteTitle },
]
/** The date change that reads the Products again, with that read held. */
const DATE_CHANGE: NonNullable<WalkState['refetch']> = {
  holds: /^\/api\/products$/,
  steps: [{ fill: { label: common('common:date'), value: DAY_BEFORE_PIN } }],
}

export const SALES_STATES: readonly WalkState[] = [
  {
    screen: 'NuevaVentaConLinea',
    route: SALE_NEW,
    steps: ADD_GOLDEN_COOKIES,
    visible: GOLDEN_TOTAL,
  },
  {
    // Collect once Cash is chosen: the confirm is drawn as the primary button.
    screen: 'NuevaVentaConLineaYPago',
    route: SALE_NEW,
    steps: [...ADD_GOLDEN_COOKIES, ...CHOOSE_CASH],
    visible: GOLDEN_TOTAL,
  },
  {
    // Collect's How they pay list open: Collect is inert beneath it.
    screen: 'new-sale/method-selector-open',
    route: SALE_NEW,
    steps: [...ADD_GOLDEN_COOKIES, { click: SALES_TEXT.collectShort }, { press: METHOD_FIELD }],
    visible: common('common:transfer'),
  },
  {
    // The business's methods list failed on a server error: the open field says so; a tap on it reads again.
    screen: 'new-sale/method-selector-failed',
    route: SALE_NEW,
    steps: [...ADD_GOLDEN_COOKIES, { click: SALES_TEXT.collectShort }, { press: METHOD_FIELD }],
    visible: emptyState('emptyStates:selectorPaymentMethodsFailed'),
    reads: [{ path: /^\/api\/payment-methods$/, status: 500 }],
  },
  {
    // The connection dropped before Collect's confirm: the save fails with Estados' "Sin conexión" notice, Collect stays.
    screen: 'new-sale/method-selector-offline',
    route: SALE_NEW,
    steps: [...ADD_GOLDEN_COOKIES, ...CHOOSE_CASH, { offline: true }, { click: SALES_TEXT.collect(GOLDEN_TOTAL) }],
    visible: common('common:offline'),
  },
  {
    // Saved with a method archived meanwhile: Collect stays, the field keeps the method and says it is gone.
    screen: 'new-sale/method-no-longer-available',
    route: SALE_NEW,
    steps: [...ADD_GOLDEN_COOKIES, ...CHOOSE_CASH, { click: SALES_TEXT.collect(GOLDEN_TOTAL) }],
    visible: common('common:paymentMethodUnavailable'),
    writes: [{ method: 'POST', path: /^\/sales$/, status: 404, body: { code: 'payment_method.unavailable' } }],
  },
  {
    // Twelve Products listed in the Sheet's results: the list the seller scrolls to add one.
    screen: 'new-sale/line-variety-selector-open',
    route: SALE_NEW,
    steps: [{ fill: { label: SALES_TEXT.newSale.productSearchLabel, value: 'Variedad' } }],
    visible: 'Variedad 1',
    reads: [{ path: /^\/api\/products$/, status: 200, body: TWELVE_PRODUCTS }],
  },
  {
    // No product has a price: the Sheet says so on arrival, so no Product is added.
    screen: 'new-sale/nothing-priced',
    route: SALE_NEW,
    steps: [],
    visible: NO_PRICE_HINT,
    reads: [{ path: /^\/api\/products$/, status: 200, body: TWELVE_PRODUCTS }],
    offendersAs: 'NuevaVenta',
  },
  {
    // Collect's Date changed: the Products are read again for it and the row keeps its room while they load.
    screen: 'new-sale/date-change-refetching',
    route: SALE_NEW,
    steps: OPEN_COLLECT_DETAILS,
    visible: SALES_TEXT.dateShippingNoteTitle,
    refetch: DATE_CHANGE,
    offendersAs: 'NuevaVenta',
  },
  {
    // The same date change, judged while the read is still held too: Collect waits, reading "Getting total…".
    screen: 'new-sale/collect-getting-total',
    route: SALE_NEW,
    steps: OPEN_COLLECT_DETAILS,
    visible: SALES_TEXT.dateShippingNoteTitle,
    refetch: { ...DATE_CHANGE, heldVisible: SALES_TEXT.collectGettingTotal },
    offendersAs: 'NuevaVenta',
  },
  {
    screen: 'ElegirCliente',
    route: SALE_NEW,
    steps: [{ click: common('common:change') }, { fill: { label: SALES_TEXT.customerSearch.searchLabel, value: 'Nico' } }],
    visible: 'Nico Parra',
  },
  {
    screen: 'NuevoClienteEnVenta',
    route: SALE_NEW,
    steps: [{ click: common('common:change') }, ...TYPE_NEW_CUSTOMER, { click: NEW_CUSTOMER_BUTTON }],
    visible: common('common:newCustomer'),
  },
  {
    // The Phone country list open inside the customer search's new-customer sheet.
    screen: 'sale/customer-country-selector-open',
    route: SALE_NEW,
    steps: [{ click: common('common:change') }, ...TYPE_NEW_CUSTOMER, { click: NEW_CUSTOMER_BUTTON }, { press: DETECTED_COUNTRY_BUTTON }],
    visible: CUSTOMERS_TEXT.phoneCountryOther,
  },
  {
    screen: 'DescartarVenta',
    answers: true,
    route: SALE_NEW,
    steps: [...ADD_GOLDEN_COOKIES, { press: common('common:close') }],
    visible: SALES_TEXT.discardSale,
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
    // VentaBorrar with the longest lines the confirmation can read.
    screen: 'VentaConfirmarAnularLargo',
    answers: true,
    route: SALE.replace(':id', '{owing_sale}'),
    steps: [{ click: sales('sales:detail.void') }],
    visible: sales('sales:detail.yesVoid'),
    reads: [{ path: SALE_DETAIL_PATH, status: 200, body: DETAIL_VOID_LONG }],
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
  {
    // The crash card, with the bar and the back arrow: the detail's lines are read with no guard, so `null` throws while it draws.
    screen: 'sale/crash-card',
    route: SALE.replace(':id', '{owing_sale}'),
    steps: [],
    visible: common('common:reload'),
    reads: [{ path: SALE_DETAIL_PATH, status: 200, body: { ...DETAIL_UNPAID, lines: null } }],
  },
]
