/**
 * `GET /catalog` and the one query that reads it (ADR-0022). This is the only module
 * that names the catalog query key or sets its options (`architecture/forbiddenApis.ts`
 * refuses any other that does): every reader mounts `catalogQueryOptions()`, so the
 * catalog is recomputed by the server on each mount and never replayed from a cache.
 */

import { queryOptions, type QueryClient } from '@tanstack/react-query'
import { get } from './client'
import { keys } from './keys'

export type CatalogVarietyState = 'in' | 'hidden' | 'no_price' | 'sold_out' | 'no_entries'

export interface CatalogVariety {
  product_id: number
  name: string
  emoji: string | null
  indica_share: number | null
  aroma: string | null
  description: string | null
  shown: boolean
  state: CatalogVarietyState
}

/** The language the app writes the Catalog in for Customers, apart from the app's own. */
export type CatalogLanguageChoice = 'english' | 'spanish'

export interface Catalog {
  text: string | null
  header: string
  footer: string
  catalog_language: CatalogLanguageChoice
  products: CatalogVariety[]
}

/** One row of `GET /catalog/archived`: an archived variety's stored catalog attributes (ADR-0032).
 * `GET /catalog` never lists an archived variety, so this list is the only place they are read. */
export interface ArchivedAttributes {
  product_id: number
  name: string
  shown: boolean
  emoji: string | null
  indica_share: number | null
  aroma: string | null
  description: string | null
}

/** The archived varieties' attributes, by name. A list: no parameter, no refusal. */
export function archivedCatalogQueryOptions() {
  return queryOptions({
    queryKey: keys.archivedCatalog(),
    queryFn: () => get<ArchivedAttributes[]>('/catalog/archived'),
  })
}

/** Always stale and never kept once nobody watches it: each mount asks the server again,
 * and neither a focus nor a reconnect recomputes it behind the seller's back. */
export function catalogQueryOptions() {
  return queryOptions({
    queryKey: keys.catalog(),
    queryFn: () => get<Catalog>('/catalog'),
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

/** A save's own answer becomes the query's data, so the screen shows what the server said. */
export function writeCatalog(queryClient: QueryClient, view: Catalog): void {
  queryClient.setQueryData(catalogQueryOptions().queryKey, view)
}
