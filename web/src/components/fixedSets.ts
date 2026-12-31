/**
 * The one registry of every set that may still render as chips, tabs or segmented buttons
 * (ADR-0074). A control that draws chips takes a `FixedSet`, and a `FixedSet` can only be built
 * here, by the unexported `fixedSet(reason, options)`, which refuses a blank reason: the type
 * carries an unexported `unique symbol` brand, so a mapped array or a hand-written object does
 * not compile. A set read from the business's data or settings (which languages a business may
 * choose, which is the server's Selectable list, Payment methods, Customer types, reasons,
 * categories) can grow, so it is never declared here: the Selector is the control for those. The
 * shipped languages are fixed (adding one is a code change in the Copy module) and the server's
 * list only narrows them.
 *
 * An option holds only what is fixed: its `value`, a `label` getter and an optional icon. A
 * getter reads the same copy source its site read before and runs in render, never at load,
 * so a language switch is picked up by the next render. What a site does on a tap, or whether
 * an option is disabled, lives in an overlay keyed by `value` in that site, never here.
 *
 * This module imports only from `src/copy/` and the `NombreIcono` type (`architecture/
 * choiceControls.ts` checks it): no hook, no `api/`, no query, no settings.
 */

import { CUSTOMER_TYPE_ICON_NAME } from '../copy/readers/customerTypeIcons'
import { CUSTOMER_SEGMENT_NAME } from '../copy/readers/customerSegments'
import { HOME_VIEW_NAME } from '../copy/readers/homeViews'
import { PAYMENT_METHOD_ICON_KEYS, PAYMENT_METHOD_ICON_NAME } from '../copy/readers/paymentMethodIcons'
import { PAYMENT_STATE_NAME } from '../copy/readers/paymentStates'
import { PERIOD_NAME, STOCK_ENTRY_ORIGIN_NAME } from '../copy/readers/periodsAndOrigins'
import { PRODUCTS_SEGMENT_NAME } from '../copy/readers/productsSegments'
import { SHIPPED_LANGUAGE_TAGS } from '../copy/readers/shippedLanguages'
import { SALES_TEXT } from '../copy/sales'
import { languageName, SETTINGS_TEXT } from '../copy/settings'
import { UNIT_KEYS, UNIT_TEXT } from '../copy/units'
import type { NombreIcono } from './Icono'

export interface FixedOption<T extends string> {
  readonly value: T
  readonly label: () => string
  readonly icon?: NombreIcono
}

const brand: unique symbol = Symbol('FixedSet')

export type FixedSet<T extends string> = readonly FixedOption<T>[] & { readonly [brand]: true }

/** The values a set holds, as the union its consumer types its state with. */
export type FixedValue<S> = S extends FixedSet<infer T> ? T : never

function fixedSet<const T extends string>(
  reason: string,
  options: readonly FixedOption<T>[],
): FixedSet<T> {
  if (reason.trim() === '') throw new Error('A fixed set needs a reason')
  return Object.assign([...options], { [brand]: true as const })
}

const HOME_VIEWS_REASON =
  "Home and Analysis are the two views of the phone's Home tab; the app ships both and no setting adds another."
const CUSTOMER_SEGMENTS_REASON =
  "Customers' two views, everyone and those who owe, ship with the app and no setting adds another."
const PRODUCTS_SEGMENTS_REASON =
  "The phone's Products tab has two views, its catalog and its stock; the app ships both and no setting adds another."
const PERIODS_REASON = 'fixed view: periods'
const THEME_REASON = 'fixed set: theme choice'
const ICONS_REASON = 'fixed set: the neutral icon set ships with the app'
const PAYMENT_METHOD_ICONS_REASON =
  'fixed set: the payment-method icons ship with the app, the same closed set as the backend PaymentMethodIcon'
const ORIGINS_REASON = 'fixed set: Stock entry origins'
const MONEY_DECIMALS_REASON = 'fixed set: the decimals a Business may write money with, 0 to 2'
const PAYMENT_STATE_REASON = 'fixed set: payment state, which is not a method'
const LANGUAGES_REASON =
  'fixed set: the languages the Copy module has texts for; adding one is a code change in the Copy module'

const CATALOG_LANGUAGES_REASON =
  'fixed set: the languages the backend writes the Catalog in; adding one is a code change in the Catalog layouts'

const UNITS_REASON = "one fixed list for every business, owner's decision 2026-11-04"

/** Home's period tabs. */
export const HOME_PERIODS = fixedSet(PERIODS_REASON, [
  { value: 'today', label: PERIOD_NAME.today },
  { value: 'week', label: PERIOD_NAME.week },
  { value: 'month', label: PERIOD_NAME.month },
])

