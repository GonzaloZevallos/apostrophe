/**
 * The design registry (`scripts/design/screens.json`, the one copy) as the mobile check
 * reads it: which screens the phone walk visits, and the closed vocabulary of names a
 * `Violation.screen` may carry (registry screens plus the forms, sheets and shared
 * states the walk adds, `STATE_NAMES`). The file is read as static JSON; it is parsed,
 * not cast, so a malformed registry fails here and says so.
 */

import registryJson from '../../../scripts/design/screens.json' with { type: 'json' }

/** A screen the built app cannot show yet (`route: null`). */
export const SKIP_NO_ROUTE = 'not built yet: route is null'
/** The standard governs phone widths only; a computer layout is out of its scope. */
export const SKIP_COMPUTER_VIEWPORT = 'computer layout: viewport width of 900 px or more'
/** Both themes run in every cell, so a dark twin of a registry entry would repeat its walk. */
export const SKIP_THEME_TWIN = 'dark twin: every cell already runs both themes'
/** A walked state proves this row's screen, so walking the row too would repeat it. */
export function skipWalkedAs(state: string): string {
  return `walked as its state ${state}`
}
/** The computer breakpoint, in CSS px (design README, accounts.md). */
export const COMPUTER_MIN_WIDTH = 900
/** An earlier row of the registry already is this walk: same route, path and steps, so the cells visit it once. */
export function skipSameWalkAs(screen: string): string {
  return `same walk as ${screen}: every cell already visits it at every phone width`
}

/** One step of a registry entry, as `scripts/design/comparisons.mjs` runs it. */
export type RegistryStep =
  | { click: string }
  | { press: string }
  | { select: { label: string; index: number } }
  | { fill: { label: string; value: string } }
  | { wait: string }
  | { scroll_top: string }
  | { offline: true }

export interface RegistryScreen {
  screen: string
  route: string | null
  path: string
  viewport: readonly [number, number] | null
  signedOut: boolean
  theme: string | null
  steps: readonly RegistryStep[]
  /** The walked state (`STATE_NAMES`) that proves this row's screen, or `null`. */
  walkedAs: string | null
  /** The earlier row whose walk this one repeats (a capture row at another width), or `null`. */
  sameWalkAs: string | null
}

/**
 * The forms, sheets and shared `Estados` states the walk visits beside the registry's
 * routes. The `states-*` subtasks append their names here, one per line.
 */
