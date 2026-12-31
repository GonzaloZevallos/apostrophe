/**
 * Builds every TanStack Query key the front uses (plan, "Server state"): no other
 * module builds one by hand, so a resource's whole prefix is always exactly what a
 * mutation invalidates.
 */

import { hashKey, type QueryClient } from '@tanstack/react-query'

export type Resource =
  | 'me'
  | 'business'
  | 'phoneCountries'
  | 'varieties'
  | 'customers'
  | 'customerTypes'
  | 'expenses'
  | 'expenseCategories'
  | 'sales'
  | 'stock'
  | 'withdrawalReasons'
  | 'catalog'
  | 'payments'
  | 'pinnedCatalog'
  | 'pricingSettings'
  | 'paymentMethods'
  | 'search'

const PREFIX: Record<Resource, string> = {
  me: 'me',
  business: 'business',
  phoneCountries: 'phone-countries',
  varieties: 'varieties',
  customers: 'customers',
  customerTypes: 'customer-types',
  expenses: 'expenses',
  expenseCategories: 'expense-categories',
  sales: 'sales',
  stock: 'stock',
  withdrawalReasons: 'withdrawal-reasons',
  catalog: 'catalog',
  payments: 'payments',
  pinnedCatalog: 'pinned-catalog',
  pricingSettings: 'pricing-settings',
  paymentMethods: 'payment-methods',
  search: 'search',
}