/** Home's Home | Analysis switch on the phone. */
export const HOME_VIEWS = fixedSet(HOME_VIEWS_REASON, [
  { value: 'home', label: HOME_VIEW_NAME.home },
  { value: 'analysis', label: HOME_VIEW_NAME.analysis },
])

/** Customers' All | Owed segments. */
export const CUSTOMER_SEGMENTS = fixedSet(CUSTOMER_SEGMENTS_REASON, [
  { value: 'all', label: CUSTOMER_SEGMENT_NAME.all },
  { value: 'owed', label: CUSTOMER_SEGMENT_NAME.owed },
])

/** The phone Products tab's Catalog | Stock segments. */
export const PRODUCTS_SEGMENTS = fixedSet(PRODUCTS_SEGMENTS_REASON, [
  { value: 'catalog', label: PRODUCTS_SEGMENT_NAME.catalog },
  { value: 'stock', label: PRODUCTS_SEGMENT_NAME.stock },
])

/** Sales' period tabs. */
export const SALES_PERIODS = fixedSet(PERIODS_REASON, [
  { value: 'hoy', label: PERIOD_NAME.today },
  { value: 'semana', label: PERIOD_NAME.week },
  { value: 'mes', label: PERIOD_NAME.month },
  { value: 'fechas', label: () => SALES_TEXT.dates },
])

/** Settings' Appearance choice. */
export const THEME_CHOICES = fixedSet(THEME_REASON, [
  { value: 'automatic', label: () => SETTINGS_TEXT.automatic },
  { value: 'light', label: () => SETTINGS_TEXT.light },
  { value: 'dark', label: () => SETTINGS_TEXT.dark },
])

/** The customer-type icon grid, in the order the picker shows it. */
export const CUSTOMER_TYPE_ICON_SET = fixedSet(ICONS_REASON, [
  { value: 'circle', icon: 'circulo', label: CUSTOMER_TYPE_ICON_NAME.circle },
  { value: 'star', icon: 'estrella', label: CUSTOMER_TYPE_ICON_NAME.star },
  { value: 'heart', icon: 'corazon', label: CUSTOMER_TYPE_ICON_NAME.heart },
  { value: 'diamond', icon: 'rombo', label: CUSTOMER_TYPE_ICON_NAME.diamond },
  { value: 'flag', icon: 'bandera', label: CUSTOMER_TYPE_ICON_NAME.flag },
  { value: 'tag', icon: 'etiqueta', label: CUSTOMER_TYPE_ICON_NAME.tag },
  { value: 'crown', icon: 'corona', label: CUSTOMER_TYPE_ICON_NAME.crown },
  { value: 'bell', icon: 'campana', label: CUSTOMER_TYPE_ICON_NAME.bell },
])

/** The payment-method icon grid of the add/edit Sheet, in the order the picker shows it. The
 * names a person sees on the methods are the Business's own data and go through the Selector;
 * only the drawings are fixed. */
export const PAYMENT_METHOD_ICON_SET = fixedSet(
  PAYMENT_METHOD_ICONS_REASON,
  PAYMENT_METHOD_ICON_KEYS.map((key) => ({ value: key, label: PAYMENT_METHOD_ICON_NAME[key] })),
)

/** The origin pills of a Stock entry. */
export const STOCK_ENTRY_ORIGINS = fixedSet(ORIGINS_REASON, [
  { value: 'purchase', label: STOCK_ENTRY_ORIGIN_NAME.purchase },
  { value: 'harvest', label: STOCK_ENTRY_ORIGIN_NAME.harvest },
  { value: 'opening_stock', label: STOCK_ENTRY_ORIGIN_NAME.opening_stock },
  { value: 'adjustment', label: STOCK_ENTRY_ORIGIN_NAME.adjustment },
])

/** The origins of a Stock entry, derived from the set above. */
export type StockEntryOrigin = FixedValue<typeof STOCK_ENTRY_ORIGINS>

/**
 * The floor of the quantity a Stock entry of this origin takes: an Adjustment may be negative
 * (`none`), every other origin takes only a value above 0 (`positive`). The result is a
 * `QuantityFloor` of `domain/stepQuantity`; it is spelled out here because this module may import
 * only from `src/copy/`. No default branch: a fifth origin fails the type check here.
 */
export function floorFor(origin: StockEntryOrigin): 'none' | 'positive' {
  switch (origin) {
    case 'adjustment':
      return 'none'
    case 'purchase':
    case 'harvest':
    case 'opening_stock':
      return 'positive'
  }
}

/** New sale's Paid · Owing: the state of how it was paid. The Payment method is not here. */
export const PAYMENT_STATES = fixedSet(PAYMENT_STATE_REASON, [
  { value: 'paid', label: PAYMENT_STATE_NAME.paid },
  { value: 'owing', label: PAYMENT_STATE_NAME.owing },
])

