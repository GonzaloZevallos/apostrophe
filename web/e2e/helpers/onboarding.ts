/**
 * The one way an e2e spec leaves an Onboarding step: press the button that ends it and wait
 * for the next screen's heading ("Done" included). Acting before that heading shows would
 * act on the step being left. The wait is the `expect` ceiling `playwright.config.ts` sets.
 */

import { expect } from '../fixtures.js'
import type { Page } from '@playwright/test'

export async function finishStep(page: Page, button: string, nextHeading: string): Promise<void> {
  await page.getByRole('button', { name: button, exact: true }).click()
  await expect(page.getByRole('heading', { name: nextHeading, exact: true })).toBeVisible()
}
