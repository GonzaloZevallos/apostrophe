/**
 * The forms, sheets and confirmations of the records areas (customers, stock, prices,
 * varieties, the catalogue, expenses and Configuración) the phone walk visits beside the
 * registry's routes. A state is a unique name, a starting route, the steps that reach it
 * and one element that must be visible once there. No step saves: every write the app
 * could send is aborted by the walk, and these states stop before one.
 */

import {
  ANALYSIS,
  CUSTOMER,
  CUSTOMER_NEW,
  CUSTOMERS,
  EXPENSE_CATEGORIES,
  EXPENSE_NEW,
  EXPENSES,
  HOME,
  pathTo,
  SETTINGS,
  SETTINGS_ACCOUNT,
  SETTINGS_PAYMENT_METHODS,
  SETTINGS_PAYMENT_METHODS_ARCHIVED,
  SETTINGS_PAYMENTS,
  SETTINGS_CURRENCY,
  SETTINGS_WITHDRAWAL_REASONS,
  SETTINGS_CUSTOMER_TYPES,
  CATALOG,
  STOCK,
  STOCK_ENTRY,
  STOCK_ENTRY_NEW,
  VARIETIES,
  VARIETY,
  WITHDRAWAL,
  WITHDRAWAL_EDIT,
  WITHDRAWAL_NEW,
} from '../routes.ts'
import { DETECTED_COUNTRY_BUTTON } from './countryField.ts'
import { REFUSAL_KEY } from '../i18n/refusalTable.ts'
import { auth, common, emptyState, expenses, products, refusal, settings } from './copy.ts'
import { CATALOG_TEXT } from '../copy/catalog.ts'
import { CUSTOMERS_TEXT } from '../copy/customers.ts'
import { EXPENSES_TEXT } from '../copy/expenses.ts'
import { SETTINGS_TEXT } from '../copy/settings.ts'
import { STOCK_TEXT } from '../copy/stock.ts'
import { VARIETIES_TEXT } from '../copy/varieties.ts'
import type { WalkState } from './states.ts'
import type { Account } from '../api/payments.ts'
import { LONG_PRODUCT_NAME, WITHDRAWAL_LONG, WITHDRAWAL_UNREADABLE } from './withdrawalMixed.ts'
import { ANALYSIS_MIXED_LONG, PANEL_MIXED } from './resultsMixed.ts'

/*
 * Configuración's other inner states are not walked, each for a reason: Usuarios' invite
 * panel and the Integrations token field exist only after a write the walk aborts (the
 * invitation is a POST), or never in this fixture (no bot token is saved, so the field is
 * already open and "Cambiar" is absent). The new-category field is closed on its group's
 * route behind "+ Category"; `ConfiguracionCategoriaNueva` taps it open.
 */

/**
 * The first stock entry the sample app seeds (24K Gold, 120 g): entries are numbered in the
 * order `sample_app.seed` makes them, and a list row cannot be tapped on the phone today
 * (its neighbour's row overlaps it), so the walk opens the entry by its route.
 */
const ENTRY_ROUTE = pathTo(STOCK_ENTRY, { id: 1 })

interface OwingRow {
  customer: { id: number; name: string; phone: null }
  balance: number
  owing_since: string
  standing: 'owes'
  age_days: number
  bucket: string
  customer_type_id: null
  still_owing: { sale_number: number; date: string; remaining: number }[]
}

/** One debtor row of a stubbed `/payments/debtors` answer, owing `balance` in `bucket`. */
function owingRow(id: number, name: string, balance: number, bucket: string): OwingRow {
  return {
    customer: { id, name, phone: null },
    balance,
    owing_since: '2026-09-14',
    standing: 'owes',
    age_days: 18,
    bucket,
    customer_type_id: null,
    still_owing: [{ sale_number: id, date: '2026-08-01', remaining: balance }],
  }
}

/** A `/payments/debtors` answer, built field by field (the `test/` helper is not importable from the walk's NodeNext build). */
function debtorsOf(over: {
  total_owed: number
  buckets: { this_week: number; days_8_30: number; over_30: number }
  debtor_count: number
  sales_owing_count: number
  debtors: OwingRow[]
}) {
  return { customer_count: 6, ...over }
}

/** The variety the sample app seeds below its stock threshold, by the registry's placeholder. */
const LOW_VARIETY = VARIETY.replace(':id', '{low}')

const PAYMENT_METHODS_BODY = [
  { id: 1, name: 'Cash', icon: 'banknote', position: 1, in_use: true },
  { id: 2, name: 'Transfer', icon: 'bank', position: 2, in_use: false },
]

const PAYMENT_METHODS_READ = { path: /^\/api\/payment-methods$/, status: 200, body: PAYMENT_METHODS_BODY }

export const SAMPLE_TYPES = [
  { id: 1, name: 'Friends', icon: 'heart', is_vip: false },
  { id: 2, name: 'Wholesale', icon: 'star', is_vip: true },
]

export const SAMPLE_TYPED_CUSTOMER = {
  id: 1,
  name: 'Ana Pérez',
  phone: null,
  phone_display: null,
  vip: true,
  customer_type_id: 2,
  balance: 0,
  owing_since: null,
  standing: 'settled',
}

/**
 * The Unit every stubbed Product is measured in; typed so a row built from it stays `'gram'` for `Variety`.
 * The rows below are not declared `satisfies Variety` here: this core is compiled under `tsconfig.node.json`,
 * which refuses `Variety`'s `.tsx` home (`error TS6142 ... '--jsx' is not set`) and, with `Variety` in a `.ts`,
 * the `Unit` chain (`src/domain/units.ts(7,40): error TS2835 ... Did you mean '../components/fixedSets.js'?`).
 * The real check is the `satisfies readonly (readonly Variety[])[]` in `states.test.ts`, which tsconfig.app compiles.
 */
type GramUnit = 'gram'
export const GRAM_UNIT: GramUnit = 'gram'

/**
 * Twelve listed Varieties, one with a 60-character name, so the Variety Selector's list shows
 * its search and its longest row. Seeded for this state's reads only, never the pinned fixture.
 */
export const TWELVE_VARIETIES = Array.from({ length: 12 }, (_unused, index) => ({
  id: 100 + index,
  name: index === 11 ? 'Una variedad con un nombre larguísimo de sesenta caracteres!!' : `Variedad ${index + 1}`,
  archived: false,
  current_price: null,
  unit: GRAM_UNIT,
  photo_version: null,
}))

