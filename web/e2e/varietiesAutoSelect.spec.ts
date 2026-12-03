/**
 * Variedades' first-variety selection on a computer never takes over a tap the seller already
 * made (`VarietiesIndex.tsx`): leaving Variedades on the phone ("New product", the one link out of Products
 * that stays after D-69509906) while the viewport turns computer before the new screen has rendered
 * lands on the form, not on the first variety. The CPU is slowed through the browser's own throttling so the tap's render is
 * still pending when the viewport changes, the window the race needs (it made
 * `catalog.spec.ts` fail on a slower runner).
 */

import { VARIETY_NAME_LABEL } from './helpers/labels.js'
import { VARIETIES, VARIETY_NEW } from '../src/routes.js'
import { expectPath } from './helpers/url.js'
import { expect, test } from './fixtures.js'
import { expectToast } from './helpers/toast.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { uniqueTag } from './helpers/unique.js'

const PHONE = { width: 390, height: 844 }
const COMPUTER = { width: 1280, height: 720 }

test('a tap that leaves Variedades on the phone is not replaced when the viewport turns computer', async ({
  page,
  context,
}) => {
  await signUpNewBusiness(page, {
    businessName: `Selección ${uniqueTag()}`,
    email: `seleccion-${uniqueTag()}@example.com`,
  })
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())

  const cdp = await context.newCDPSession(page)
  for (let round = 0; round < 3; round++) {
    await page.setViewportSize(PHONE)
    await page.goto(VARIETIES)
    const leave = page.getByRole('link', { name: 'New product' })
    await leave.waitFor()
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 20 })
    await leave.click({ noWaitAfter: true })
    await page.setViewportSize(COMPUTER)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    await expectPath(page, VARIETY_NEW)
    await expect(page.getByLabel(VARIETY_NAME_LABEL, { exact: true })).toBeVisible()
    await expectPath(page, VARIETY_NEW)
  }
})
