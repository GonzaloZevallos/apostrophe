/**
 * The shared date field on a device set to en-US, whose own date input writes the month first: the
 * field's text is "Today dd/mm", dd/mm or dd/mm/aaaa, and the input's text is never visible.
 *
 * The device is the `dates-en-us` project of `playwright.config.ts` (`en-US`, 390x844): a spec never
 * sets its own locale (ADR-0040), so no `test.use` here. A form that moves to the field adds one entry
 * to `FORMS`, whose date must accept any past day.
 */

import type { Locator, Page } from '@playwright/test'
import { EXPENSE_NEW } from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { businessToday } from './helpers/seed.js'
import { signUpNewBusiness } from './helpers/signup.js'

/** A form with the shared date field: `open` goes to it and returns the part of the page holding it. */
interface DateForm {
  name: string
  open: (page: Page) => Promise<Locator>
}

const FORMS: DateForm[] = [
  {
    name: 'Add expense',
    open: async (page) => {
      await page.goto(EXPENSE_NEW)
      return page.getByRole('dialog', { name: 'Add expense' })
    },
  },
]

for (const form of FORMS) {
  test(`${form.name} writes its date day first, and hides the input's own text`, async ({ page }) => {
    await signUpNewBusiness(page)
    const [year = '', month = '', day = ''] = (await businessToday(page)).split('-')
    const scope = await form.open(page)
    const date = scope.getByLabel('Date', { exact: true })

    await expect(scope.getByText(`Today ${day}/${month}`, { exact: true })).toBeVisible()
    await expect(date).toHaveCSS('-webkit-text-fill-color', 'rgba(0, 0, 0, 0)')

    // The suite's clock is anchored well past 2 January, so this is an earlier day of the year.
    await date.fill(`${year}-01-02`)
    await expect(scope.getByText('02/01', { exact: true })).toBeVisible()

    await date.fill(`${Number(year) - 1}-10-15`)
    await expect(scope.getByText(`15/10/${Number(year) - 1}`, { exact: true })).toBeVisible()
    await expect(date).toHaveCSS('-webkit-text-fill-color', 'rgba(0, 0, 0, 0)')
  })
}
