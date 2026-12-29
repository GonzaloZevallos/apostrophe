/** The fixed English of the sale screens that is always on screen: the empty list of
 * Ventas, the hint under the disabled Debiendo and the line that has no price for its
 * date. Each binding is the one its screen renders (`pricing.ts` builds the message
 * from `noPriceMessage`), registered here and measured with `SAMPLES` by
 * `copy/copyLimits.test.ts`, never with fixture or API data. */

import { baselineArgs, counted, FIXTURE } from './baselineArgs.ts'
import type * as Self from './sales.ts'
import { SAMPLES, type KeyedCopy, type LimitedCopy } from './limits.ts'
import { COMMON_TEXT } from './common.ts'
import { CUSTOMERS_TEXT } from './customers.ts'
import { ONBOARDING_TEXT } from './onboarding.ts'
import { SHELL_TEXT } from './shell.ts'
import { STOCK_TEXT } from './stock.ts'

export const LANGUAGE: 'es' | 'en' = 'en'
/** The keyed sentences of the sale detail's payment block live in `locales/en/sales.json` (`detail.payment.*`). */
export const NAMESPACE = 'sales'

export const GRAMS_HELP = 'Comma, up to two decimals'
export const OWING_HINT = 'To leave it owing, pick a customer'
/** Shown under New sale in the computer rail and the phone bar while nothing is priced, and
 * as the open line's hint on New sale when no Product has a Current price on the date. */
export const NO_PRICE_HINT = 'Add a price to a product so you can sell'

/** The Collect Sheet's one text for a save that failed for any cause but the method: it never carries the API's `detail`. */
/** The line under "How they pay" for "Owes it" with no Customer, shown as soon as it is chosen: the problem first, then both ways out. */
const OWING_NEEDS_CUSTOMER = 'Owing needs a customer. Pick one, or choose how they pay.'
const SALE_NOT_SAVED = 'The sale was not saved. Your lines are kept, so try again.'
/** The Collect Sheet's refusal when the server says this Sale in progress was already saved: what is true, then where to look. */
const SALE_KEY_ALREADY_USED = 'This sale was already saved. Check it in Sales.'

/** The line of a variety with no price on the sale's date. */
export function noPriceMessage(varietyName: string): string {
  return `${varietyName} has no price for that date`
}

/** The Collect Sheet's note when a date change moved the goods total; `date` is dd/mm. No amounts. Kept
 * above `LIMITED_COPY`, which measures it, and reached as `SALES_TEXT.repriceNote`. */
function repriceNoteText(date: string): string {
  return `Prices updated for ${date}`
}

/** A Product with no price on the chosen date; `date` is dd/mm. Reached as `SALES_TEXT.noPriceOnDate`. */
function noPriceOnDateText(name: string, date: string): string {
  return `${name} has no price on ${date}`
}

/** A line's refused quantity, named by its Product; `sentence` is the line's own, unchanged. Reached as `SALES_TEXT.lineQuantityRefused`. */
function lineQuantityRefusedText(name: string, sentence: string): string {
  return `${name}: ${sentence}`
}

/** The sale bill: the Share/Copy button, its outcomes and the fixed words of the text a
 * seller sends the customer. The separator is " · ". The bill adds no formatting of its
 * own, so no entry holds `*`, `_` or a backtick; names and figures are the sale's. The bill
 * writes each quantity through `formatQuantity` and its suffix from `UNIT_TEXT`. */
export const SALE_BILL_TEXT = {
  copy: COMMON_TEXT.copy,
  copied: 'Bill copied',
  shareFailed: "Couldn't share. Tap Copy and paste it into the chat.",
  copyFailed: "Couldn't copy. Select the text below and copy it by hand.",
  blockName: 'Sale bill',
  header: (business: string, saleNumber: string, date: string) => `${business}\n${saleNumber} · ${date}`,
  item: (product: string, quantity: string, amount: string) => `${product} ${quantity} · ${amount}`,
  bulk: (product: string, quantity: string, unitPrice: string, unitAbbr: string, amount: string) =>
    `${product} ${quantity} · bulk price ${unitPrice}/${unitAbbr} · ${amount}`,
  gift: (product: string, quantity: string) => `${product} ${quantity} · Gift · $ 0`,
  shipping: (amount: string) => `Shipping · ${amount}`,
  total: (amount: string) => `Total · ${amount}`,
  paid: CUSTOMERS_TEXT.paid,
  stillOwed: (amount: string) => `Still owed on this sale: ${amount}`,
  balance: (amount: string) => `Your balance: ${amount}`,
  credit: (amount: string) => `In your favor: ${amount}`,
}

