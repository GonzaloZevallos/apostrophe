import { useSyncExternalStore } from 'use-sync-external-store/shim'

const NEVER_CHANGES = (): (() => void) => () => undefined

/**
 * The app's entry loads `use-sync-external-store` through `react-i18next`, and so does Recharts' Redux
 * binding. Without a user of it here the build would put it beside `ChartsImpl`, the `charts-vendor`
 * chunk would import it from there, and the two chunks would import each other: the harness would
 * measure a chunk graph the app does not have. This keeps the entry's use of it.
 */
export function EntryStoreUser(): null {
  useSyncExternalStore(NEVER_CHANGES, () => 0)
  return null
}