export const STATE_NAMES: readonly string[] = [
  // Records (`states-records`).
  'ClienteNuevoSinTipos',
  'ClienteNuevoConTipos',
  'ClienteFichaConTipo',
  // Sales and collections (`states-sales`).
  'NuevaVentaConLinea',
  'NuevaVentaConLineaYPago',
  'ElegirCliente',
  'NuevoClienteEnVenta',
  'DescartarVenta',
  'VentaAsignarCliente',
  'VentaBorrar',
  'VentaConfirmarAnularLargo',
  'CobroDesdeClientes',
  'CobroDesdeInicio',
  'CobroBorrar',
  'customer/card-with-bar',
  'VentasFechas',
  'sales/empty',
  'sales/unknown-payment',
  'sale/payment-unpaid',
  'sale/payment-paid-method',
  'sale/payment-part-paid-long-method',
  'sale/payment-paid-no-method',
  'sale/payment-unknown',
  'sale/payment-part-paid-abcd',
  'sale/lines-units-long',
  'sale/payment-part-paid',
  'sale/payment-no-customer',
  'sale/crash-card',
  // Getting in and the shared Estados (`states-getting-in`).
  'EntrarFreno',
  'EntrarOlvido',
  'EntrarFrenoOlvido',
  'InvitacionMuerta',
  'ResetMuerto',
  'EstadosReintento',
  'ClientesSinCifras',
  'EstadosGoneAviso',
  // Records areas (`states-records`).
  'ClientesBusqueda',
  'customers/segment-owed',
  'customers/segment-all',
  'customers/nobody-owing',
  'customers/debtors-loading',
  'customer/search-held',
  'customer/search-answered',
  'customer/search-no-match',
  'customer/search-cleared-to-all',
  'customer/owed-summary',
  'customer/owed-summary-zero-bucket',
  'customer/owed-summary-nine-digits',
  'customer/account-loading',
  'customer/account-offline',
  'customer/account-error',
  'EntradasTodas',
  'EntradasConfirmarBorradoKilogramo',
  'EntradasConfirmarBorradoSinCantidad',
  'products/catalog',
  'products/stock',
  'products/search-filled',
  'products/search-no-match',
  'products/stock-search-filled',
  'products/stock-search-no-match',
  'products/publish-not-ready',
  'products/publish-pending',
  'products/publish-nothing-to-offer',
  'stock-entry/variety-selector-open',
  'new-sale/line-variety-selector-open',
  'new-sale/nothing-priced',
  'new-sale/date-change-refetching',
  'new-sale/collect-getting-total',
  'new-sale/method-selector-open',
  'new-sale/method-selector-failed',
  'new-sale/method-selector-offline',
  'new-sale/method-no-longer-available',
  'payment/method-selector-failed',
  'payment/method-selector-offline',
  'payment/method-no-longer-available',
  'stock-entry/edit-archived-variety',
  'stock-entry/edit-archived-variety-failed',
  'withdrawal/reason-selector-open',
  'expense/category-selector-empty',
  'expense/method-selector-open',
  'expense/amount-nine-digits',
  'withdrawal/line-archived-variety',
  'withdrawal/line-quantity-refused',
  'stock-entry/quantity-refused',
  'withdrawal/detail-long-mixed',
  'withdrawal/detail-long-mixed-delete',
  'withdrawal/detail-unreadable',
  'analysis/mixed-units-long',
  'home/mixed-units-week',
  'home/mixed-units-month',
  'customer/type-selector-open',
  'customer/country-selector-open',
  'customer/country-selector-loading',
  'customer/country-selector-locked',
  'sale/customer-country-selector-open',
  'EntradaStockConfirmarCambios',
  'EntradaStockConfirmarBorrado',
  'PrecioNuevoFormulario',
  'PrecioConfirmarBorrado',
  'VariedadNuevaFormulario',
  'VariedadRenombrar',
  'VariedadUmbral',
  'product/description-long',
  'CatalogoAtributos',
  'CatalogoEditado',
  'CatalogoDescartar',
  'GastoDesdeGastos',
  'GastoEditar',
  'GastoConfirmarBorrado',
  'ConfiguracionCategoriaNueva',
  'ConfiguracionCategoriaRenombrar',
  'ConfiguracionCategoriaConfirmarBorrado',
  'ConfiguracionTipoClienteNuevo',
  'ConfiguracionTipoClienteLista',
  'ConfiguracionTipoClienteEnUso',
  'ConfiguracionPagosGrupo',
  'ConfiguracionMediosPagoLista',
  'ConfiguracionMediosPagoNuevo',
  'ConfiguracionMediosPagoEditar',
  'ConfiguracionMediosPagoNombreRepetido',
  'ConfiguracionMediosPagoConfirmarArchivar',
  'ConfiguracionMediosPagoConfirmarBorrado',
  'ConfiguracionMediosPagoUltimo',
  'ConfiguracionMediosPagoArchivados',
  'ConfiguracionMediosPagoArchivadosVacio',
  'ConfiguracionContrasena',
  'ConfiguracionCuentaCerrarSesionError',
  'ConfiguracionTarjeta',
  'ConfiguracionTarjetaSinConteo',
  'settings/search-matches',
  'ConfiguracionBusquedaNada',
  'ConfiguracionMonedaSimboloInvalido',
  'ConfiguracionMonedaNoBajar',
  'ConfiguracionMotivos',
  'ConfiguracionMotivoNuevo',
  'ConfiguracionMotivoRenombrar',
  'ConfiguracionMotivoConfirmarBorrado',
]

