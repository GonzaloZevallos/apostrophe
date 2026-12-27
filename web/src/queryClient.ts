/**
 * The single `QueryClient` the app renders with (plan, "Server state"). A 401 from
 * any gated query or mutation is a session boundary (plan, "Session"; invariants): it
 * clears the cache and sends the person back to Entrar, through the same
 * `handleUnauthorized` every other boundary uses — not a per-screen concern, so a
 * screen subtask's own saves and deletes get it for free from mounting under the
 * gated layout, without wiring a 401 check into every mutation.
 *
 * `handleUnauthorized` needs the current path and a navigate function; neither lives
 * outside the router, so `setCurrentPath`/`setNavigate` let the router keep them
 * current (`Root.tsx`'s `RouterSync`). Before the router has mounted once, there is no
 * navigate function yet and a 401 does nothing — the same as on a public route.
 *
 * Every failure of a query or a mutation also goes to `reportUnexpected` first, which sends a Front
 * report for a bug and none for what the product already answers for.
 */

import { HOME } from './routes.ts'
import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError } from './api/client.ts'
import { reportUnexpected } from './errorReports/report.ts'
import { handleUnauthorized } from './session.ts'

let currentPath = HOME
let navigateRef: ((path: string) => void) | null = null

export function setCurrentPath(path: string): void {
  currentPath = path
}

export function setNavigate(fn: (path: string) => void): void {
  navigateRef = fn
}

function onError(error: unknown): void {
  reportUnexpected(error)
  if (error instanceof ApiError && error.status === 401 && navigateRef !== null) {
    handleUnauthorized({ queryClient, navigate: navigateRef }, currentPath)
  }
}

export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  // No silent background retry: the product retries only when the user asks. The
  // `online` event (`useOnline.ts`) only flips a flag, it refetches nothing, and
  // "Sin conexión" promises no automatic retry. Without this, a gated query's error
  // state (`GatedLayout`'s "Sin conexión"/generic retry) would only appear after
  // react-query's default few seconds of retries.
  defaultOptions: { queries: { retry: false } },
})