/** The Collect Sheet's Received field: a help line, never a refusal. */
const RECEIVED_HELP = "Type what they hand over to see the change. It isn't saved."

/** The line detail Sheet: its fixed Done, the Remove line that sits apart from it, and the quantity
 * field's neutral label (no unit word: `enterGrams` stays with the live New sale). Their
 * `en.baseline.json` entries are inserted in sorted order: the baseline script never adds one. */
const LINE_DETAIL_TEXT = {
  lineDetailDone: COMMON_TEXT.done,
  removeLineButton: 'Remove line',
  lineQuantityLabel: 'Quantity',
} as const

/** New sale's Product list. `stock` is already formatted; the step names carry the Product's own name. */
const NEW_SALE_TEXT = {
  productsInSale: (n: number) => `In the sale · ${n}`,
  productsMostSold: 'Most sold',
  productStock: (stock: string) => `${stock} in stock`,
  productNoPrice: 'No price',
  lineNoPrice: 'No price',
  lineOpenDetail: (name: string) => `Edit ${name}`,
  productAdd: (name: string) => `Add ${name}`,
  productIncrease: (name: string) => `Add one ${name}`,
  productDecrease: (name: string) => `Remove one ${name}`,
  productsResults: (n: number) => `Results · ${n}`,
  productSearchLabel: 'Search products',
  productSearchPlaceholder: 'Search by name',
  listPrices: 'List prices',
  pricesFor: (type: string) => `Prices for ${type}`,
  pricesForApplied: (type: string) => `Prices for ${type} applied`,
  listPricesApplied: 'List prices applied',
  itemsCount: (n: number) => (n === 1 ? '1 item' : `${n} items`),
  itemsTotal: (n: number, total: string) => (n === 1 ? `1 item · ${total}` : `${n} items · ${total}`),
  addProductToCollect: 'Add a product to collect',
}

/** New sale's customer search Sheet (`CustomerSearchSheet.tsx`). `query` is what the seller typed. `loading` names
 * the skeleton rows (it is not drawn); `failed` and `retry` are the notice of a customers read that failed. */
const CUSTOMER_SEARCH_TEXT = {
  title: 'Customer',
  sheetName: 'Choose a customer',
  close: COMMON_TEXT.close,
  hint: 'Search by name or phone, with or without accents.',
  searchLabel: 'Search customers',
  recentHeading: 'Recent customers',
  create: (query: string) => `Create «${query}»`,
  createName: (query: string) => `Create customer ${query}`,
  none: 'No customer',
  noneName: 'Continue without a customer',
  noMatch: (query: string) => `No customer matches «${query}».`,
  loading: 'Loading customers',
  failed: 'Customers did not load.',
  retry: 'Try again',
}

/** The computer register's own words (`CustomerTypeahead.tsx`); `customerLabel` is the visible label of its field. */
const NEW_SALE_REGISTER_TEXT = {
  customerLabel: 'Customer',
  panelTitle: SHELL_TEXT.sale,
  panelName: 'Sale in progress',
  tableName: COMMON_TEXT.varieties,
  linesEmpty: 'Products you add show up here.',
  moreDetails: 'Date, shipping and note',
}

/** The computer register's Product results table (`ProductResultsTable.tsx`). The Add header
 * is visually hidden; the Add buttons and the Stock, failure and empty lines come with GH-1034. */
export const SALE_PRODUCT_TABLE_TEXT = {
  searchLabel: 'Search products',
  searchPlaceholder: 'Search products',
  columnProduct: COMMON_TEXT.variety,
  columnStock: 'Stock',
  columnPrice: 'Price',
  columnAdd: 'Add',
  addProduct: (name: string) => `Add ${name}`,
  noPrice: 'No price',
  helpLine: '↑ ↓ to move, Enter to add.',
  loading: 'Loading products…',
  failed: 'The products could not load. Reload this screen to try again.',
  statusNoEntries: STOCK_TEXT.statusNoEntries,
  statusSoldOut: STOCK_TEXT.statusSoldOut,
  statusLow: STOCK_TEXT.statusLow,
} as const