export const keys = {
  me: () => [PREFIX.me] as const,
  business: () => [PREFIX.business] as const,
  // `GET /phone-countries`: the same constant for every business, so nothing invalidates it.
  phoneCountries: () => [PREFIX.phoneCountries] as const,
  varieties: () => [PREFIX.varieties] as const,
  archivedVarieties: () => [PREFIX.varieties, 'archived'] as const,
  variety: (id: string) => [PREFIX.varieties, id] as const,
  varietyPrices: (id: string) => [PREFIX.varieties, id, 'prices'] as const,
  customers: (q: string) => [PREFIX.customers, { q }] as const,
  customer: (id: string) => [PREFIX.customers, id] as const,
  customerTypes: () => [PREFIX.customerTypes] as const,
  // The business's offered payment methods and its archived ones (Settings → Payments and
  // expenses → Payment methods; the Selectors of New sale and Record payment read the first).
  // One prefix, so `invalidateResource(queryClient, 'paymentMethods')` refreshes both.
  paymentMethods: () => [PREFIX.paymentMethods] as const,
  archivedPaymentMethods: () => [PREFIX.paymentMethods, 'archived'] as const,
  expenses: (month: string) => [PREFIX.expenses, month] as const,
  expenseCategories: () => [PREFIX.expenseCategories] as const,
  // `Nueva venta`'s own prices and customer-by-id fetches (plan, invariants:
  // "fetched under form-only keys (['sale-form', ...])"), deliberately outside the
  // `Resource`/`PREFIX` invalidation system above: these two queries are never
  // invalidated — frozen with `gcTime: 0, staleTime: Infinity` at the call site
  // instead — so a write to `'customers'` or `'varieties'` elsewhere in the app can
  // never mark them stale, and the form's own preview never renders a value another
  // screen's cache produced.
  saleFormVarieties: (on: string) => ['sale-form', 'varieties', on] as const,
  // The switches Nueva venta prices with, loaded beside that day's prices and frozen the same way,
  // so a date change reloads both and a partner's change is picked up (`pricing-settings.md`).
  saleFormPricingSettings: (on: string) => ['sale-form', 'pricing-settings', on] as const,
  // New sale's suggestions (`GET /sales/suggestions`, `api/saleSuggestions.ts`): fetched once per
  // opening and keyed on the opening date, never on the sale's editable date. Frozen the same way
  // (`gcTime: 0`, `staleTime: Infinity` at the call site) and outside the `Resource`/`PREFIX` system.
  saleFormSuggestionsAll: () => ['sale-form', 'suggestions'] as const,
  saleFormSuggestions: (on: string) => [...keys.saleFormSuggestionsAll(), on] as const,
  saleFormCustomer: (id: string) => ['sale-form', 'customer', id] as const,
  // "Elegir cliente"'s own search (`NuevaVentaCliente.tsx`): its results are where
  // the preview's `vip` comes from once a customer is chosen, so it is frozen the
  // same way — a result cached by an earlier mount, with a since-changed `vip`,
  // must never be the one a seller picks.
  saleFormCustomerSearch: (q: string) => ['sale-form', 'customer-search', q] as const,
  // New sale's customer search Sheet reads the business's customer list under this key. Like its
  // sale-form neighbours it is never invalidated: frozen at the call site (`gcTime: 0`,
  // `staleTime: Infinity`) and outside the `Resource`/`PREFIX` system.
  saleFormCustomers: () => ['sale-form', 'customers'] as const,
  sales: (dateFrom: string, dateTo: string) => [PREFIX.sales, { dateFrom, dateTo }] as const,
  sale: (id: string) => [PREFIX.sales, id] as const,
  // The read before the Void question (`useVoidSale`): never `sale(id)`, whose failed read
  // would replace the Sale's page with an error screen.
  voidRead: (id: string) => [PREFIX.sales, 'void-read', id] as const,
  // The mutation key of the Sale page's one deletion (`useVoidSale`): it names mutations, not
  // queries, so it sits outside the `Resource` prefixes and nothing invalidates it.
  saleDeletion: () => ['sale-deletion'] as const,
  stock: () => [PREFIX.stock] as const,
  archivedStock: () => [PREFIX.stock, 'archived'] as const,
  stockEntry: (id: string) => [PREFIX.stock, 'entries', id] as const,
  stockMovements: (varietyId: string) => [PREFIX.stock, 'movements', varietyId] as const,
  // The lenient lists (`readEntryList`, `readMovementList`): their own keys, never shared with a strict
  // reader's, so one cache entry is never filled by two readers that disagree about a quantity.
  stockEntryList: () => [PREFIX.stock, 'entry-list'] as const,
  stockMovementList: (varietyId: string) => [PREFIX.stock, 'movement-list', varietyId] as const,
  stockWithdrawal: (id: string) => [PREFIX.stock, 'withdrawals', id] as const,
  // The business's own list of withdrawal reasons (`GET /api/withdrawal-reasons`): the form's
  // picker reads it, and the Settings list that adds, renames, moves or removes a reason
  // invalidates it through `invalidateResource(queryClient, 'withdrawalReasons')`.
  withdrawalReasons: () => [PREFIX.withdrawalReasons] as const,
  // Named only by `api/catalog.ts` (`catalogQueryOptions`, ADR-0022), which freezes its
  // freshness (`staleTime: 0`, `gcTime: 0`). A stock or varieties write invalidates it
  // through `CROSS_INVALIDATES`; the catalog's own saves set its data directly.
  catalog: () => [PREFIX.catalog] as const,
  // `GET /catalog/archived` (ADR-0032 amendment): the one list of the archived varieties'
  // stored catalog attributes, read by the archived page and by the Archivadas rows alike.
  // It shares the `catalog` prefix, so a stock or varieties write stales it too.
  archivedCatalog: () => [PREFIX.catalog, 'archived'] as const,
  // Both share `pinned-catalog`'s own prefix (plan, "Front": "invalidate the
  // pinned-catalog and status queries"), so invalidating the bare prefix through
  // `invalidateResource` reaches Catálogo's own settings query and Inicio's status
  // query in one call.
  pinnedCatalog: () => [PREFIX.pinnedCatalog] as const,
  pinnedCatalogStatus: () => [PREFIX.pinnedCatalog, 'status'] as const,
  // The same endpoint as `pinnedCatalog()`, a second cache entry on purpose: the Products screen
  // of a later GH-848 part reads readiness under it. It is kept in step with the first only by
  // `invalidateResource(queryClient, 'pinnedCatalog')`, which this prefix sits under.
  pinnedCatalogReadiness: () => [PREFIX.pinnedCatalog, 'readiness'] as const,
  // Read by `api/pricingSettings.ts` only (frozen the same way `catalog` is); Precios' own save
  // sets its data directly.
  pricingSettings: () => [PREFIX.pricingSettings] as const,
  customerAccount: (id: string) => [PREFIX.payments, 'account', id] as const,
  // Bare, the prefix every debtors read sits under; with options, the read itself. The flag is an
  // extra element after 'debtors', so the `payments` prefix `invalidateResource` uses reaches both.
  debtors: (opts?: { withLines: boolean }) =>
    opts === undefined
      ? ([PREFIX.payments, 'debtors'] as const)
      : ([PREFIX.payments, 'debtors', { withLines: opts.withLines }] as const),
  // "Registrar cobro"'s own preview (plan, "keys.ts"): a dry-run of the settlement,
  // never cached across calls (`gcTime: 0` at the call site) and outside the
  // `Resource`/`PREFIX` invalidation system, the same way `saleFormVarieties` is —
  // the last answer always wins, and no write invalidates it. Deleting a Sale restarts one
  // still on its first load (`restartFrozenFirstLoads`).
  paymentPreviewAll: () => ['payment-form', 'preview'] as const,
  paymentPreview: (customerId: string, paidOn: string, amount: number) =>
    [...keys.paymentPreviewAll(), customerId, paidOn, amount] as const,
  // The Same-name notice's read (`api/customers.ts`, frozen there). Outside `PREFIX.customers` on
  // purpose: a Save invalidates `customers` before the form closes, and a refetch would match the
  // Customer just created. The typed name is in the key, in memory only, and dropped once unused.
  sameName: (name: string, customerId: number | null) => ['customer-form', 'same-name', { name, customerId }] as const,
  // `Analisis`'s own read (plan, "API client"): frozen the same way `catalog` is
  // (`gcTime: 0`, `staleTime: Infinity` at the call site) — the screen always
  // fetches on open, so this key is never invalidated by a write elsewhere either; only a
  // first load still running when a Sale is deleted is restarted (`restartFrozenFirstLoads`).
  analysisAll: () => ['analysis'] as const,
  analysis: (month: string) => [...keys.analysisAll(), month] as const,
  // Inicio's own panel (plan, "Front": "gcTime: 0, staleTime: Infinity and no
  // refetch on focus or reconnect"), frozen in `api/panel.ts` (`panelQuery`) the same
  // way `catalog` is: never refetched while Home shows it, so it sits outside the
  // `Resource`/`PREFIX` system and nothing invalidates it. A payments write drops it
  // (`DROPS_PANEL`) so the next mount fetches its own answer, never a stale one, and a Sale's
  // deletion restarts a first load still running (`restartFrozenFirstLoads`).
  panel: () => ['panel'] as const,
  // The Onboarding's one read (`api/onboarding.ts`), frozen the same way and for the same
  // reason: outside the `Resource`/`PREFIX` system, set by its own writes.
  onboardingProgress: () => ['onboarding-progress'] as const,
  // The first-run element's one read (`api/firstRun.ts`, ADR-0046; the Shell and Variedades): outside the
  // `Resource`/`PREFIX` system, and never frozen, since a write on another screen can
  // change it (`staleTime: 0`, refetched on mount and on focus).
  firstRun: () => ['first-run'] as const,
  // The Global search (`GET /api/search`, `api/search.ts`): a real Resource, staled by the writes
  // that change what it answers (a sale, a payment, a customer, stock, a variety) through
  // `CROSS_INVALIDATES`.
  search: (q: string) => [PREFIX.search, { q }] as const,
}