/**
 * The Products search the walk types into the phone Products screen (`products:searchLabel`): the first three
 * letters of one sample Product (Sir Jack, `scripts/design/sample_app.py`), and a text no sample Product holds.
 */
/*
 * Not walked: the search typed while the products read is held. `states.ts` lets a `holds` read through before the
 * steps run, and a `refetch`, whose held screen is judged only with `heldVisible`, holds its read over a cached list,
 * which never draws Loading. The field drawn in Loading is judged by the held walk of the `Productos` row.
 */
export const SAMPLE_PRODUCT = 'Sir Jack'
export const SAMPLE_PRODUCT_NAMES: readonly string[] = ['24K Gold', 'Golden Cookies', 'Mango Bomb', SAMPLE_PRODUCT]
export const PRODUCTS_SEARCH_NO_MATCH = { label: products('products:searchLabel'), value: 'Zzz' }
const PRODUCTS_SEARCH_PREFIX = { label: products('products:searchLabel'), value: SAMPLE_PRODUCT.slice(0, 3) }

const LONG_NAME = 'Una variedad con un nombre larguísimo de sesenta caracteres!!'

/** Twelve Withdrawal reasons, one with a 60-character name, seeded for these states' reads only. */
const TWELVE_REASONS = Array.from({ length: 12 }, (_unused, index) => ({
  id: 200 + index,
  name: index === 11 ? LONG_NAME : `Motivo ${index + 1}`,
}))

/** Twelve Customer types, one with a 60-character name, seeded for the type list's state only. */
const TWELVE_TYPES = Array.from({ length: 12 }, (_unused, index) => ({
  id: 300 + index,
  name: index === 11 ? LONG_NAME : `Tipo ${index + 1}`,
  icon: 'star',
  is_vip: false,
}))

/** The one archived Variety `GET /api/products?archived=true` answers on the stock entry sheet. */
export const ANCIENT_VARIETY = { id: 9999, name: 'Variedad antigua', archived: true, current_price: null, unit: GRAM_UNIT, photo_version: null }

/** Entry 1 pointed at a Variety that is archived: no listed Variety has this id. */
const ARCHIVED_ENTRY = {
  id: 1,
  date: '2026-09-20',
  product_id: 9999,
  origin: 'harvest',
  unit: 'gram',
  quantity: 25,
  total_cost: null,
  cost_per_gram: null,
  note: null,
}
const ARCHIVED_ENTRY_READ = { path: /^\/stock\/entries\/1$/, status: 200, body: ARCHIVED_ENTRY }
const ARCHIVED_ONLY = /^\?archived=true$/

/** The debtors read the two Customers states below answer or hold. */
const DEBTORS_PATH = /\/payments\/debtors$/

/** The sample's customers: Nico, Tincho, Mica and Lu (`scripts/design/sample_app.py`). */
const SAMPLE_CUSTOMER_COUNT = 4

/** A `Debtors` (web/src/api/payments.ts) with nobody owing; the customers are still counted. */
const NO_DEBTORS_BODY = {
  total_owed: 0,
  sales_owing_count: 0,
  customer_count: SAMPLE_CUSTOMER_COUNT,
  debtor_count: 0,
  buckets: { this_week: 0, days_8_30: 0, over_30: 0 },
  debtors: [],
}

/** The search typed on Customers to reach Nico Parra, the sample debtor. */
const SEARCH_NICO = { label: CUSTOMERS_TEXT.searchCustomer, value: 'Nico' }

/**
 * The Users the pinned fixture's business has: its owner (`scripts/design/mobile_seed.py` accepts the
 * one invitation and only creates, never accepts, the join link), so the Business card reads "1 user".
 */
const SAMPLE_USER_COUNT = 1

/**
 * The word the Settings search states and capture rows type. It is a substring of the labels of two
 * always-shown rows in two groups ('Currency and decimals', 'Users and Invitations') and of no label
 * of the two conditional rows (Language, Customer types), so the count does not depend on the data.
 */
export const SETTINGS_SEARCH_WORD = 'and'
/** How many rows `SETTINGS_SEARCH_WORD` finds. */
export const SETTINGS_SEARCH_COUNT = 2
/** A word that no Settings row label holds. */
export const SETTINGS_SEARCH_NO_MATCH_WORD = 'qqq'

const SETTINGS_SEARCH_COUNT_TEXT = settings('settings:search.results', { count: SETTINGS_SEARCH_COUNT })
const SEARCH_FILL_MATCHES = { fill: { label: settings('settings:search.label'), value: SETTINGS_SEARCH_WORD } }

/**
 * The Settings home with `GET /business` failing: the card's count slot stays empty and the page still draws.
 * It waits for the first row's label, not the page title: the walk takes the first element with the
 * text, and "Settings" is also the text of one that is never visible.
 */
export const CARD_WITHOUT_COUNT_STATE: WalkState = {
  screen: 'ConfiguracionTarjetaSinConteo',
  route: SETTINGS,
  steps: [],
  visible: settings('settings:rows.businessName.label'),
  reads: [{ path: /^\/business$/, status: 500 }],
}

/** The readiness read and the publish write the three Products publish states hold or answer. */
const PINNED_CATALOG_PATH = /\/pinned-catalog$/
const PUBLISH_PATH = /\/pinned-catalog\/publish$/

/**
 * A `GET /pinned-catalog` answer, built field by field: it mirrors `PinnedCatalog` (`api/pinnedCatalog.ts`), which the
 * walk's NodeNext build cannot import (its relative imports carry no extension). `states.test.ts` holds the builder
 * to the real type, so it cannot drift from the API.
 */
export interface PinnedCatalogBody {
  token_saved_on: string | null
  own_chat: string | null
  channel_chat: string | null
  can_publish: boolean
  publish_blocked_by: 'not_tested' | 'channel_missing' | null
  status: { state: 'up_to_date' | 'out_of_date'; reason: null; last_published_on: string | null } | null
}

/** A bot ready to publish (the button draws), with `over` changed. */
export function pinnedCatalogOf(over: Partial<PinnedCatalogBody>): PinnedCatalogBody {
  return {
    token_saved_on: '2026-09-01',
    own_chat: '123456',
    channel_chat: '-100123456',
    can_publish: true,
    publish_blocked_by: null,
    status: { state: 'out_of_date', reason: null, last_published_on: null },
    ...over,
  }
}

