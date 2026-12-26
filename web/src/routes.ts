import type { CopyKey } from './i18n/resources.generated.ts'
/**
 * The route registry: the one place the front writes a path, and the one place that says
 * what kind of screen each path is. No other file in `web/src` or `web/e2e` carries a route
 * literal (a source scan in `routes.test.ts` fails if one does).
 *
 * Pure data and functions, with no import of any screen: the e2e specs import it too, and
 * they type-check under the node project, which has no JSX. `router.tsx` binds each declared
 * screen to its element (`bind`) and each public page through `outside`.
 *
 * Every screen under `Shell` is declared once with `screen()` and is exactly one `kind` per viewport (the
 * Onboarding's forms too, though `OnboardingLayout` draws them instead of `Shell`):
 *   - `root`: a place of its own (the bar or the rail marks it); shows the bar and "+ Nueva venta".
 *   - `card`: a detail; shows the bar and "+ Nueva venta", plus a "‹ parent" arrow.
 *   - `form`: a form or sheet; shows neither, and closes with "Cerrar".
 * Every route outside `Shell` (the public pages and the catch-all) is declared with
 * `outside()`; a route is one or the other, never both, never neither.
 *
 * `kindOf`, `parentOf` and `placeOf` take the viewport because Gastos is a card under Análisis
 * on the phone and a root on a computer (`card-on-phone`, which has no computer parent). A card
 * or form has no place of its own: `placeOf` walks its parent chain until a screen that
 * declares one, so the mark never depends on history, a reload or how the screen was opened.
 */

export type Viewport = 'phone' | 'computer'

/** Which kind of screen a route is; the chrome follows from it and from nothing else. */
export type Kind = 'root' | 'card' | 'form'

/** What the bottom bar can mark. */
export type BarPlace = 'home' | 'sales' | 'customers' | 'varieties'

/** What the side rail can mark: the bar's places, Gastos, Análisis and the Settings gear. */
export type RailPlace = BarPlace | 'expenses' | 'analysis' | 'settings'

/** The two options of the phone's Home | Analysis segment (`HomeViewSwitch`). */
export type Segment = 'home' | 'analysis'

export interface Place {
  /** The bar's mark; every screen marks one tab (Configuración and what is below it mark Inicio, its phone parent). */
  bar: BarPlace
  rail: RailPlace
  /** The option of the Home | Analysis segment this screen is; set only on `home` and `analysis`. */
  segment?: Segment
}

export type ScreenId =
  | 'home'
  | 'sales'
  | 'sale-new'
  | 'sale'
  | 'customers'
  | 'customer-new'
  | 'customer'
  | 'customer-edit'
  | 'customer-payment'
  | 'varieties'
  | 'variety'
  | 'variety-new'
  | 'variety-prices'
  | 'variety-price-new'
  | 'variety-entries'
  | 'catalog'
  | 'stock'
  | 'stock-entry-new'
  | 'stock-entry'
  | 'varieties-archived'
  | 'withdrawal-new'
  | 'withdrawal'
  | 'withdrawal-edit'
  | 'expenses'
  | 'expense-new'
  | 'analysis'
  | 'settings'
  | 'settings-business'
  | 'settings-users'
  | 'settings-prices'
  | 'settings-payments'
  | 'settings-payment-methods'
  | 'settings-payment-methods-archived'
  | 'settings-customer-types'
  | 'settings-integrations'
  | 'settings-catalog-message'
  | 'settings-expense-categories'
  | 'settings-withdrawal-reasons'
  | 'settings-currency'
  | 'settings-appearance'
  | 'settings-account'
  | 'onboarding'
  | 'onboarding-variety'
  | 'onboarding-stock'
  | 'onboarding-catalog-message'
  | 'onboarding-bot'
  | 'onboarding-partner'
  | 'onboarding-categories'
  | 'onboarding-done'

/** A screen's parent: one id, or one per viewport. */
export type Parent = ScreenId | { phone: ScreenId; computer: ScreenId }

