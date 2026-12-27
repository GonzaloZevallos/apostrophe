/** The cell matrix of the phone check: four sizes by two themes, and a context for each. */

import type { Browser, BrowserContext } from '@playwright/test'
import { mobileBaseUrl } from '../env.js'
import { withToastRecorder } from '../fixtures.js'
import { installLayoutKit } from './layout/kit.js'
import { installToolkit } from './toolkit.js'
import { PINNED_INSTANT } from '../../src/mobile-standard/pin.ts'
import { SIZES, THEMES, type Size, type Theme } from '../../src/mobile-standard/violation.ts'

export { SIZES, THEMES }
export type { Size, Theme }

export { PINNED_INSTANT }

export function viewportOf(size: Size): { width: number; height: number } {
  const [width, height] = size.split('x').map(Number)
  if (width === undefined || height === undefined) throw new Error(`bad size ${size}`)
  return { width, height }
}

/**
 * A phone context at `size`, with the front's clock fixed to the server's instant and the
 * system theme pinned light, the dark cell chosen only by an init script setting
 * `tema=oscuro` (a stored Dark wins over the system, so the cell never emulates a dark one). `storageState` is the seeded session, or an empty one for a signed-out screen.
 */
export async function newCell(
  browser: Browser,
  size: Size,
  theme: Theme,
  storageState: string | { cookies: []; origins: [] },
): Promise<BrowserContext> {
  const context = await withToastRecorder(browser.newContext({
    baseURL: mobileBaseUrl(),
    viewport: viewportOf(size),
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    storageState,
    // Nothing stored is Automatic, which follows the system: the light cell pins it light.
    colorScheme: 'light',
  }))
  await context.clock.setFixedTime(PINNED_INSTANT)
  await context.addInitScript(installToolkit)
  await context.addInitScript(installLayoutKit)
  if (theme === 'oscuro') {
    await context.addInitScript(() => {
      localStorage.setItem('tema', 'oscuro')
    })
  }
  return context
}