function asRecord(value: unknown, what: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${what} is not an object`)
  }
  return Object.fromEntries(Object.entries(value))
}

function parseViewport(value: unknown, screen: string): readonly [number, number] | null {
  if (value === undefined) return null
  if (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === 'number' &&
    typeof value[1] === 'number'
  ) {
    return [value[0], value[1]]
  }
  throw new Error(`${screen}: viewport is not [width, height]`)
}

function parseStep(value: unknown, screen: string): RegistryStep {
  const where = `${screen}: step`
  const step = asRecord(value, where)
  const keys = Object.keys(step)
  const only = keys.length === 1 ? keys[0] : undefined
  if (only === 'click' || only === 'wait' || only === 'press' || only === 'scroll_top') {
    const text = step[only]
    if (typeof text !== 'string' || text === '') throw new Error(`${where} ${only} is not text`)
    if (only === 'press') return { press: text }
    if (only === 'scroll_top') return { scroll_top: text }
    return only === 'click' ? { click: text } : { wait: text }
  }
  if (only === 'select') {
    const select = asRecord(step['select'], `${where} select`)
    const { label, index } = select
    if (typeof label !== 'string' || typeof index !== 'number' || !Number.isInteger(index) || index < 0) {
      throw new Error(`${where} select needs a label and a non-negative integer index`)
    }
    return { select: { label, index } }
  }
  if (only === 'fill') {
    const fill = asRecord(step['fill'], `${where} fill`)
    const { label, value: text } = fill
    if (typeof label !== 'string' || typeof text !== 'string') {
      throw new Error(`${where} fill needs a label and a value`)
    }
    return { fill: { label, value: text } }
  }
  if (only === 'offline') {
    if (step['offline'] !== true) throw new Error(`${where} offline is not true`)
    return { offline: true }
  }
  throw new Error(`${where} is not a click, press, fill, select, wait, scroll_top or offline`)
}

function parseSteps(value: unknown, screen: string): readonly RegistryStep[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new Error(`${screen}: steps is not a list`)
  return value.map((step: unknown) => parseStep(step, screen))
}

/** The registry's screens, validated; `stateNames` are checked against them for repeats. */
export function parseRegistry(
  raw: unknown,
  stateNames: readonly string[] = [],
): readonly RegistryScreen[] {
  const screens = asRecord(raw, 'registry')['screens']
  if (!Array.isArray(screens)) throw new Error('registry has no screens list')
  const seen = new Set<string>(stateNames)
  const rowsByName = new Map<string, Record<string, unknown>>()
  if (seen.size !== stateNames.length) throw new Error('a state name is a repeat')
  return screens.map((item: unknown, index): RegistryScreen => {
    const row = asRecord(item, `screen #${index}`)
    const name = row['screen']
    if (typeof name !== 'string' || name === '') throw new Error(`screen #${index} has no name`)
    if (seen.has(name)) throw new Error(`${name} is a repeat of another screen or state name`)
    seen.add(name)
    const route = row['route']
    if (route !== null && typeof route !== 'string') throw new Error(`${name}: route is not a string or null`)
    const path = row['path']
    if (typeof path !== 'string') throw new Error(`${name}: path is not a string`)
    const theme = row['tema']
    const walkedAs = row['walked_as']
    if (walkedAs !== undefined && typeof walkedAs !== 'string') throw new Error(`${name}: walked_as is not text`)
    if (typeof walkedAs === 'string' && !stateNames.includes(walkedAs)) {
      throw new Error(`${name}: walked_as "${walkedAs}" is not a walked state`)
    }
    const sameWalkAs = row['same_walk_as']
    if (sameWalkAs !== undefined && typeof sameWalkAs !== 'string') throw new Error(`${name}: same_walk_as is not text`)
    if (typeof sameWalkAs === 'string') {
      const earlier = rowsByName.get(sameWalkAs)
      if (earlier === undefined) throw new Error(`${name}: same_walk_as "${sameWalkAs}" is not an earlier screen`)
      const sameRoute = earlier['route'] === route && earlier['path'] === path
      const sameSteps = JSON.stringify(earlier['steps'] ?? []) === JSON.stringify(row['steps'] ?? [])
      const sameSession = (earlier['signed_out'] === true) === (row['signed_out'] === true)
      if (!sameRoute || !sameSteps || !sameSession) {
        throw new Error(`${name}: same_walk_as "${sameWalkAs}" does not have the same route, path and steps`)
      }
    }
    rowsByName.set(name, row)
    return {
      screen: name,
      route,
      path,
      viewport: parseViewport(row['viewport'], name),
      signedOut: row['signed_out'] === true,
      theme: typeof theme === 'string' ? theme : null,
      steps: parseSteps(row['steps'], name),
      walkedAs: walkedAs ?? null,
      sameWalkAs: sameWalkAs ?? null,
    }
  })
}

/** `{name}` in a route or a step value: one of the seeded facts. A name no fact has is an error. */
export function resolvePlaceholders(
  template: string,
  facts: Readonly<Record<string, string | number>>,
): string {
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const value = facts[name]
    if (value === undefined) throw new Error(`no seeded fact named ${name}`)
    return String(value)
  })
}

