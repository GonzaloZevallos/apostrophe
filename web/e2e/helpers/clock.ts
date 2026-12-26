/**
 * The one place an e2e spec drives the page's clock (ADR-0043, amendment GH-2158);
 * `src/architecture/noWallClock.test.ts` refuses it anywhere else.
 *
 * A pause asks for an instant the running clock cannot have passed, so it is never worked out
 * from a read of the page or of the real clock while time runs. This module keeps the page's
 * instant itself, from the literal start, the literal stride and the steps it issued, and
 * fixes the next pause while the clock is not running: at install, and in `resume` before the
 * restart. A test cannot run longer than the stride, so neither can a stretch of running clock.
 *
 * The stride is not longer, not hours, because TanStack's `gcTime` is 5 minutes on this same
 * faked clock: a longer jump would drop cached reads the next screen opens from.
 */

import type { Page } from '@playwright/test'
import { test } from '../fixtures.js'

const START = new Date('2030-01-01T12:00:00Z')
const STRIDE_MS = 300_000
/** One step of a paused clock inside a poll. */
export const STEP_MS = 50

export interface PageClock {
  /** Jumps to the instant fixed for this pause, at most the stride ahead, and stops there. */
  pause(): Promise<void>
  /** Moves a paused clock `ms` forward, firing what falls due. */
  step(ms: number): Promise<void>
  /** Lets a paused clock run again. */
  resume(): Promise<void>
}

export async function installPageClock(page: Page): Promise<PageClock> {
  const { timeout } = test.info()
  if (timeout === 0 || timeout > STRIDE_MS) {
    throw new Error(
      `installPageClock: the test's timeout is ${timeout} ms; it must be from 1 to ${STRIDE_MS} ms, or the running clock could pass the instant of a pause`,
    )
  }
  await page.clock.install({ time: START })
  /** The page's instant while it is paused. */
  let instant = START.getTime()
  let nextPause = instant + STRIDE_MS
  return {
    async pause() {
      await page.clock.pauseAt(nextPause)
      instant = nextPause
    },
    async step(ms) {
      await page.clock.runFor(ms)
      instant += ms
    },
    async resume() {
      nextPause = instant + STRIDE_MS
      await page.clock.resume()
    },
  }
}
