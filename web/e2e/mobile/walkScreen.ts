/**
 * One visit of one screen in one cell, loaded or with the API held. It returns the
 * `Violation`s found and never throws for what it cannot reach: a registry step whose text
 * is missing, or a signed-in screen the app bounces to Entrar, is recorded as `unreachable`
 * with an empty target (a page rule), and so is a loaded page whose path no registry row
 * matches, since no kind says which chrome it owes.
 */

import type { Bundle } from '../../src/i18n/resolve.ts'
import { LOGIN } from '../../src/routes.ts'
import type { Page } from '@playwright/test'
import { expectationFor } from '../../src/mobile-standard/chrome.ts'
import { ROUTE_REGISTRY } from '../../src/mobile-standard/registry.ts'
import type { WalkState } from '../../src/mobile-standard/states.ts'
import type { Violation } from '../../src/mobile-standard/violation.ts'
import { collect, pageViolation, type CellId } from './collect.js'
import { runChrome } from './collectChrome.js'
import { guardWrites, holdApi, holdReads, stubReads, type Held } from './network.js'
import { asScreen } from './states.js'
import { open, painted, runSteps, settle, type Facts, type WalkScreen } from './walk.js'

/** How long a held screen has to ask for its data before it counts as asking for none. */
const FETCH_WAIT_MS = 300

export async function walkScreen(
  page: Page,
  screen: WalkScreen,
  cell: CellId,
  held: boolean,
  facts: Facts,
  bundle: Bundle,
  holdPath?: RegExp,
  refetch?: WalkState['refetch'],
): Promise<Violation[]> {
  const found: Violation[] = []
  const hold = held ? await holdApi(page.context()) : null
  // A state that names one read walks it held first, then loaded: the loading state of one field.
  const readHold = holdPath === undefined || held ? null : await holdReads(page.context(), holdPath)
  let refetchHold: Held | null = null
  try {
    await open(page, screen, facts)
    if (readHold !== null) {
      await painted(page)
      if (await readHold.whenHeld(FETCH_WAIT_MS)) found.push(...(await collect(page, 'loading', cell)))
      await readHold.release()
    }
    // A screen that asks for nothing has no loading state to read.
    let fetched = false
    if (hold !== null) {
      await painted(page)
      fetched = await hold.whenHeld(FETCH_WAIT_MS)
      if (fetched) found.push(...(await collect(page, 'loading', cell)))
      await page.evaluate(() => {
        if (window.__phone !== undefined) window.__phone.releasedAt = performance.now()
      })
      await hold.release()
    }
    await settle(page)
    if (!screen.signedOut && new URL(page.url()).pathname.startsWith(LOGIN)) {
      return [...found, pageViolation(cell, 'unreachable')]
    }
    if (hold !== null && fetched) found.push(...(await collect(page, 'released', cell)))
    if (hold === null) {
      if (!(await runSteps(page, screen, facts, bundle))) return [pageViolation(cell, 'unreachable')]
      found.push(...(await collect(page, 'loaded', cell)))
      // The kind is read where the steps left the page: a sheet keeps its screen's path, a form route has its own row.
      const expectation = expectationFor(screen.signedOut, new URL(page.url()).pathname, ROUTE_REGISTRY)
      if (expectation === null) found.push(pageViolation(cell, 'unreachable'))
      else found.push(...(await runChrome(page, cell, expectation)))
      if (refetch !== undefined) {
        // A later GET held across the refetch's steps. The form stays drawn, so it is no held first load: only the release
        // is judged, unless `heldVisible` names what the held screen owes, which the `loaded` collectors then read.
        refetchHold = await holdReads(page.context(), refetch.holds)
        if (!(await runSteps(page, { ...screen, steps: refetch.steps }, facts, bundle))) {
          return [...found, pageViolation(cell, 'unreachable')]
        }
        if (!(await refetchHold.whenHeld(FETCH_WAIT_MS))) return [...found, pageViolation(cell, 'unreachable')]
        if (refetch.heldVisible !== undefined) {
          if (!(await runSteps(page, { ...screen, steps: [{ wait: refetch.heldVisible }] }, facts, bundle))) {
            return [...found, pageViolation(cell, 'unreachable')]
          }
          found.push(...(await collect(page, 'loaded', cell)))
        }
        await page.evaluate(() => {
          if (window.__phone !== undefined) window.__phone.releasedAt = performance.now()
        })
        await refetchHold.release()
        await settle(page)
        found.push(...(await collect(page, 'released', cell)))
      }
    }
  } finally {
    if (hold !== null) await hold.release()
    if (readHold !== null) await readHold.release()
    if (refetchHold !== null) await refetchHold.release()
  }
  return found
}

/**
 * Visits one state loaded, with the answers it is given in place of the backend's: its
 * stubbed writes (every other write is still aborted) and its stubbed GETs, taken off
 * again when the visit ends so the next screen sees the real server.
 */
export async function walkState(
  page: Page,
  state: WalkState,
  cell: CellId,
  facts: Facts,
  bundle: Bundle,
): Promise<Violation[]> {
  const context = page.context()
  const undoWrites = await guardWrites(context, state.writes ?? [])
  const undoReads = await stubReads(context, state.reads ?? [])
  try {
    return await walkScreen(page, asScreen(state), cell, false, facts, bundle, state.holds, state.refetch)
  } finally {
    await undoReads()
    await undoWrites()
  }
}