/** Why the phone walk leaves a screen out, or `null` when it visits it. The one place that decides. */
function skipReason(screen: RegistryScreen): string | null {
  if (screen.route === null) return SKIP_NO_ROUTE
  if (screen.walkedAs !== null) return skipWalkedAs(screen.walkedAs)
  if (screen.sameWalkAs !== null) return skipSameWalkAs(screen.sameWalkAs)
  if (screen.theme !== null) return SKIP_THEME_TWIN
  if (screen.viewport !== null && screen.viewport[0] >= COMPUTER_MIN_WIDTH) return SKIP_COMPUTER_VIEWPORT
  return null
}

export function walkableScreens(screens: readonly RegistryScreen[]): RegistryScreen[] {
  return screens.filter((screen) => skipReason(screen) === null)
}

export function skippedScreens(
  screens: readonly RegistryScreen[],
): { screen: string; reason: string }[] {
  return screens.flatMap((screen) => {
    const reason = skipReason(screen)
    return reason === null ? [] : [{ screen: screen.screen, reason }]
  })
}

/** One front route of the registry's `registry[]` list: the one place the route patterns live. */
export interface RouteRegistryEntry {
  path: string
  /** The PHONE's kind: the Mobile check judges only the phone. */
  kind: 'root' | 'card' | 'form'
  /** The kind on a computer, when it is not the phone's (Gastos: a card on the phone, a root there). */
  computerKind: 'root' | 'card' | 'form' | null
  parent: string | null
  /** The parent on a computer, when it is not the phone's. */
  computerParent: string | null
  /** The parent of an archived record, when it is not `parent` (a card only). */
  archivedParent: string | null
}

function optionalText(row: Record<string, unknown>, key: string, path: string): string | null {
  const value = row[key]
  if (value === undefined) return null
  if (typeof value !== 'string') throw new Error(`${path}: ${key} is not text`)
  return value
}

/**
 * `registry[]` (path, kind, parents), validated. It is a different list from `screens[]`, and
 * this is the one place in `web/src` that reads it: everything else takes `ROUTE_REGISTRY`.
 */
export function parseRouteRegistry(raw: unknown): readonly RouteRegistryEntry[] {
  const list = asRecord(raw, 'registry')['registry']
  if (!Array.isArray(list)) throw new Error('registry has no registry list')
  return list.map((item: unknown, index): RouteRegistryEntry => {
    const row = asRecord(item, `registry #${index}`)
    const path = row['path']
    if (typeof path !== 'string' || !path.startsWith('/')) {
      throw new Error(`registry #${index}: path is not a route starting with a slash`)
    }
    const kind = row['kind']
    if (kind !== 'root' && kind !== 'card' && kind !== 'form') {
      throw new Error(`${path}: kind is not root, card or form`)
    }
    const computerKind = row['computer_kind']
    if (
      computerKind !== undefined &&
      computerKind !== 'root' &&
      computerKind !== 'card' &&
      computerKind !== 'form'
    ) {
      throw new Error(`${path}: computer_kind is not root, card or form`)
    }
    const parent = optionalText(row, 'parent', path)
    if (kind !== 'root' && parent === null) throw new Error(`${path}: a ${kind} needs a parent`)
    return {
      path,
      kind,
      computerKind: computerKind ?? null,
      parent,
      computerParent: optionalText(row, 'computer_parent', path),
      archivedParent: optionalText(row, 'archived_parent', path),
    }
  })
}

export const REGISTRY: readonly RegistryScreen[] = parseRegistry(registryJson, STATE_NAMES)
export const ROUTE_REGISTRY: readonly RouteRegistryEntry[] = parseRouteRegistry(registryJson)
export const WALKABLE: readonly RegistryScreen[] = walkableScreens(REGISTRY)

/** Every name a `Violation.screen` may carry. */
export const SCREEN_NAMES: ReadonlySet<string> = new Set([
  ...REGISTRY.map((screen) => screen.screen),
  ...STATE_NAMES,
])

/**
 * The seeded facts file (`scripts/design/mobile_seed.py`) as the placeholders see it: the
 * ids and tokens plus `email`. Parsed, not cast: a missing `ids` or `email` fails here and says so.
 */
export function parseFacts(raw: unknown): Record<string, string | number> {
  const facts = asRecord(raw, 'facts')
  const email = facts['email']
  if (typeof email !== 'string' || email === '') throw new Error('facts: email is not text')
  const ids = asRecord(facts['ids'], 'facts: ids')
  const out: Record<string, string | number> = {}
  for (const [name, value] of Object.entries(ids)) {
    if (typeof value !== 'string' && typeof value !== 'number') {
      throw new Error(`facts: ids.${name} is not text or a number`)
    }
    out[name] = value
  }
  return { ...out, email }
}
