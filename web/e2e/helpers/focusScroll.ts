/**
 * The one scroll the app makes on its own, made to happen when the test says so.
 */

import type { Page } from '@playwright/test'

/**
 * A field that takes the focus is scrolled to the centre once the visual viewport settles
 * (`shell/keepFocusVisible.ts`): when the keyboard resizes it, or after a moment without a resize.
 * That scroll is the seller's, not the test's, so a resize is told here and it happens before the
 * test's own scroll or measurement rather than at some point during it. A test that scrolls once
 * and then checks calls this before the scroll, never between the two.
 *
 * It works only once the field has taken the focus, even if the focus has moved on since: before its
 * `focusin` nothing is listening, and the scroll can still come afterwards. Where the app focuses the
 * field, assert that first.
 */
export async function settleFocusScroll(page: Page): Promise<void> {
  await page.evaluate(() => window.visualViewport?.dispatchEvent(new Event('resize')))
}