/** The bot not tested yet: no Publish catalog button, the noBot line in its place. */
const NOT_READY_CATALOG = pinnedCatalogOf({ can_publish: false, publish_blocked_by: 'not_tested' })

/** The bot ready: the button draws. */
const READY_CATALOG = pinnedCatalogOf({})

/** What the publish write answers once sent: the pin is up to date. */
const PUBLISHED_CATALOG = pinnedCatalogOf({
  status: { state: 'up_to_date', reason: null, last_published_on: '2026-09-02' },
})

/** A `GET /first-run` checklist answer, built field by field: it mirrors `FirstRunAnswer` (`api/firstRun.ts`), held to it by `states.test.ts`. */
export function checklistOf(nothingQualifies: boolean) {
  return {
    kind: 'checklist' as const,
    checklist: [
      { step: 'priced_variety' as const, required: true, done: !nothingQualifies },
      { step: 'stock_entry' as const, required: true, done: false },
      { step: 'published' as const, required: true, done: false },
      { step: 'second_user' as const, required: false, done: false },
    ],
    import_notice: false,
    nothing_qualifies: nothingQualifies,
  }
}

const FIRST_RUN_PATH = /\/first-run$/

/** `GET /stock` with one Purchase of 1,25 in `unit`, and the one Product it belongs to, for the All entries states. */
function ENTRIES_READS(unit: string) {
  return [
    {
      path: /^\/stock$/,
      status: 200,
      body: {
        total: 1250,
        products: [],
        total_by_unit: [],
        entries: [
          {
            id: 1,
            date: '2026-10-05',
            product_id: 3,
            origin: 'purchase',
            unit,
            quantity: 1.25,
            total_cost: 123456789,
            cost_per_gram: 98765431,
            note: null,
          },
        ],
      },
    },
    { path: /^\/api\/products$/, status: 200, body: [{ id: 3, name: SAMPLE_PRODUCT, current_price: null }] },
  ] as const
}

/** Opens today's Catalog message and types over it, so there is an edit. */
const EDIT_THE_CATALOG_MESSAGE = [
  { press: CATALOG_TEXT.comoSeVeEn },
  { fill: { label: CATALOG_TEXT.comoSeVeEn, value: 'Hi Ana, today only:' } },
] as const

const DESCRIPTION_HEAD =
  'Sweet and earthy, with a hint of vanilla.\n\nGrown indoors in small batches and cured for six weeks. **Ask** before it runs out.\nFull notes: https://example.com/strains/golden-cookies/'

/** A Product description at its 500-character limit: line breaks, a blank line and a last link with no space in it. */
export const LONG_DESCRIPTION = DESCRIPTION_HEAD + 'labresults'.repeat(50).slice(0, 500 - DESCRIPTION_HEAD.length)

/** The seeded Golden Cookies, by id: the Product the long description is stubbed on. */
const DESCRIBED_PRODUCT_ID = 2

/** The whole `GET /catalog` answer with that one Product, described. `states.test.ts` holds it to `Catalog`. */
export const DESCRIBED_CATALOG = {
  text: null,
  header: '',
  footer: '',
  catalog_language: 'english' as const,
  products: [
    {
      product_id: DESCRIBED_PRODUCT_ID,
      name: 'Golden Cookies',
      emoji: null,
      indica_share: 70,
      aroma: 'Vanilla',
      description: LONG_DESCRIPTION,
      shown: true,
      state: 'in' as const,
    },
  ],
}