export const LIMITED_COPY: readonly (LimitedCopy | KeyedCopy)[] = [
  { kind: 'help', text: OWING_HINT },
  { kind: 'help', text: NO_PRICE_HINT },
  { kind: 'help', text: GRAMS_HELP },
  { kind: 'help', text: noPriceMessage(SAMPLES.name) },
  { kind: 'notice', text: SALE_BILL_TEXT.shareFailed },
  { kind: 'notice', text: SALE_BILL_TEXT.copyFailed },
  { kind: 'notice', text: SALE_NOT_SAVED },
  { kind: 'notice', text: SALE_KEY_ALREADY_USED },
  { kind: 'notice', text: SALE_PRODUCT_TABLE_TEXT.failed },
  { kind: 'notice', text: OWING_NEEDS_CUSTOMER },
  { kind: 'help', text: NEW_SALE_TEXT.productsInSale(Number(SAMPLES.count)) },
  { kind: 'help', text: NEW_SALE_TEXT.productsMostSold },
  { kind: 'help', text: NEW_SALE_TEXT.productStock(SAMPLES.grams) },
  { kind: 'help', text: NEW_SALE_TEXT.productNoPrice },
  { kind: 'help', text: NEW_SALE_TEXT.lineNoPrice },
  { kind: 'help', text: NEW_SALE_TEXT.lineOpenDetail(SAMPLES.name) },
  { kind: 'help', text: NEW_SALE_TEXT.productAdd(SAMPLES.name) },
  { kind: 'help', text: NEW_SALE_TEXT.productIncrease(SAMPLES.name) },
  { kind: 'help', text: NEW_SALE_TEXT.productDecrease(SAMPLES.name) },
  { kind: 'help', text: NEW_SALE_TEXT.productsResults(Number(SAMPLES.count)) },
  { kind: 'help', text: NEW_SALE_TEXT.productSearchLabel },
  { kind: 'help', text: NEW_SALE_TEXT.productSearchPlaceholder },
  { kind: 'help', text: NEW_SALE_TEXT.addProductToCollect },
  { kind: 'help', text: RECEIVED_HELP },
  { kind: 'notice', text: repriceNoteText(SAMPLES.date) },
  { kind: 'notice', text: noPriceOnDateText(SAMPLES.name, SAMPLES.date) },
  { kind: 'notice', text: lineQuantityRefusedText(SAMPLES.name, 'Enter a quantity above 0.') },
  { kind: 'help', text: CUSTOMER_SEARCH_TEXT.hint },
  { kind: 'help', text: CUSTOMER_SEARCH_TEXT.searchLabel },
  { kind: 'help', text: CUSTOMER_SEARCH_TEXT.recentHeading },
  { kind: 'help', text: CUSTOMER_SEARCH_TEXT.create(SAMPLES.name) },
  { kind: 'help', text: CUSTOMER_SEARCH_TEXT.createName(SAMPLES.name) },
  { kind: 'emptyLine', text: CUSTOMER_SEARCH_TEXT.noMatch(SAMPLES.name) },
  { kind: 'help', text: CUSTOMER_SEARCH_TEXT.loading },
  { kind: 'notice', text: CUSTOMER_SEARCH_TEXT.failed },
  { kind: 'help', text: CUSTOMER_SEARCH_TEXT.retry },

  { kind: 'help', text: LINE_DETAIL_TEXT.lineDetailDone },
  { kind: 'help', text: LINE_DETAIL_TEXT.removeLineButton },
  { kind: 'help', text: LINE_DETAIL_TEXT.lineQuantityLabel },

  { kind: 'help', key: 'sales:detail.payment.unpaid' },
  { kind: 'help', key: 'sales:detail.payment.partPaid' },
  { kind: 'help', key: 'sales:detail.payment.partPaidMethod' },
  { kind: 'help', key: 'sales:detail.payment.paidMethod' },
  { kind: 'help', key: 'sales:detail.payment.paid' },
  { kind: 'help', key: 'sales:detail.payment.unknown' },
  { kind: 'help', key: 'sales:detail.customer.none' },
  { kind: 'help', key: 'sales:card.item', args: { quantity: SAMPLES.quantityWithUnit } },
  { kind: 'notice', key: 'sales:detail.confirm.paymentDeleted' },
  { kind: 'notice', key: 'sales:detail.confirm.willOwe' },
  { kind: 'notice', key: 'sales:detail.confirm.willHaveCredit' },
  { kind: 'notice', key: 'sales:detail.confirm.willOweNothing' },
]

/** The sales card's accessible name holds a customer, the items, the payment and the total: over 80 by design (it is read, never drawn). */
export const LONG_REFUSALS: readonly string[] = ['sales:card.name']


const { money: M, attachedZero: AZ, date: D, grams: G } = FIXTURE