// Paths. A `:name` segment is a parameter; `pathTo` fills it.
export const HOME = '/'
export const LOGIN = '/login'
export const INVITATION = '/invitation/:token'
export const RESET = '/reset/:token'
export const CATCH_ALL = '*'

export const SALES = '/sales'
export const SALE_NEW = '/sales/new'
export const SALE = '/sales/:id'

export const CUSTOMERS = '/customers'
export const CUSTOMER_NEW = '/customers/new'
export const CUSTOMER = '/customers/:id'
export const CUSTOMER_EDIT = '/customers/:id/edit'
export const CUSTOMER_PAYMENT = '/customers/:id/payment'

export const VARIETIES = '/varieties'
export const VARIETY_NEW = '/varieties/new'
export const ARCHIVED_VARIETIES = '/varieties/archived'
export const VARIETY = '/varieties/:id'
export const VARIETY_PRICES = '/varieties/:id/prices'
export const VARIETY_PRICE_NEW = '/varieties/:id/prices/new'
export const VARIETY_ENTRIES = '/varieties/:id/entries'
export const CATALOG = '/varieties/catalog'

export const STOCK = '/varieties/entries'
export const STOCK_ENTRY_NEW = '/varieties/entries/new'
export const STOCK_ENTRY = '/varieties/entries/:id'

/** The anchor of a variety's "En el catálogo" section: the catalog screen links to it and
 * the variety's page honours it. Not a path. */
export const CATALOG_SECTION_ID = 'en-el-catalogo'

export const WITHDRAWAL_NEW = '/withdrawals/new'
export const WITHDRAWAL = '/withdrawals/:id'
export const WITHDRAWAL_EDIT = '/withdrawals/:id/edit'

/** The withdrawal form with `varietyId` already chosen on its first line. */
export function withdrawalNewFor(varietyId: number | string): string {
  return `${WITHDRAWAL_NEW}?variety=${encodeURIComponent(String(varietyId))}`
}

export const EXPENSES = '/expenses'
export const EXPENSE_NEW = '/expenses/new'
export const ANALYSIS = '/analysis'

export const SETTINGS = '/settings'
export const SETTINGS_BUSINESS = '/settings/business'
export const SETTINGS_USERS = '/settings/users'
export const SETTINGS_PRICES = '/settings/prices'
export const SETTINGS_CUSTOMER_TYPES = '/settings/prices/customer-types'
/** Settings → Payments and expenses (Decision 21) → Payment methods → Archived. */
export const SETTINGS_PAYMENTS = '/settings/payments'
export const SETTINGS_PAYMENT_METHODS = '/settings/payments/methods'
export const SETTINGS_PAYMENT_METHODS_ARCHIVED = '/settings/payments/methods/archived'
export const SETTINGS_INTEGRATIONS = '/settings/integrations'
export const SETTINGS_CATALOG_MESSAGE = '/settings/catalog-message'
export const EXPENSE_CATEGORIES = '/settings/expense-categories'
export const SETTINGS_CURRENCY = '/settings/currency'
export const SETTINGS_WITHDRAWAL_REASONS = '/settings/withdrawal-reasons'
export const SETTINGS_APPEARANCE = '/settings/appearance'
export const SETTINGS_ACCOUNT = '/settings/account'

/** The Onboarding (docs/product/onboarding.md): `/onboarding` resolves to the resume step,
 * each step has its own path, and "Listo" is `/onboarding/done`. The API's own segment is
 * `onboarding-progress`, so none of these is a shared route. */
export const ONBOARDING = '/onboarding'
export const ONBOARDING_VARIETY = '/onboarding/variety'
export const ONBOARDING_STOCK = '/onboarding/stock'
export const ONBOARDING_CATALOG_MESSAGE = '/onboarding/catalog-message'
export const ONBOARDING_BOT = '/onboarding/bot'
export const ONBOARDING_PARTNER = '/onboarding/partner'
export const ONBOARDING_CATEGORIES = '/onboarding/categories'
export const ONBOARDING_DONE = '/onboarding/done'

