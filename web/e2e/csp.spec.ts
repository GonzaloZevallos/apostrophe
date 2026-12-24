/**
 * The canary of the Content-Security-Policy gate (`cspViolations.ts`): on a page the app
 * serves, one violation is provoked from each of the two places contexts come from, and each
 * must reach the gate's sink. Each takes its own entry back, so the run's record stays
 * empty. A policy that stopped being sent, or a listener that stopped being installed,
 * turns this red. A screenshot comes first: had Playwright's own styling violated the
 * policy, the gate would fail the test.
 */

import type { Page } from '@playwright/test'
import { LOGIN } from '../src/routes.js'
import { takeViolation, type Violation } from './cspViolations.js'
import { expect, test, withToastRecorder } from './fixtures.js'

async function provokeAndTake(page: Page): Promise<void> {
  await page.goto(LOGIN)
  await expect(page.getByRole('button').first()).toBeVisible()
  await page.screenshot()
  await page.evaluate(() => {
    new Image().src = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='
  })
  const own = (violation: Violation): boolean => violation.directive === 'img-src' && violation.blocked === 'data'
  let taken: Violation | undefined
  await expect.poll(() => (taken ??= takeViolation(own)), 'the violation reaches the gate').toBeDefined()
  expect(Object.values(taken ?? {}).join(' ')).not.toContain(new URL(page.url()).host)
}

test('a violation on the page of a test is caught', async ({ page }) => {
  await provokeAndTake(page)
})

test('a violation in a context a spec opened is caught', async ({ browser, workerServer }) => {
  const context = await withToastRecorder(browser.newContext({ baseURL: workerServer.url }))
  await provokeAndTake(await context.newPage())
  await context.close()
})