/** The fixture arguments of this file's functions, for `en.baseline.json` (`./baselineArgs.ts`). */
export const BASELINE_ARGS = baselineArgs<typeof Self>()({
  noPriceMessage: [['Rosa']],
  'SALE_PRODUCT_TABLE_TEXT.addProduct': [['Rosa']],
  'SALES_TEXT.giftGrams': [[G]],
  'SALES_TEXT.lineLabel': [['2', 'Rosa']],
  'SALES_TEXT.withUnit': [['3,5']],
  'SALES_TEXT.specialPriceAboveZero': [[AZ]],
  'SALES_TEXT.lineVariety': [['2']],
  'SALES_TEXT.lineGrams': [['2']],
  'SALES_TEXT.lineGift': [['2']],
  'SALES_TEXT.lineSpecialPrice': [['2']],
  'SALES_TEXT.removeLine': [['2']],
  'SALES_TEXT.products': counted((n) => [n]),
  'SALES_TEXT.collectTitle': counted((n) => [n]),
  'SALES_TEXT.collect': [[M]],
  'SALES_TEXT.dateShippingNoteSummaryShipping': [[M]],
  'SALES_TEXT.repriceNote': [[D]],
  'SALES_TEXT.noPriceOnDate': [['Rosa', D]],
  'SALES_TEXT.lineQuantityRefused': [['Rosa', 'Enter a quantity above 0.']],
  'SALES_TEXT.saleInProgressName': [
    ['2 products', M],
    ['1 product', null],
  ],
  'SALES_TEXT.saleNumber': [[1284]],
  'SALES_TEXT.deleteSaleConfirm': [[M, D, '1,5 kg']],
  'SALES_TEXT.deleteSaleConfirmNoQuantity': [[M, D]],
  'SALES_TEXT.newSale.productsInSale': [[2]],
  'SALES_TEXT.newSale.productStock': [['1,5']],
  'SALES_TEXT.newSale.productAdd': [['Rosa']],
  'SALES_TEXT.newSale.productIncrease': [['Rosa']],
  'SALES_TEXT.newSale.productDecrease': [['Rosa']],
  'SALES_TEXT.newSale.lineOpenDetail': [['Rosa']],
  // A new key's en.baseline.json entry is inserted in sorted order: `i18n:baseline --update` never adds one.
  'SALES_TEXT.newSale.productsResults': [[2]],
  'SALES_TEXT.newSale.pricesFor': [['Regulars']],
  'SALES_TEXT.newSale.pricesForApplied': [['Regulars']],
  'SALES_TEXT.newSale.itemsCount': counted((n) => [n]),
  'SALES_TEXT.newSale.itemsTotal': counted((n) => [n, M]),
  'SALES_TEXT.customerSearch.create': [['Lucía']],
  'SALES_TEXT.customerSearch.createName': [['Lucía']],
  'SALES_TEXT.customerSearch.noMatch': [['Lucía']],
  'SALE_BILL_TEXT.header': [['Flores Test', 'Sale #1284', D]],
  'SALE_BILL_TEXT.item': [['Rosa', '3,5\u00a0g', M]],
  'SALE_BILL_TEXT.bulk': [['Rosa', '10\u00a0g', M, 'g', M]],
  'SALE_BILL_TEXT.gift': [['Rosa', '1\u00a0g']],
  'SALE_BILL_TEXT.shipping': [[M]],
  'SALE_BILL_TEXT.total': [[M]],
  'SALE_BILL_TEXT.stillOwed': [[M]],
  'SALE_BILL_TEXT.balance': [[M]],
  'SALE_BILL_TEXT.credit': [[M]],
})