/** Fills a template's `:name` segments: `pathTo(SALE, { id: 7 })` is `/ventas/7`. */
export function pathTo(template: string, params: Readonly<Record<string, string | number>> = {}): string {
  return template.replace(/:([A-Za-z]+)/g, (_match, name: string) => {
    const value = params[name]
    if (value === undefined) throw new Error(`pathTo: ${template} needs ${name}`)
    return encodeURIComponent(String(value))
  })
}

/** The screen Record payment was opened from, which is what sits behind it (ADR-0044). */
export type PaymentUnderneath = 'home' | 'customers' | 'card'

const PAYMENT_UNDERNEATH: readonly PaymentUnderneath[] = ['home', 'customers', 'card']

function isPaymentUnderneath(value: unknown): value is PaymentUnderneath {
  return PAYMENT_UNDERNEATH.some((known) => known === value)
}

/**
 * The only reader of `location.state.underneath`. Anything outside the closed set (an
 * unknown name, a direct link, a reload with no state) gives the customer's card.
 */
export function readPaymentUnderneath(state: unknown): PaymentUnderneath {
  if (typeof state === 'object' && state !== null && 'underneath' in state && isPaymentUnderneath(state.underneath)) {
    return state.underneath
  }
  return 'card'
}

/** Whether the history state carries the screen Record payment was opened over (`paymentLink`
 * wrote it): the signal that the route opens over a screen instead of replacing it. */
export function hasPaymentUnderneath(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'underneath' in state && isPaymentUnderneath(state.underneath)
}

/**
 * The link to Record payment for a customer, from the screen it is opened from: the only
 * writer of `underneath`, a closed screen name, never a record (§9). It leaves nothing in
 * memory: the return-of-place hand-off is written by a save alone (`CobroRoute`).
 */
export function paymentLink(
  customerId: number | string,
  underneath: PaymentUnderneath,
): { to: string; state: { underneath: PaymentUnderneath } } {
  return { to: pathTo(CUSTOMER_PAYMENT, { id: customerId }), state: { underneath } }
}