// A write on one resource that also stales another, beyond its own prefix (plan,
// "Server state"): a category write touches the month view that lists them; a
// business rename touches what `GET /auth/me` already cached; a payment touches the
// customer's balance and the sale it settled; a sale touches its customer's balance
// and, having left one owing or not, "Te deben"; a customer rename shows in it too; a
// stock or varieties write changes what GET /catalog says (ADR-0022). Sales, payments, customers,
// stock and varieties writes also stale the Global search, which answers their totals, balances,
// names and stock. One level only: a withdrawal reasons write reaches `stock`, not `search`.
const CROSS_INVALIDATES: Partial<Record<Resource, Resource[]>> = {
  expenseCategories: ['expenses'],
  business: ['me'],
  payments: ['customers', 'sales', 'search'],
  sales: ['customers', 'payments', 'search'],
  customers: ['payments', 'search'],
  stock: ['catalog', 'search'],
  // A rename or removal shows in every withdrawal row and detail, which carry the name.
  withdrawalReasons: ['stock'],
  varieties: ['catalog', 'search'],
}

// The writes that change what Home's panel shows (its Te deben block): a payment. The panel
// is frozen and never refetched while Home shows it, so such a write drops the cached answer
// instead, and the next Home mount, a background under Record payment included, fetches its
// own. Only the payment write itself: a sale reaches `payments` through `CROSS_INVALIDATES`
// but does not drop the panel.
const DROPS_PANEL: readonly Resource[] = ['payments']

// The writes that can change what `GET /first-run` answers (ADR-0046): a variety or a price
// entry (`varieties`), a stock entry (`stock`) and Publicar (`pinnedCatalog`). Each also
// stales the first-run read, so every writer of these is covered here, not one by one.
const FIRST_RUN_WRITES: readonly Resource[] = ['varieties', 'stock', 'pinnedCatalog']