/** Settings' language choice: the shipped languages, which the server's Selectable list narrows. */
export const LANGUAGES = fixedSet(
  LANGUAGES_REASON,
  SHIPPED_LANGUAGE_TAGS.map((tag) => ({ value: tag, label: () => languageName(tag) })),
)

/** Catalog message's Catalog language choice: what Customers read, not the app's own language. */
export const CATALOG_LANGUAGES = fixedSet(CATALOG_LANGUAGES_REASON, [
  { value: 'english', label: () => SETTINGS_TEXT.catalogLanguageEnglish },
  { value: 'spanish', label: () => SETTINGS_TEXT.catalogLanguageSpanish },
])

/** The seven Units a Product can be measured in, the same closed list as the backend `Unit`. */
export const UNITS = fixedSet(
  UNITS_REASON,
  UNIT_KEYS.map((key) => ({ value: key, label: () => UNIT_TEXT[key].name() })),
)

/** A screen that draws a declared set as chips itself, not through SegmentedChoice or Pestanas. */
export interface RawChipSite {
  /** The path from `web/`. */
  readonly file: string
  /** The set the site maps to draw its chips. */
  readonly set: keyof typeof FIXED_SETS
  /** Why the site draws the chips itself. */
  readonly reason: string
}

export function rawSites(sites: readonly RawChipSite[]): readonly RawChipSite[] {
  for (const site of sites) {
    if (site.reason.trim() === '') throw new Error(`A raw chip site needs a reason: ${site.file}`)
  }
  return sites
}

/**
 * The only screens besides SegmentedChoice and Pestanas that may carry a chip class, a radio or
 * tab role or a pressed state (`architecture/choiceControls.ts` reads this list). In each, the
 * markup maps the registered set and nothing else.
 */
export const RAW_CHIP_SITES = rawSites([
  {
    file: 'src/components/HomeViewSwitch.tsx',
    set: 'HOME_VIEWS',
    reason: 'the switch draws its two segments as links to the Home routes, which a button chip cannot be',
  },
  {
    file: 'src/screens/settings/AppearanceGroup.tsx',
    set: 'THEME_CHOICES',
    reason: 'the Theme choice draws its own radio chips with the theme swatch classes',
  },
  {
    file: 'src/screens/settings/BusinessGroup.tsx',
    set: 'LANGUAGES',
    reason: 'the language control narrows the set by the server list and disables the saving state itself',
  },
  {
    file: 'src/screens/settings/CustomerTypeForm.tsx',
    set: 'CUSTOMER_TYPE_ICON_SET',
    reason: 'the icon grid draws each option as an icon button with its own accessible name',
  },
  {
    file: 'src/screens/settings/PaymentMethodForm.tsx',
    set: 'PAYMENT_METHOD_ICON_SET',
    reason: 'the icon grid draws each option as its payment-method glyph with its own accessible name',
  },
  {
    file: 'src/screens/StockEntryForm.tsx',
    set: 'STOCK_ENTRY_ORIGINS',
    reason: 'the origin pills and the fixed Initial stock pill share the form origin layout',
  },
])

/** Currency and decimals' Decimals choice. */
export const MONEY_DECIMALS = fixedSet(MONEY_DECIMALS_REASON, [
  { value: '0', label: () => SETTINGS_TEXT.currencyDecimals0 },
  { value: '1', label: () => SETTINGS_TEXT.currencyDecimals1 },
  { value: '2', label: () => SETTINGS_TEXT.currencyDecimals2 },
])

/** Every declared set and the reason it is fixed, readable in one place. */
export const FIXED_SETS = {
  HOME_PERIODS: PERIODS_REASON,
  HOME_VIEWS: HOME_VIEWS_REASON,
  CUSTOMER_SEGMENTS: CUSTOMER_SEGMENTS_REASON,
  PRODUCTS_SEGMENTS: PRODUCTS_SEGMENTS_REASON,
  SALES_PERIODS: PERIODS_REASON,
  THEME_CHOICES: THEME_REASON,
  CUSTOMER_TYPE_ICON_SET: ICONS_REASON,
  PAYMENT_METHOD_ICON_SET: PAYMENT_METHOD_ICONS_REASON,
  STOCK_ENTRY_ORIGINS: ORIGINS_REASON,
  PAYMENT_STATES: PAYMENT_STATE_REASON,
  LANGUAGES: LANGUAGES_REASON,
  CATALOG_LANGUAGES: CATALOG_LANGUAGES_REASON,
  MONEY_DECIMALS: MONEY_DECIMALS_REASON,
  UNITS: UNITS_REASON,
} as const