/** The path as a route-table segment (`'/sales'` → `'sales'`). */
export function relative(path: string): string {
  return path.replace(/^\//, '')
}

interface ScreenBase {
  id: ScreenId
  path: string
  /** The key of the word "‹ <title>" shows when this screen is somebody's parent. */
  titleKey: CopyKey
  /** Which pane a two-pane screen fills; inert until the area issues build the panes. */
  pane?: 'list' | 'detail'
  /**
   * Marks a card whose parent's word depends on the record shown (a variety's name). Such a
   * leaf draws its back only from an override the screen declared for this very record
   * (`useBackParent`), and nothing until then. The hook also accepts a Sale, which is not marked:
   * its back shows its parent until the screen declares a word (`BackTitledScreen`).
   */
  backLabel?: 'record'
  /** The route is a modal on a computer: the shell draws no side rail behind its scrim. The
   * only thing that hides the rail; it is never inferred from `pane` or `kind`. */
  modalOnComputer?: true
  /** The route is drawn by one `Sheet` over its parent on a phone (ADR-0062): the page under it
   * keeps its place when it opens (navigation.md criterion 23). `scrollPlan.ts` reads it. */
  sheetOnPhone?: true
  /** The card draws its back itself, first in its own title row (`BackArrow look="round"`,
   * ADR 20261125), so the shell draws none. The only thing that turns the shell's back off;
   * only `expenses` sets it. */
  backInTitleRow?: true
}

/**
 * The declared kind is read only through `kindOf`: Gastos is a card on the phone (its parent is
 * Análisis) and a root on a computer (the rail opens it), which one `kind` cannot say.
 */
export type Screen =
  | (ScreenBase & { declaredKind: 'root'; place: Place; parent?: undefined })
  | (ScreenBase & { declaredKind: 'card'; parent: Parent; place?: Place })
  | (ScreenBase & { declaredKind: 'form'; parent: Parent; place?: undefined })
  | (ScreenBase & { declaredKind: 'card-on-phone'; place: Place; parent: { phone: ScreenId } })

/** The kind of a screen on a viewport: the only reader of `declaredKind`. */
export function kindOf(entry: Screen, viewport: Viewport): Kind {
  if (entry.declaredKind === 'card-on-phone') return viewport === 'phone' ? 'card' : 'root'
  return entry.declaredKind
}

/** Declares a screen under `Shell`. Returns it as given: the type is the check. */
export function screen<S extends Screen>(declaration: S): S {
  return declaration
}

export interface Outside {
  path: string
}

/** Declares a route outside `Shell`: a public page or the catch-all. */
export function outside<O extends Outside>(declaration: O): O {
  return declaration
}

export const SCREENS = [
  screen({ id: 'home', path: HOME, declaredKind: 'root', titleKey: 'common:home', place: { bar: 'home', rail: 'home', segment: 'home' } }),

  screen({ id: 'sales', path: SALES, declaredKind: 'root', titleKey: 'common:sales', place: { bar: 'sales', rail: 'sales' } }),
  screen({ id: 'sale-new', path: SALE_NEW, declaredKind: 'form', titleKey: 'common:newSale', parent: 'sales' }),
  screen({ id: 'sale', path: SALE, declaredKind: 'card', titleKey: 'shell:sale', parent: 'sales' }),

  screen({
    id: 'customers',
    path: CUSTOMERS,
    declaredKind: 'root',
    titleKey: 'common:customers',
    pane: 'list',
    place: { bar: 'customers', rail: 'customers' },
  }),
  screen({ id: 'customer-new', path: CUSTOMER_NEW, declaredKind: 'form', titleKey: 'common:newCustomer', parent: 'customers', sheetOnPhone: true }),
  screen({ id: 'customer', path: CUSTOMER, declaredKind: 'card', titleKey: 'shell:customer', pane: 'detail', parent: 'customers' }),
  screen({ id: 'customer-edit', path: CUSTOMER_EDIT, declaredKind: 'form', titleKey: 'common:editCustomer', parent: 'customer', sheetOnPhone: true }),
  screen({
    id: 'customer-payment',
    path: CUSTOMER_PAYMENT,
    declaredKind: 'form',
    titleKey: 'common:recordPayment',
    parent: 'customers',
    modalOnComputer: true,
  }),

  screen({
    id: 'varieties',
    path: VARIETIES,
    declaredKind: 'root',
    titleKey: 'common:varieties',
    pane: 'list',
    place: { bar: 'varieties', rail: 'varieties' },
  }),
  screen({ id: 'variety', path: VARIETY, declaredKind: 'card', titleKey: 'common:variety', pane: 'detail', parent: 'varieties', backLabel: 'record' }),
  screen({ id: 'variety-new', path: VARIETY_NEW, declaredKind: 'form', titleKey: 'common:newVariety', parent: 'varieties', sheetOnPhone: true }),
  screen({ id: 'variety-prices', path: VARIETY_PRICES, declaredKind: 'card', titleKey: 'common:prices', parent: 'variety', backLabel: 'record' }),
  screen({ id: 'variety-price-new', path: VARIETY_PRICE_NEW, declaredKind: 'form', titleKey: 'common:newPrice', parent: 'variety', modalOnComputer: true, sheetOnPhone: true }),
  screen({ id: 'variety-entries', path: VARIETY_ENTRIES, declaredKind: 'card', titleKey: 'common:entries', parent: 'variety', backLabel: 'record' }),
  screen({ id: 'catalog', path: CATALOG, declaredKind: 'card', titleKey: 'common:catalog', parent: 'varieties' }),
  screen({ id: 'stock', path: STOCK, declaredKind: 'card', titleKey: 'common:allEntries', parent: 'varieties' }),
  screen({ id: 'stock-entry-new', path: STOCK_ENTRY_NEW, declaredKind: 'form', titleKey: 'common:stockEntry', parent: 'varieties', sheetOnPhone: true }),
  screen({ id: 'stock-entry', path: STOCK_ENTRY, declaredKind: 'form', titleKey: 'common:stockEntry', parent: 'stock', sheetOnPhone: true }),
  screen({
    id: 'varieties-archived',
    path: ARCHIVED_VARIETIES,
    declaredKind: 'card',
    titleKey: 'common:archived',
    pane: 'list',
    parent: 'varieties',
  }),
  screen({ id: 'withdrawal-new', path: WITHDRAWAL_NEW, declaredKind: 'form', titleKey: 'common:takeFromStock', parent: 'varieties', sheetOnPhone: true }),
  screen({ id: 'withdrawal', path: WITHDRAWAL, declaredKind: 'card', titleKey: 'common:withdrawal', parent: 'varieties' }),
  screen({ id: 'withdrawal-edit', path: WITHDRAWAL_EDIT, declaredKind: 'form', titleKey: 'common:takeFromStock', parent: 'withdrawal', sheetOnPhone: true }),

  screen({
    id: 'expenses',
    path: EXPENSES,
    declaredKind: 'card-on-phone',
    titleKey: 'common:expenses',
    parent: { phone: 'analysis' },
    place: { bar: 'home', rail: 'expenses' },
    backInTitleRow: true,
  }),
  screen({ id: 'expense-new', path: EXPENSE_NEW, declaredKind: 'form', titleKey: 'shell:newExpense', parent: 'expenses', sheetOnPhone: true }),
  screen({
    id: 'analysis',
    path: ANALYSIS,
    declaredKind: 'root',
    titleKey: 'common:analysis',
    place: { bar: 'home', rail: 'analysis', segment: 'analysis' },
  }),

  screen({
    id: 'settings',
    path: SETTINGS,
    declaredKind: 'card',
    titleKey: 'common:settings',
    parent: 'home',
    place: { bar: 'home', rail: 'settings' },
  }),
  screen({ id: 'settings-business', path: SETTINGS_BUSINESS, declaredKind: 'form', titleKey: 'common:business', parent: 'settings' }),
  screen({ id: 'settings-users', path: SETTINGS_USERS, declaredKind: 'form', titleKey: 'common:users', parent: 'settings' }),
  screen({ id: 'settings-prices', path: SETTINGS_PRICES, declaredKind: 'form', titleKey: 'common:prices', parent: 'settings' }),
  screen({
    id: 'settings-customer-types',
    path: SETTINGS_CUSTOMER_TYPES,
    declaredKind: 'form',
    titleKey: 'customerTypes:title',
    parent: 'settings',
  }),
  screen({
    id: 'settings-payments',
    path: SETTINGS_PAYMENTS,
    declaredKind: 'form',
    titleKey: 'paymentMethods:group.title',
    parent: 'settings',
  }),
  screen({
    id: 'settings-payment-methods',
    path: SETTINGS_PAYMENT_METHODS,
    declaredKind: 'card',
    titleKey: 'paymentMethods:title',
    parent: 'settings-payments',
  }),
  screen({
    id: 'settings-payment-methods-archived',
    path: SETTINGS_PAYMENT_METHODS_ARCHIVED,
    declaredKind: 'form',
    titleKey: 'paymentMethods:archived.title',
    parent: 'settings-payment-methods',
  }),
  screen({
    id: 'settings-integrations',
    path: SETTINGS_INTEGRATIONS,
    declaredKind: 'form',
    titleKey: 'shell:integrations',
    parent: 'settings',
  }),
  screen({
    id: 'settings-catalog-message',
    path: SETTINGS_CATALOG_MESSAGE,
    declaredKind: 'form',
    titleKey: 'common:catalogMessage',
    parent: 'settings',
  }),
  screen({
    id: 'settings-expense-categories',
    path: EXPENSE_CATEGORIES,
    declaredKind: 'form',
    titleKey: 'common:expenseCategories',
    parent: 'settings-payments',
  }),
  screen({
    id: 'settings-currency',
    path: SETTINGS_CURRENCY,
    declaredKind: 'form',
    titleKey: 'common:currencyAndDecimals',
    parent: 'settings',
  }),
  screen({
    id: 'settings-withdrawal-reasons',
    path: SETTINGS_WITHDRAWAL_REASONS,
    declaredKind: 'form',
    titleKey: 'common:withdrawalReasons',
    parent: 'settings',
  }),
  screen({
    id: 'settings-appearance',
    path: SETTINGS_APPEARANCE,
    declaredKind: 'form',
    titleKey: 'common:appearance',
    parent: 'settings',
  }),
  screen({ id: 'settings-account', path: SETTINGS_ACCOUNT, declaredKind: 'form', titleKey: 'common:yourAccount', parent: 'settings' }),

  // The Onboarding's steps and "Listo" are forms whose parent is Inicio: "Cerrar" and back
  // with no history land there. `router.tsx` draws them in `OnboardingLayout`, the
  // Onboarding's own frame (one centred column, no bar, no rail), not in `Shell`.
  screen({ id: 'onboarding', path: ONBOARDING, declaredKind: 'form', titleKey: 'shell:gettingStarted', parent: 'home' }),
  screen({ id: 'onboarding-variety', path: ONBOARDING_VARIETY, declaredKind: 'form', titleKey: 'common:varietyWithPrice', parent: 'home' }),
  screen({ id: 'onboarding-stock', path: ONBOARDING_STOCK, declaredKind: 'form', titleKey: 'common:initialStock', parent: 'home' }),
  screen({
    id: 'onboarding-catalog-message',
    path: ONBOARDING_CATALOG_MESSAGE,
    declaredKind: 'form',
    titleKey: 'common:catalogMessage',
    parent: 'home',
  }),
  screen({ id: 'onboarding-bot', path: ONBOARDING_BOT, declaredKind: 'form', titleKey: 'common:telegramBot', parent: 'home' }),
  screen({ id: 'onboarding-partner', path: ONBOARDING_PARTNER, declaredKind: 'form', titleKey: 'common:partner', parent: 'home' }),
  screen({
    id: 'onboarding-categories',
    path: ONBOARDING_CATEGORIES,
    declaredKind: 'form',
    titleKey: 'common:expenseCategories',
    parent: 'home',
  }),
  screen({ id: 'onboarding-done', path: ONBOARDING_DONE, declaredKind: 'form', titleKey: 'common:done', parent: 'home' }),
] as const satisfies readonly Screen[]

/** The ids marked `backLabel: 'record'`; `useBackParent` accepts these and `sale`, by type
 * (`BackTitledScreen`). */
export type RecordLabelledScreen = Extract<(typeof SCREENS)[number], { backLabel: 'record' }>['id']

/** The Onboarding's screens: drawn by `OnboardingLayout`, outside `Shell` (onboarding.md). */
export const ONBOARDING_SCREENS: ReadonlySet<ScreenId> = new Set<ScreenId>([
  'onboarding',
  'onboarding-variety',
  'onboarding-stock',
  'onboarding-catalog-message',
  'onboarding-bot',
  'onboarding-partner',
  'onboarding-categories',
  'onboarding-done',
])

/** The public pages and the catch-all: every route outside `Shell`. No front code redirects a
 * retired address: it falls to the catch-all like any unknown one (glossary, Retired address). */
export const OUTSIDE: readonly Outside[] = [
  outside({ path: LOGIN }),
  outside({ path: INVITATION }),
  outside({ path: RESET }),
  outside({ path: CATCH_ALL }),
]

/** The registry entry of one screen. A missing id is a bug in the declaration, so it throws. */
export function screenOf(id: ScreenId): Screen {
  const found = SCREENS.find((candidate) => candidate.id === id)
  if (found === undefined) throw new Error(`routes: no screen declared as ${id}`)
  return found
}

/** The screen that is one option of the Home | Analysis segment: the link's target comes from here. */
export function screenOfSegment(segment: Segment): Screen {
  const declared: readonly Screen[] = SCREENS
  const found = declared.find((candidate) => candidate.place?.segment === segment)
  if (found === undefined) throw new Error(`routes: no screen declared as the ${segment} segment`)
  return found
}

function parentIdOf(entry: Screen, viewport: Viewport): ScreenId | undefined {
  const { parent } = entry
  if (parent === undefined) return undefined
  if (typeof parent === 'string') return parent
  if ('computer' in parent) return parent[viewport]
  return viewport === 'phone' ? parent.phone : undefined
}

export interface ParentRef {
  id: ScreenId
  /** The parent's path template; `pathTo` fills it when the parent has parameters. */
  path: string
  /** The key of the "‹ <title>" label; the component resolves it on every render. */
  titleKey: CopyKey
}

/** The screen's fixed parent: the "‹ parent" label and the back fallback, from one result. */
export function parentOf(id: ScreenId, viewport: Viewport): ParentRef | undefined {
  const parentId = parentIdOf(screenOf(id), viewport)
  if (parentId === undefined) return undefined
  const parent = screenOf(parentId)
  return { id: parent.id, path: parent.path, titleKey: parent.titleKey }
}

/**
 * The screens whose back arrow names where the seller came from when that is not their registry
 * parent: the phone Settings home sets `enteredFrom: 'settings'` on every row and shortcut, so
 * Payment methods and Expense categories, opened from it, return to Settings.
 * Only a link carrying that state triggers it, so the computer's back labels do not change. It
 * holds on both viewports, so it takes no viewport.
 */
export const ENTRY_PARENTS = {
  'settings-payment-methods': 'settings',
  'settings-expense-categories': 'settings',
} as const satisfies Partial<Record<ScreenId, ScreenId>>

/**
 * The entry parent of `id` when the entry came from it (`enteredFrom` is read from the location's
 * state and is untrusted), otherwise `undefined`: the one place that decides it.
 */
export function entryParentOf(id: ScreenId, enteredFrom: unknown): ScreenId | undefined {
  const table: Partial<Record<ScreenId, ScreenId>> = ENTRY_PARENTS
  const parent = table[id]
  return parent !== undefined && enteredFrom === parent ? parent : undefined
}

/** The bar's and the rail's mark for the screen: its own, else its nearest ancestor's. */
export function placeOf(id: ScreenId, viewport: Viewport): Place {
  const seen = new Set<ScreenId>()
  let entry: Screen | undefined = screenOf(id)
  while (entry !== undefined) {
    if (entry.place !== undefined) return entry.place
    if (seen.has(entry.id)) throw new Error(`routes: ${id} has a parent cycle`)
    seen.add(entry.id)
    const parentId = parentIdOf(entry, viewport)
    entry = parentId === undefined ? undefined : screenOf(parentId)
  }
  throw new Error(`routes: ${id} has no place in its parent chain`)
}

/** Whether `value` names a declared screen; a route's `handle.screen` is checked with it. */
export function isScreenId(value: unknown): value is ScreenId {
  return SCREENS.some((candidate) => candidate.id === value)
}

function matchesTemplate(path: string, template: string): boolean {
  const have = path.split('/')
  const want = template.split('/')
  return (
    have.length === want.length &&
    want.every((segment, index) => (segment.startsWith(':') ? have[index] !== '' : segment === have[index]))
  )
}

/**
 * The declared screen a pathname is, or `undefined` for a pathname outside the table. A static
 * path wins over a parameterised one (`/customers/new` is the form, not a customer's card).
 */
export function screenAtPath(pathname: string): Screen | undefined {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  let best: Screen | undefined
  let bestParams = Number.POSITIVE_INFINITY
  for (const candidate of SCREENS) {
    if (!matchesTemplate(path, candidate.path)) continue
    const params = candidate.path.split('/').filter((segment) => segment.startsWith(':')).length
    if (params < bestParams) {
      best = candidate
      bestParams = params
    }
  }
  return best
}

/** Whether `path` is one of the public pages (Entrar, an invitation, a reset). */
export function isPublicPath(path: string): boolean {
  return [LOGIN, INVITATION, RESET].some((template) => matchesTemplate(path, template))
}

/** Whether the crash card at `pathname` offers Go to Home beside Reload: everywhere but Home
 * and the public pages, with or without a trailing slash (crash-message.md). */
export function offersGoToHome(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '') || HOME
  return path !== HOME && !isPublicPath(path)
}