/** Invalidates the whole prefix a write belongs to, plus its cross rule if it has
 * one. A mutation calls this instead of naming the query keys it affects by hand.
 *
 * `refetchType: 'none'` (TanStack's own option, passed through) marks every
 * matching query stale without refetching any of them now: a screen that is
 * navigating away from a record it just deleted needs the *list* it is about to
 * land on to refetch on its next mount, never the record's own still-mounted
 * detail query — the bare prefix this invalidates also matches that detail key
 * (`keys.sale(id)` starts with the same `'sales'` prefix `keys.sales(...)` does),
 * and refetching a just-deleted record one tick before it unmounts answers 404,
 * which a browser always surfaces to its own console (CODING_STANDARDS.md section
 * 9: nothing of that kind belongs there, caught by the e2e run's own zero-message
 * assertion). The default (`undefined`, TanStack's own 'active') is unchanged for
 * every other call site, where the screen invalidating stays on the same page and
 * wants its own query refetched right away.
 *
 * The first-run read never takes it, and always refetches a mounted query: `/first-run` is
 * not the deleted record, so it cannot answer that 404, and the Shell keeps it mounted from
 * a card to a root, so nothing else would read it again and its missing-price line would
 * stay wrong. */
export function invalidateResource(
  queryClient: QueryClient,
  resource: Resource,
  options?: { refetchType?: 'active' | 'inactive' | 'all' | 'none' },
): void {
  const resources = [resource, ...(CROSS_INVALIDATES[resource] ?? [])]
  for (const affected of resources) {
    queryClient.invalidateQueries({
      queryKey: [PREFIX[affected]],
      refetchType: options?.refetchType,
    })
  }
  if (DROPS_PANEL.includes(resource)) {
    queryClient.removeQueries({ queryKey: keys.panel() })
  }
  if (FIRST_RUN_WRITES.includes(resource)) {
    queryClient.invalidateQueries({ queryKey: keys.firstRun() })
  }
}

/** Cancels the queries on screen still on their first load under `resources` and what each one
 * cross-stales (one level, as `invalidateResource`), leaving the exact key `except` alone.
 * `query-core` reuses a running request when the query has no data, so a refetch alone would keep
 * an answer from before the write. It only cancels: the caller must refetch the same resources, or
 * the screen stays on Loading. */
export function cancelFirstLoads(queryClient: QueryClient, resources: Resource[], except: readonly unknown[]): void {
  const spared = hashKey(except)
  for (const affected of resources.flatMap((resource) => [resource, ...(CROSS_INVALIDATES[resource] ?? [])])) {
    void queryClient.cancelQueries({
      queryKey: [PREFIX[affected]],
      type: 'active',
      predicate: ({ state, queryHash }) => state.data === undefined && queryHash !== spared,
    })
  }
}

/** The reads no invalidation reaches: Home, Analysis and the Record payment preview. */
const frozenReads = () => [keys.panel(), keys.analysisAll(), keys.paymentPreviewAll()]

/** Starts again the frozen reads on screen still on their first load: no invalidation reaches
 * them. One with data or an error is left alone. */
export function restartFrozenFirstLoads(queryClient: QueryClient): void {
  // Picked before cancelling: a cancelled query is `idle`.
  const running = new Set(
    frozenReads().flatMap((queryKey) =>
      queryClient.getQueryCache().findAll({
        queryKey,
        type: 'active',
        predicate: ({ state }) => state.data === undefined && state.fetchStatus !== 'idle',
      }),
    ),
  )
  void queryClient.cancelQueries({ predicate: (query) => running.has(query) })
  void queryClient.refetchQueries({ predicate: (query) => running.has(query) })
}

/** Reads again the frozen reads on screen, figures or not. An allow-list: a form being filled in,
 * Settings, the Onboarding and a deleted Sale are never read by it. */
export function rereadFrozenReads(queryClient: QueryClient): void {
  for (const queryKey of frozenReads()) void queryClient.refetchQueries({ queryKey, type: 'active' })
}

/** What a Sale's deletion changes, once it is known to be gone: the lists, its Customer and Stock.
 * The order matters. */
export function refreshAfterSaleDeletion(queryClient: QueryClient, saleId: string): void {
  // First: a first load kept running would answer the refetches below with what it read before.
  cancelFirstLoads(queryClient, ['sales', 'stock'], keys.sale(saleId))
  // `keys.sale(id)` is only marked stale: reading the deleted Sale again would answer 404.
  invalidateResource(queryClient, 'sales', { refetchType: 'none' })
  const [sales, id] = keys.sale(saleId)
  void queryClient.refetchQueries({
    queryKey: [sales],
    type: 'active',
    predicate: ({ queryKey }) => queryKey.length !== 2 || queryKey[1] !== id,
  })
  invalidateResource(queryClient, 'customers')
  invalidateResource(queryClient, 'stock')
  restartFrozenFirstLoads(queryClient)
}

/** A save that changed a Product's Unit: its name and prices read in that Unit (`varieties`),
 * and so do its quantities (`stock`). */
export function invalidateProductUnit(queryClient: QueryClient): void {
  invalidateResource(queryClient, 'varieties')
  invalidateResource(queryClient, 'stock')
}