/** Every text a person reads in this area that is not a named message above, by key. */
export const SALES_TEXT = {
  ruleList: 'list',
  ruleBulk: 'bulk',
  ruleGift: 'gift',
  ruleSpecial: 'special',
  pickCustomer: 'Pick a customer',
  shippingCharged: 'Shipping charged',
  shipping: 'Shipping',
  total: 'Sale total',
  giftGrams: (grams: string | number) => ` · ${grams} gift`,
  saveSale: 'Save sale',
  discardSale: 'Discard the sale?',
  cannotRecover: "You won't be able to get back what you entered.",
  search: 'Search',
  noCustomer: 'No customer',
  createCustomer: 'Create customer',
  lineLabel: (n: string | number, displayName: string | number) => `Line ${n}: ${displayName}`,
  withUnit: (grams: string | number) => `${grams} g`,
  lineVariety: (n: string | number) => `Line ${n} product`,
  lineGrams: (n: string | number) => `Line ${n} grams`,
  lineGift: (n: string | number) => `Line ${n} gift`,
  gift: 'Gift',
  lineSpecialPrice: (n: string | number) => `Line ${n} special price`,
  specialPrice: 'Special price',
  removeLine: (n: string | number) => `Remove line ${n}`,
  ...LINE_DETAIL_TEXT,
  saleNumber: (n: number) => `Sale #${n}`,
  undo: 'Undo',
  customerAssigned: 'Customer assigned',
  assignCustomer: 'Assign customer',
  from: 'From',
  to: 'To',
  addAtLeastOne: 'Add at least one product.',
  pickHowPaid: 'Pick how it was paid, or leave the sale owing',
  /** `zero` is the business's zero amount written attached to its symbol (`useMoney().attached(0)`). */
  specialPriceAboveZero: (zero: string) => `The special price must be more than ${zero}`,
  enterGrams: 'Enter the grams: comma, up to two decimals',
  shippingNotNegative: 'Shipping cannot be negative',
  noteTooLong: 'The note is too long',
  noVariety: 'No product',
  saleHasCustomer: 'This sale already has a customer.',
  deleteSaleConfirm: (money: string | number, day: string | number, quantity: string | number) =>
    `Delete the sale of ${money} from ${day}? ${quantity} go back to stock.`,
  deleteSaleConfirmNoQuantity: (money: string | number, day: string | number) =>
    `Delete the sale of ${money} from ${day}? Its stock goes back.`,
  dates: 'Dates',
  otherThingsToRecord: 'Other things to record',
  expense: 'Expense',
  saleInProgress: 'Sale in progress',
  products: (n: number) => [n, n === 1 ? STOCK_TEXT.varietyOne : STOCK_TEXT.varietyMany].join(' '),
  back: ONBOARDING_TEXT.back,
  expenseRecorded: 'Expense recorded',
  /** The strip's accessible name; the first argument is the count line from `SALES_TEXT.products(n)`; `amount` is the Total row's
   * figure, or `null` while the prices are being recalculated (the amount clause is dropped). */
  saleInProgressName: (products: string, amount: string | null) =>
    amount === null ? `Sale in progress, ${products}. Back` : `Sale in progress, ${products}, ${amount}. Back`,
  /** The closing Sheet's title: the sale's line count. */
  collectTitle: (n: number) => (n === 1 ? 'The sale · 1 item' : `The sale · ${n} items`),
  howTheyPay: 'How they pay',
  owesIt: 'Owes it',
  owingNeedsCustomer: OWING_NEEDS_CUSTOMER,
  chooseCustomer: 'Choose a customer',
  chooseMethod: 'Choose a method',
  noMethodToCollect: 'Choose how they pay to collect.',
  saleNotSaved: SALE_NOT_SAVED,
  saleKeyAlreadyUsed: SALE_KEY_ALREADY_USED,
  /** `total` is the sale's total in the business's Money format (`useMoney().money`). */
  collect: (total: string) => `Collect ${total}`,
  /** The label of Collect when `collect(total)` does not fit its line. */
  collectShort: COMMON_TEXT.collect,
  collectGettingTotal: 'Getting total…',
  /** The Collect Sheet's Total row: the label alone, its figure drawn beside it. */
  totalLabel: STOCK_TEXT.withdrawalTotalLabel,
  /** The Collect Sheet's one collapsed row for the date, the shipping and the note. */
  dateShippingNoteTitle: 'Date, shipping and note',
  /** `amount` is the shipping in the business's Money format (`useMoney().money`). */
  dateShippingNoteSummaryShipping: (amount: string) => `Shipping ${amount}`,
  dateShippingNoteSummaryNote: COMMON_TEXT.note,
  /** The Collect Sheet's note when a date change moved the goods total; `date` is dd/mm. No amounts. */
  repriceNote: repriceNoteText,
  /** A Product with no price on the chosen date; `date` is dd/mm. Not placed on a screen yet. */
  noPriceOnDate: noPriceOnDateText,
  /** A line's refused quantity, under the Collect Sheet's Total: "{name}: {sentence}". */
  lineQuantityRefused: lineQuantityRefusedText,
  receivedLabel: 'Received',
  receivedHelp: RECEIVED_HELP,
  changeLabel: COMMON_TEXT.change,
  saving: 'Saving…',
  newSale: NEW_SALE_TEXT,
  customerSearch: CUSTOMER_SEARCH_TEXT,
  newSaleRegister: NEW_SALE_REGISTER_TEXT,
} as const
