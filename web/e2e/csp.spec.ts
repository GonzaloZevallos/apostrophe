/**
 * The canary of the Content-Security-Policy gate (`cspViolations.ts`): one violation from each
 * place a context comes from, and each must reach the gate's sink. Each takes its own entry
 * back, so the run's record stays empty. A listener that stopped being installed turns its
 * test red. The `context` of `test` and one a spec opens are checked on a page the app serves,
 * so a policy that stopped being sent turns those two red too, and a screenshot comes first:
 * had Playwright's own styling violated the policy, the gate would fail the test. The
 * `context` of `gateTest` is checked on a page of its own, with an event the test raises.
 */

import type { Page } from '@playwright/test'
import { LOGIN } from '../src/routes.js'
import { takeViolation, type Violation } from './cspViolations.js'
import { expect, gateTest, test, withToastRecorder } from './fixtures.js'

async function takeProvoked(page: Page): Promise<void> {
  const own = (violation: Violation): boolean => violation.directive === 'img-src' && violation.blocked === 'data'
  let taken: Violation | undefined
  await expect.poll(() => (taken ??= takeViolation(own)), 'the violation reaches the gate').toBeDefined()
  expect(Object.values(taken ?? {}).join(' ')).not.toContain(new URL(page.url()).host)
}

async function provokeAndTake(page: Page): Promise<void> {
  await page.goto(LOGIN)
  await expect(page.getByRole('button').first()).toBeVisible()
  await page.screenshot()
  await page.evaluate(() => {
    new Image().src = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='
  })
  await takeProvoked(page)
}

test('a violation on the page of a test is caught', async ({ page }) => {
  await provokeAndTake(page)
})

test('a violation in a context a spec opened is caught', async ({ browser, workerServer }) => {
  const context = await withToastRecorder(browser.newContext({ baseURL: workerServer.url }))
  await provokeAndTake(await context.newPage())
  await context.close()
})

// `gateTest` starts no server, and only `app/browser_protection.py` writes a policy: the test
// serves an empty page and raises the event itself, so this checks the listener alone.
gateTest('a violation on the page of a test with the gate alone is caught', async ({ page }) => {
  const address = 'http://gate-only.invalid/'
  await page.route(address, (route) => route.fulfill({ contentType: 'text/html', body: '' }))
  await page.goto(address)
  await page.evaluate(() => {
    document.dispatchEvent(
      new SecurityPolicyViolationEvent('securitypolicyviolation', {
        blockedURI: 'data',
        disposition: 'enforce',
        documentURI: location.href,
        effectiveDirective: 'img-src',
        originalPolicy: '',
        statusCode: 200,
        violatedDirective: 'img-src',
      }),
    )
  })
  await takeProvoked(page)
})