export const RECORDS_STATES: readonly WalkState[] = [
  {
    // Twelve reasons, one of 60 characters: the phone list is open and its search shows.
    screen: 'withdrawal/reason-selector-open',
    route: WITHDRAWAL_NEW,
    steps: [{ press: STOCK_TEXT.motivo }],
    visible: 'Motivo 1',
    reads: [{ path: /^\/api\/withdrawal-reasons$/, status: 200, body: TWELVE_REASONS }],
  },
  {
    // The business has no Expense categories: the open Category list shows the empty-set line.
    screen: 'expense/category-selector-empty',
    route: EXPENSE_NEW,
    steps: [{ press: `${common('common:category')} ${EXPENSES_TEXT.pickACategory}` }],
    visible: emptyState('emptyStates:selectorNoCategories'),
    reads: [{ path: /^\/expense-categories$/, status: 200, body: [] }],
  },
  {
    // The How you paid list open over the Expense form: the form is inert beneath it. The business's default methods are Cash and Transfer.
    screen: 'expense/method-selector-open',
    route: EXPENSE_NEW,
    // The button's name is the label then the value shown, which on a new expense is the empty wording.
    steps: [{ press: `${expenses('expenses:form.paymentMethod')} ${expenses('expenses:form.paymentMethodNone')}` }],
    visible: common('common:transfer'),
  },
  {
    // A nine-digit amount typed: Save carries it in its label (`expenses:form.saveWithAmount`), and it must still fit the phone.
    screen: 'expense/amount-nine-digits',
    route: EXPENSE_NEW,
    steps: [{ fill: { label: common('common:amount'), value: '123456789' } }],
    visible: expenses('expenses:form.saveWithAmount', { amount: '$ 123.456.789' }),
  },
  {
    // A stored line on a Variety archived since: its 60-character name shows with the mark.
    screen: 'withdrawal/line-archived-variety',
    route: pathTo(WITHDRAWAL_EDIT, { id: 1 }),
    steps: [],
    visible: common('common:noLongerAvailable'),
    reads: [
      {
        path: /^\/stock\/withdrawals\/1$/,
        status: 200,
        body: {
          id: 1,
          reason_id: 200,
          reason_name: 'Motivo 1',
          date: '2026-10-02',
          note: null,
          total_quantity_by_unit: [{ unit: 'gram', quantity: 5.5 }],
          lines: [{ product_id: 9999, product_name: LONG_NAME, unit: 'gram', quantity: 5.5 }],
        },
      },
      { path: /^\/api\/withdrawal-reasons$/, status: 200, body: TWELVE_REASONS },
      { path: /^\/api\/products$/, status: 200, body: TWELVE_VARIETIES },
    ],
  },
  {
    // A Product in `unit` with 2,5 typed and left: the quantity field shows its refusal under the pill.
    screen: 'withdrawal/line-quantity-refused',
    route: WITHDRAWAL_NEW,
    steps: [
      { press: common('common:variety') },
      { press: 'Plantín' },
      { fill: { label: 'Quantity of Plantín in units', value: '2,5' } },
      { click: common('common:note') },
    ],
    visible: 'Units take whole numbers only.',
    reads: [
      { path: /^\/api\/withdrawal-reasons$/, status: 200, body: TWELVE_REASONS },
      { path: /^\/api\/products$/, status: 200, body: [{ id: 1, name: 'Plantín', archived: false, current_price: null, unit: 'unit', photo_version: null }] },
    ],
  },
  {
    // A kg, g and u line, one with a 60-character name with no space, and a three-Unit nine-digit total.
    screen: 'withdrawal/detail-long-mixed',
    offendersAs: 'RetiroDetalle',
    route: pathTo(WITHDRAWAL, { id: 1 }),
    steps: [],
    visible: STOCK_TEXT.withdrawalTotalLabel,
    reads: [{ path: /^\/stock\/withdrawals\/1$/, status: 200, body: WITHDRAWAL_LONG }],
  },
  {
    // Its delete confirmation names the same three-Unit total.
    screen: 'withdrawal/detail-long-mixed-delete',
    route: pathTo(WITHDRAWAL, { id: 1 }),
    steps: [{ click: STOCK_TEXT.borrar }],
    visible: STOCK_TEXT.antesDeBorrar,
    reads: [{ path: /^\/stock\/withdrawals\/1$/, status: 200, body: WITHDRAWAL_LONG }],
  },
  {
    // A line and a total entry whose Unit cannot be read: the shared sentence stands in for each figure.
    screen: 'withdrawal/detail-unreadable',
    offendersAs: 'RetiroDetalle',
    route: pathTo(WITHDRAWAL, { id: 1 }),
    steps: [],
    visible: STOCK_TEXT.quantityCantBeShown,
    reads: [{ path: /^\/stock\/withdrawals\/1$/, status: 200, body: WITHDRAWAL_UNREADABLE }],
  },
  {
    // Sales in three Units with nine-digit quantities: the Sold figures and the kilogram Product card
    // under every rule. The Product name is on the phone's variety card at load, so no step is needed.
    screen: 'analysis/mixed-units-long',
    offendersAs: 'Analisis',
    route: ANALYSIS,
    steps: [],
    visible: LONG_PRODUCT_NAME,
    reads: [{ path: /^\/analysis$/, status: 200, body: ANALYSIS_MIXED_LONG }],
  },
  {
    // Home's Week tab with sales in three Units: the line under the figure holds the count and the average
    // only (GH-1817). Its text is the Week's own, so it proves the click reached the tab.
    screen: 'home/mixed-units-week',
    offendersAs: 'InicioHoy',
    route: HOME,
    steps: [{ click: common('common:week') }],
    visible: '5 sales · average $ 8.400',
    reads: [{ path: /^\/panel$/, status: 200, body: PANEL_MIXED }],
  },
  {
    // The same on Home's Month tab.
    screen: 'home/mixed-units-month',
    offendersAs: 'InicioHoy',
    route: HOME,
    steps: [{ click: common('common:month') }],
    visible: '3 sales · average $ 7.667',
    reads: [{ path: /^\/panel$/, status: 200, body: PANEL_MIXED }],
  },
  {
    screen: 'stock-entry/edit-archived-variety',
    route: ENTRY_ROUTE,
    steps: [{ wait: STOCK_TEXT.editarEntrada }],
    visible: 'Variedad antigua',
    reads: [
      ARCHIVED_ENTRY_READ,
      {
        path: /^\/api\/products$/,
        query: ARCHIVED_ONLY,
        status: 200,
        body: [ANCIENT_VARIETY],
      },
    ],
  },
  {
    screen: 'stock-entry/edit-archived-variety-failed',
    route: ENTRY_ROUTE,
    steps: [{ wait: STOCK_TEXT.editarEntrada }],
    visible: common('common:genericError'),
    reads: [ARCHIVED_ENTRY_READ, { path: /^\/api\/products$/, query: ARCHIVED_ONLY, status: 500 }],
  },
  {
    screen: 'stock-entry/variety-selector-open',
    route: STOCK_ENTRY_NEW,
    steps: [{ press: common('common:variety') }],
    visible: 'Variedad 1',
    reads: [{ path: /^\/api\/products$/, status: 200, body: TWELVE_VARIETIES }],
  },
  {
    // A gram Product with 1,234 typed and left: the quantity field shows its refusal under the pill.
    screen: 'stock-entry/quantity-refused',
    route: STOCK_ENTRY_NEW,
    steps: [
      { press: common('common:variety') },
      { press: 'Plantín' },
      { fill: { label: 'Quantity of Plantín in grams', value: '1,234' } },
      { click: common('common:note') },
    ],
    visible: 'Grams allow up to 2 decimals.',
    reads: [
      { path: /^\/api\/products$/, status: 200, body: [{ id: 1, name: 'Plantín', archived: false, current_price: null, unit: 'gram', photo_version: null }] },
    ],
  },
  {
    // The sample Business has no customer types, so the form's type field is the notice.
    screen: 'ClienteNuevoSinTipos',
    route: CUSTOMER_NEW,
    steps: [],
    visible: CUSTOMERS_TEXT.typeNotice,
    reads: [{ path: /^\/api\/customer-types$/, status: 200, body: [] }],
  },
  {
    // Types are answered by a stub (the sample has none), so the select itself is walked.
    screen: 'ClienteNuevoConTipos',
    route: CUSTOMER_NEW,
    steps: [],
    visible: CUSTOMERS_TEXT.typeLabel,
    reads: [{ path: /^\/api\/customer-types$/, status: 200, body: SAMPLE_TYPES }],
  },
  {
    // Twelve types, one of 60 characters: the phone list is open and its search shows.
    screen: 'customer/type-selector-open',
    route: CUSTOMER_NEW,
    steps: [{ press: `${CUSTOMERS_TEXT.typeLabel} ${common('common:noType')}` }],
    visible: 'Tipo 1',
    reads: [{ path: /^\/api\/customer-types$/, status: 200, body: TWELVE_TYPES }],
  },
  {
    // The Phone country list open in New customer: the eight served countries and Other, with search.
    screen: 'customer/country-selector-open',
    route: CUSTOMER_NEW,
    steps: [{ press: DETECTED_COUNTRY_BUTTON }],
    visible: CUSTOMERS_TEXT.phoneCountryOther,
  },
  {
    // The Phone country Selector while GET /phone-countries is held: busy, with Save off (the walk's held pass).
    screen: 'customer/country-selector-loading',
    route: CUSTOMER_NEW,
    steps: [],
    visible: CUSTOMERS_TEXT.phoneCountryLabel,
    holds: /\/phone-countries$/,
  },
  {
    // A typed "+" locks the Selector on its country and shows the reason in words.
    screen: 'customer/country-selector-locked',
    route: CUSTOMER_NEW,
    steps: [{ fill: { label: CUSTOMERS_TEXT.phone, value: '+598 99 123 456' } }],
    visible: CUSTOMERS_TEXT.phoneCountryLockedReason,
  },
  {
    // A customer in a type, answered by a stub, so the detail page's type line is walked.
    screen: 'ClienteFichaConTipo',
    route: CUSTOMER.replace(':id', '{debtor}'),
    steps: [],
    visible: 'Wholesale',
    reads: [
      { path: /^\/api\/customer-types$/, status: 200, body: SAMPLE_TYPES },
      { path: /^\/customers\/\d+$/, status: 200, body: SAMPLE_TYPED_CUSTOMER },
      { path: /^\/customers\/\d+\/account$/, status: 200, body: { balance: 0, owing_since: null, standing: 'settled', age_days: null, still_owing: [], rows: [] } satisfies Account },
    ],
  },
  {
    // The account read alone held (the walk's held pass): the Account's loading state drawn beside the customer,
    // who is answered with no phone and no balance, since any figure on screen then reads as data-while-loading.
    // Released, the read is answered empty, so no row of the card's own listed offenders is drawn.
    screen: 'customer/account-loading',
    route: CUSTOMER.replace(':id', '{debtor}'),
    steps: [],
    visible: CUSTOMERS_TEXT.accountHeading,
    holds: /^\/customers\/\d+\/account$/,
    reads: [
      { path: /^\/customers\/\d+$/, status: 200, body: SAMPLE_TYPED_CUSTOMER },
      { path: /^\/customers\/\d+\/account$/, status: 200, body: { balance: 0, owing_since: null, standing: 'settled', age_days: null, still_owing: [], rows: [] } satisfies Account },
    ],
  },
  // The account read alone fails, so the real back end answers the customer and the Balance is walked beside the
  // notice. No `offendersAs`: ClienteFicha's listed cell is "Delete payment", not drawn without rows.
  {
    screen: 'customer/account-offline',
    route: CUSTOMER.replace(':id', '{debtor}'),
    steps: [],
    visible: common('common:offline'),
    reads: [{ path: /^\/customers\/\d+\/account$/, status: 0, offline: true }],
  },
  {
    screen: 'customer/account-error',
    route: CUSTOMER.replace(':id', '{debtor}'),
    steps: [],
    visible: common('common:genericError'),
    reads: [{ path: /^\/customers\/\d+\/account$/, status: 500 }],
  },
  {
    // The first load held (aria-busy, the segment skeleton, no figure and no empty wording), then the search answered.
    screen: 'ClientesBusqueda',
    route: CUSTOMERS,
    steps: [{ fill: SEARCH_NICO }],
    visible: 'Nico Parra',
    holds: /^\/(customers|payments\/debtors)$/,
  },
  {
    // The search typed over the list shown, its read held: only "Searching…", released to the answer after the walk's steps.
    screen: 'customer/search-held',
    route: CUSTOMERS,
    steps: [{ fill: SEARCH_NICO }],
    visible: 'Nico Parra',
    refetch: { holds: /^\/customers$/, steps: [{ fill: { label: CUSTOMERS_TEXT.searchCustomer, value: 'Nicol' } }] },
  },
  {
    // A debtor found by search keeps its debtor row (Tincho Aguirre owes in the sample).
    screen: 'customer/search-answered',
    route: CUSTOMERS,
    steps: [{ fill: { label: CUSTOMERS_TEXT.searchCustomer, value: 'Tincho' } }],
    visible: 'Tincho Aguirre',
  },
  {
    // A search nobody matches: only the no-match line.
    screen: 'customer/search-no-match',
    route: CUSTOMERS,
    steps: [{ fill: { label: CUSTOMERS_TEXT.searchCustomer, value: 'Gelato' } }],
    visible: emptyState('emptyStates:customersNoMatch', { name: 'Gelato' }),
  },
  {
    // All chosen, a search typed and answered, then cleared: back on All with the full list (Mica Solano owes nothing).
    screen: 'customer/search-cleared-to-all',
    route: CUSTOMERS,
    steps: [
      { click: common('common:customerSegmentAll') },
      { fill: SEARCH_NICO },
      { wait: 'Nico Parra' },
      { fill: { label: CUSTOMERS_TEXT.searchCustomer, value: '' } },
    ],
    visible: 'Mica Solano',
    // It ends on the Customers page with the search empty, so its placeholder is the row's own listed offender.
    offendersAs: 'Clientes',
  },
  {
    // The Owed summary card over three ordinary buckets; judged as Clientes (the page is its own).
    screen: 'customer/owed-summary',
    route: CUSTOMERS,
    steps: [],
    visible: common('common:owedSummaryTotal'),
    offendersAs: 'Clientes',
    reads: [
      {
        path: DEBTORS_PATH,
        status: 200,
        body: debtorsOf({
          total_owed: 37_000,
          buckets: { this_week: 12_000, days_8_30: 15_000, over_30: 10_000 },
          debtor_count: 3,
          sales_owing_count: 3,
          debtors: [
            owingRow(1, 'Ana Pérez', 15_000, 'days_8_30'),
            owingRow(2, 'Beto Ríos', 12_000, 'this_week'),
            owingRow(3, 'Caro Sosa', 10_000, 'over_30'),
          ],
        }),
      },
    ],
  },
  {
    // The middle bucket at $0: its legend line stays, its bar part takes no room.
    screen: 'customer/owed-summary-zero-bucket',
    route: CUSTOMERS,
    steps: [],
    visible: common('common:owedSummaryDays8to30'),
    offendersAs: 'Clientes',
    reads: [
      {
        path: DEBTORS_PATH,
        status: 200,
        body: debtorsOf({
          total_owed: 35_000,
          buckets: { this_week: 20_000, days_8_30: 0, over_30: 15_000 },
          debtor_count: 2,
          sales_owing_count: 2,
          debtors: [owingRow(1, 'Ana Pérez', 20_000, 'this_week'), owingRow(3, 'Caro Sosa', 15_000, 'over_30')],
        }),
      },
    ],
  },
  {
    // Nine-digit amounts everywhere (the total, the three buckets and the one debtor). The total label is the
    // visible text: the formatted figure shows twice (summary and debtor row), so it cannot be matched alone.
    screen: 'customer/owed-summary-nine-digits',
    route: CUSTOMERS,
    steps: [],
    visible: common('common:owedSummaryTotal'),
    offendersAs: 'Clientes',
    reads: [
      {
        path: DEBTORS_PATH,
        status: 200,
        body: debtorsOf({
          total_owed: 999_999_999,
          buckets: { this_week: 333_333_333, days_8_30: 333_333_333, over_30: 333_333_333 },
          debtor_count: 1,
          sales_owing_count: 1,
          debtors: [owingRow(1, 'Ana Pérez', 999_999_999, 'days_8_30')],
        }),
      },
    ],
  },

  {
    // Products on Catalog again after a visit to Stock: Publish catalog is the one thing the body holds.
    screen: 'products/catalog',
    route: VARIETIES,
    steps: [{ click: products('products:segment.stock') }, { click: products('products:segment.catalog') }],
    visible: products('products:publish.button'),
  },
  {
    // Held: GET /pinned-catalog, so the first load is judged as loading (the content area stays aria-busy until the
    // readiness read answers or READINESS_WAIT_MS passes), then released and judged loaded, with the line and the
    // rows together. Stubbed: that read answers can_publish false, not_tested. Frames collected: loading, loaded.
    screen: 'products/publish-not-ready',
    route: VARIETIES,
    steps: [],
    visible: products('products:publish.notReady.noBot'),
    offendersAs: 'Productos',
    reads: [{ path: PINNED_CATALOG_PATH, status: 200, body: NOT_READY_CATALOG }],
    holds: PINNED_CATALOG_PATH,
  },
  {
    // Stubbed: readiness can_publish true, the first-run checklist with nothing_qualifies false, and the publish POST
    // answered 200 (an aborted write would end on the offline line). Held: the tap's GET /pinned-catalog re-read
    // (staleTime 0), across the one click on the button. Frames collected: loaded (before the tap), released (after
    // it, shift only). The held 'Publishing…' label is not collected, so it is not measured; the success toast lives
    // 3000 ms, so it is in the released frame only when the measurement lands within that time.
    screen: 'products/publish-pending',
    route: VARIETIES,
    steps: [],
    visible: products('products:publish.button'),
    offendersAs: 'Productos',
    reads: [
      { path: PINNED_CATALOG_PATH, status: 200, body: READY_CATALOG },
      { path: FIRST_RUN_PATH, status: 200, body: checklistOf(false) },
    ],
    writes: [{ method: 'POST', path: PUBLISH_PATH, status: 200, body: PUBLISHED_CATALOG }],
    refetch: { holds: PINNED_CATALOG_PATH, steps: [{ click: products('products:publish.button') }] },
  },
  {
    // Stubbed: readiness can_publish true and the first-run checklist with nothing_qualifies true; one tap on the
    // button draws the nothing-to-offer line, and no POST is sent. Nothing is held. Frame collected: loaded, after the tap.
    screen: 'products/publish-nothing-to-offer',
    route: VARIETIES,
    steps: [{ click: products('products:publish.button') }],
    visible: products('products:publish.nothingToOffer'),
    offendersAs: 'Productos',
    reads: [
      { path: PINNED_CATALOG_PATH, status: 200, body: READY_CATALOG },
      { path: FIRST_RUN_PATH, status: 200, body: checklistOf(true) },
    ],
  },
  {
    // Products on the Stock segment: the stock actions, the summary and the foot links.
    screen: 'products/stock',
    route: VARIETIES,
    steps: [{ click: products('products:segment.stock') }],
    visible: common('common:stockEntry'),
  },
  {
    // Catalog with the field filled: three letters of a sample Product (Sir Jack), the one row left under the field.
    screen: 'products/search-filled',
    route: VARIETIES,
    steps: [{ fill: PRODUCTS_SEARCH_PREFIX }],
    visible: SAMPLE_PRODUCT,
    offendersAs: 'Productos',
  },
  {
    // Catalog with text that matches no Product: the one no-match line, Publish catalog still drawn.
    screen: 'products/search-no-match',
    route: VARIETIES,
    steps: [{ fill: PRODUCTS_SEARCH_NO_MATCH }],
    visible: emptyState('emptyStates:productsSearchNoMatch'),
    offendersAs: 'Productos',
  },
  {
    // Stock with the field filled: the summary, the actions and the foot links stay, one row left.
    screen: 'products/stock-search-filled',
    route: VARIETIES,
    steps: [{ click: products('products:segment.stock') }, { fill: PRODUCTS_SEARCH_PREFIX }],
    visible: SAMPLE_PRODUCT,
    offendersAs: 'Productos',
  },
  {
    // Stock with text that matches no Product: the one no-match line between the actions and All entries.
    screen: 'products/stock-search-no-match',
    route: VARIETIES,
    steps: [{ click: products('products:segment.stock') }, { fill: PRODUCTS_SEARCH_NO_MATCH }],
    visible: emptyState('emptyStates:productsSearchNoMatch'),
    offendersAs: 'Productos',
  },
  {
    // The screen opens on 'Owed to you': the segment control is on it and the owed block draws.
    screen: 'customers/segment-owed',
    route: CUSTOMERS,
    steps: [],
    visible: common('common:owedToYou'),
  },
  {
    // One tap on 'All': Mica, a VIP who owes nothing, is listed with her mark; 'Owed to you' never lists her.
    screen: 'customers/segment-all',
    route: CUSTOMERS,
    steps: [{ click: common('common:customerSegmentAll') }],
    visible: common('common:vip'),
  },
  {
    // Nobody owes: the debtors read answers `debtor_count` 0 (the sample always has debtors), with the
    // sample's four customers still counted under 'All'.
    screen: 'customers/nobody-owing',
    route: CUSTOMERS,
    steps: [],
    visible: emptyState('emptyStates:nobodyOwes'),
    reads: [{ path: DEBTORS_PATH, status: 200, body: NO_DEBTORS_BODY }],
  },
  {
    // The debtors read held: the segments show as a skeleton with nothing below (the walk's held pass).
    screen: 'customers/debtors-loading',
    route: CUSTOMERS,
    steps: [],
    visible: common('common:owedToYou'),
    holds: DEBTORS_PATH,
  },

  {
    screen: 'EntradasTodas',
    route: STOCK,
    steps: [],
    visible: common('common:allEntries'),
  },
  {
    // A kg Purchase with nine-digit costs: its row, cost label and confirmation read in the Product's Unit.
    screen: 'EntradasConfirmarBorradoKilogramo',
    answers: true,
    route: STOCK,
    steps: [{ click: STOCK_TEXT.borrar }],
    visible: STOCK_TEXT.antesDeBorrar,
    reads: ENTRIES_READS('kilogram'),
  },
  {
    // The same entry with a Unit the app does not know: the row and the confirmation say the quantity can't be shown.
    screen: 'EntradasConfirmarBorradoSinCantidad',
    answers: true,
    route: STOCK,
    steps: [{ click: STOCK_TEXT.borrar }],
    visible: STOCK_TEXT.antesDeBorrar,
    reads: ENTRIES_READS('stone'),
  },
  {
    screen: 'EntradaStockConfirmarCambios',
    answers: true,
    route: ENTRY_ROUTE,
    steps: [{ wait: STOCK_TEXT.editarEntrada }, { click: common('common:save') }],
    visible: STOCK_TEXT.guardasLosCambios,
  },
  {
    screen: 'EntradaStockConfirmarBorrado',
    answers: true,
    route: ENTRY_ROUTE,
    steps: [{ click: STOCK_TEXT.borrarEntrada }],
    visible: STOCK_TEXT.antesDeBorrar,
  },

  {
    screen: 'PrecioNuevoFormulario',
    route: LOW_VARIETY,
    steps: [{ click: common('common:newPrice') }],
    visible: VARIETIES_TEXT.guardaElPrecio,
  },
  {
    screen: 'PrecioConfirmarBorrado',
    answers: true,
    route: LOW_VARIETY,
    steps: [{ press: VARIETIES_TEXT.borrarEstePrecio }],
    visible: common('common:yesDelete'),
  },
  { screen: 'VariedadNuevaFormulario', route: VARIETIES, steps: [{ click: common('common:newVariety') }], visible: VARIETIES_TEXT.agregaLaVariedad },
  {
    screen: 'VariedadRenombrar',
    route: LOW_VARIETY,
    steps: [{ press: products('products:edit.title') }],
    // Its Product has stock, so the walk reads the locked form.
    visible: products('products:edit.locked'),
  },
  { screen: 'VariedadUmbral', route: LOW_VARIETY, steps: [{ press: VARIETIES_TEXT.editarAviso }], visible: VARIETIES_TEXT.guardaElAviso },

  {
    // The Product page's "In the catalog" ends with the whole description; only the read is stubbed.
    screen: 'product/description-long',
    offendersAs: 'VariedadDetalle',
    route: pathTo(VARIETY, { id: DESCRIBED_PRODUCT_ID }),
    steps: [],
    // The walk matches a whole text node, with its whitespace collapsed.
    visible: LONG_DESCRIPTION.replace(/\s+/g, ' '),
    reads: [{ path: /^\/catalog$/, status: 200, body: DESCRIBED_CATALOG }],
  },
  {
    screen: 'CatalogoAtributos',
    route: LOW_VARIETY,
    steps: [{ press: VARIETIES_TEXT.editarCatalogo }],
    visible: VARIETIES_TEXT.guardaElCatalogo,
  },
  {
    screen: 'CatalogoEditado',
    route: CATALOG,
    steps: EDIT_THE_CATALOG_MESSAGE,
    visible: products('products:catalogEdit.backToTheOriginal'),
    offendersAs: 'Catalogo',
  },
  {
    screen: 'CatalogoDescartar',
    answers: true,
    route: CATALOG,
    steps: [...EDIT_THE_CATALOG_MESSAGE, { click: CATALOG_TEXT.editarEncabezadoYPie }],
    visible: products('products:catalogEdit.discardTheMessage'),
  },

  {
    screen: 'GastoDesdeGastos',
    route: EXPENSES,
    steps: [{ activate: common('common:addExpense') }],
    visible: expenses('expenses:form.save'),
  },
  {
    screen: 'GastoEditar',
    route: EXPENSES,
    steps: [{ activate: 'Bolsitas zip' }],
    visible: 'Edit expense',
  },
  {
    screen: 'GastoConfirmarBorrado',
    answers: true,
    route: EXPENSES,
    steps: [{ activate: 'Bolsitas zip' }, { activate: 'Delete expense' }],
    visible: 'Delete the expense?',
  },

  {
    screen: 'ConfiguracionCategoriaNueva',
    route: EXPENSE_CATEGORIES,
    steps: [{ click: common('common:category') }],
    visible: SETTINGS_TEXT.newCategory,
  },
  {
    screen: 'ConfiguracionCategoriaRenombrar',
    route: EXPENSE_CATEGORIES,
    steps: [{ click: 'Rename' }],
    visible: common('common:save'),
  },
  {
    screen: 'ConfiguracionCategoriaConfirmarBorrado',
    answers: true,
    route: EXPENSE_CATEGORIES,
    steps: [{ click: 'Delete' }],
    visible: 'Delete the category?',
  },
  {
    screen: 'ConfiguracionMonedaSimboloInvalido',
    route: SETTINGS_CURRENCY,
    steps: [{ click: common('common:save') }],
    visible: refusal({ key: REFUSAL_KEY['money_format.symbol_invalid'] }),
    writes: [{ method: 'PUT', path: /^\/api\/money-format$/, status: 422, body: { code: 'money_format.symbol_invalid', field: 'symbol' } }],
  },
  {
    screen: 'ConfiguracionMonedaNoBajar',
    route: SETTINGS_CURRENCY,
    steps: [{ click: common('common:save') }],
    visible: refusal({ key: REFUSAL_KEY['money_format.decimals_below_recorded'] }),
    writes: [{ method: 'PUT', path: /^\/api\/money-format$/, status: 409, body: { code: 'money_format.decimals_below_recorded' } }],
  },
  {
    screen: 'ConfiguracionMotivos',
    route: SETTINGS_WITHDRAWAL_REASONS,
    steps: [],
    visible: SETTINGS_TEXT.addWithdrawalReason,
  },
  {
    screen: 'ConfiguracionMotivoNuevo',
    route: SETTINGS_WITHDRAWAL_REASONS,
    steps: [{ click: SETTINGS_TEXT.addWithdrawalReason }],
    visible: common('common:save'),
  },
  {
    screen: 'ConfiguracionMotivoRenombrar',
    route: SETTINGS_WITHDRAWAL_REASONS,
    steps: [{ click: SETTINGS_TEXT.rename }],
    visible: SETTINGS_TEXT.renameReasonTitle,
  },
  {
    screen: 'ConfiguracionMotivoConfirmarBorrado',
    answers: true,
    route: SETTINGS_WITHDRAWAL_REASONS,
    steps: [{ click: SETTINGS_TEXT.delete }],
    visible: common('common:cancel'),
  },
  {
    screen: 'ConfiguracionTipoClienteNuevo',
    route: SETTINGS_CUSTOMER_TYPES,
    steps: [{ click: '+ Customer type' }],
    visible: 'New customer type',
  },
  {
    screen: 'ConfiguracionTipoClienteEnUso',
    route: SETTINGS_CUSTOMER_TYPES,
    steps: [{ click: 'Delete Regulars' }],
    visible: '3 customers are in this type. Move them to another type first.',
    reads: [
      {
        path: /^\/api\/customer-types$/,
        status: 200,
        body: [{ id: 1, name: 'Regulars', icon: 'circle', is_vip: false }],
      },
    ],
    writes: [
      { method: 'DELETE', path: /^\/api\/customer-types\/\d+$/, status: 409, body: { code: 'customer_type.in_use', count: 3 } },
    ],
  },
  {
    screen: 'ConfiguracionTipoClienteLista',
    route: SETTINGS_CUSTOMER_TYPES,
    steps: [],
    visible: 'Customer types',
  },
  {
    screen: 'ConfiguracionPagosGrupo',
    route: SETTINGS_PAYMENTS,
    steps: [],
    visible: 'Payment methods',
    reads: [PAYMENT_METHODS_READ],
  },
  {
    screen: 'ConfiguracionMediosPagoLista',
    route: SETTINGS_PAYMENT_METHODS,
    steps: [],
    visible: 'Add method',
    reads: [PAYMENT_METHODS_READ],
  },
  {
    screen: 'ConfiguracionMediosPagoNuevo',
    route: SETTINGS_PAYMENT_METHODS,
    steps: [{ click: 'Add method' }],
    visible: 'New payment method',
    reads: [PAYMENT_METHODS_READ],
  },
  {
    screen: 'ConfiguracionMediosPagoEditar',
    route: SETTINGS_PAYMENT_METHODS,
    steps: [{ press: 'Edit Cash' }],
    visible: 'Past payments will show the new name.',
    reads: [PAYMENT_METHODS_READ],
  },
  {
    screen: 'ConfiguracionMediosPagoNombreRepetido',
    route: SETTINGS_PAYMENT_METHODS,
    steps: [{ click: 'Add method' }, { fill: { label: 'Name', value: 'Cash' } }, { click: 'Save' }],
    visible: 'You already have a method with that name.',
    reads: [PAYMENT_METHODS_READ],
    writes: [{ method: 'POST', path: /^\/api\/payment-methods$/, status: 409, body: { code: 'payment_method.name_taken' } }],
  },
  {
    screen: 'ConfiguracionMediosPagoConfirmarArchivar',
    answers: true,
    route: SETTINGS_PAYMENT_METHODS,
    steps: [{ press: 'Archive Cash' }],
    visible: 'Keep it',
    reads: [PAYMENT_METHODS_READ],
  },
  {
    screen: 'ConfiguracionMediosPagoConfirmarBorrado',
    answers: true,
    route: SETTINGS_PAYMENT_METHODS,
    steps: [{ press: 'Delete Transfer' }],
    visible: 'Keep it',
    reads: [PAYMENT_METHODS_READ],
  },
  {
    screen: 'ConfiguracionMediosPagoUltimo',
    route: SETTINGS_PAYMENT_METHODS,
    steps: [{ press: 'Archive Cash' }, { press: 'Archive' }],
    visible: 'You need at least one payment method. Add another one first.',
    reads: [{ path: /^\/api\/payment-methods$/, status: 200, body: [PAYMENT_METHODS_BODY[0]] }],
    writes: [
      { method: 'POST', path: /^\/api\/payment-methods\/\d+\/archive$/, status: 409, body: { code: 'payment_method.last_offered' } },
    ],
  },
  {
    screen: 'ConfiguracionMediosPagoArchivados',
    route: SETTINGS_PAYMENT_METHODS_ARCHIVED,
    steps: [],
    visible: 'Restore Wallet app',
    reads: [
      {
        path: /^\/api\/payment-methods\/archived$/,
        status: 200,
        body: [{ id: 3, name: 'Wallet app', icon: 'wallet', position: 3, in_use: true }],
      },
    ],
  },
  {
    screen: 'ConfiguracionMediosPagoArchivadosVacio',
    route: SETTINGS_PAYMENT_METHODS_ARCHIVED,
    steps: [],
    visible: 'No archived payment methods.',
    reads: [{ path: /^\/api\/payment-methods\/archived$/, status: 200, body: [] }],
  },
  {
    screen: 'ConfiguracionContrasena',
    route: SETTINGS_ACCOUNT,
    steps: [{ click: common('common:changePassword') }],
    visible: auth('auth:currentPassword'),
  },
  {
    screen: 'ConfiguracionCuentaCerrarSesionError',
    route: SETTINGS_ACCOUNT,
    steps: [{ click: SETTINGS_TEXT.signOut }],
    visible: common('common:genericError'),
    offendersAs: 'ConfiguracionCuenta',
    writes: [{ method: 'POST', path: /^\/auth\/logout$/, status: 500 }],
  },
  {
    screen: 'ConfiguracionTarjeta',
    route: SETTINGS,
    steps: [],
    visible: settings('settings:card.users', { count: SAMPLE_USER_COUNT }),
  },
  CARD_WITHOUT_COUNT_STATE,
  {
    screen: 'settings/search-matches',
    route: SETTINGS,
    holds: /^\/business$/,
    steps: [SEARCH_FILL_MATCHES],
    visible: SETTINGS_SEARCH_COUNT_TEXT,
  },
  {
    screen: 'ConfiguracionBusquedaNada',
    route: SETTINGS,
    steps: [{ fill: { label: settings('settings:search.label'), value: SETTINGS_SEARCH_NO_MATCH_WORD } }],
    visible: emptyState('emptyStates:settingsNoMatch'),
  },
]
