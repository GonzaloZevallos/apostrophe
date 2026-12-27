/**
 * The unavailable main button as a person sees it (`docs/product/unavailable-button.md`), on the
 * built front, in light and dark: its words stay at 4.5:1 or better, opacity included, and its
 * fill is not the one the same button has once it can be used. One form disables it natively
 * (the withdrawal) and one only with `aria-disabled` (the expense). Neither form is submitted.
 */

import type { Locator, Page } from '@playwright/test'
import { EXPENSE_NEW, WITHDRAWAL_NEW } from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { effectiveRatio, ink, type Ink } from './helpers/ink.js'
import { seedRecords, signUp } from './helpers/seed.js'
import { fillWithdrawalQuantity, pickWithdrawalReason, pickWithdrawalVariety } from './helpers/stockVariety.js'

test.use({ viewport: { width: 390, height: 844 } })

const THEMES = ['claro', 'oscuro'] as const

async function setTheme(page: Page, theme: (typeof THEMES)[number]): Promise<void> {
  await page.evaluate((value) => document.documentElement.setAttribute('data-tema', value), theme)
}

/** The fill the button rests on: the first one painted by an ancestor (the sheet's action row). */
async function backdropOf(button: Locator): Promise<string> {
  return button.evaluate((element) => {
    for (let node = element.parentElement; node !== null; node = node.parentElement) {
      const { backgroundColor } = getComputedStyle(node)
      if (backgroundColor !== 'rgba(0, 0, 0, 0)') return backgroundColor
    }
    throw new Error('nothing is painted under the button')
  })
}

async function readableInk(page: Page, button: Locator): Promise<Ink> {
  const look = await ink(page, button)
  expect(effectiveRatio(look, await backdropOf(button)), 'the unavailable button').toBeGreaterThanOrEqual(4.5)
  return look
}

for (const theme of THEMES) {
  test(`the withdrawal's disabled Save is readable and unlike the usable one (${theme})`, async ({ page }) => {
    await signUp(page, `unavailable-withdrawal-${theme}`)
    await seedRecords(page, 'Carla Cobrar')
    await page.goto(WITHDRAWAL_NEW)
    await setTheme(page, theme)

    const dialog = page.getByRole('dialog', { name: 'Take from stock' })
    const save = dialog.getByRole('button', { name: 'Save the withdrawal' })
    await expect(save).toBeDisabled()
    const unavailable = await readableInk(page, save)

    await pickWithdrawalReason(page, 'Marketing')
    await pickWithdrawalVariety(page, 'Rosa')
    await fillWithdrawalQuantity(page, 1, '1')
    await expect(save).toBeEnabled()

    expect((await ink(page, save)).backgroundColor).not.toBe(unavailable.backgroundColor)
  })

  test(`the expense's aria-disabled Save is readable and unlike the usable one (${theme})`, async ({ page }) => {
    await signUp(page, `unavailable-expense-${theme}`)
    const categories = (await (await page.request.get('/expense-categories')).json()) as { name: string }[]
    const category = categories[0]?.name
    if (category === undefined) throw new Error('a new business has no expense category')
    await page.goto(EXPENSE_NEW)
    await setTheme(page, theme)

    const dialog = page.getByRole('dialog', { name: 'Add expense' })
    const save = dialog.getByRole('button', { name: /^Save expense/ })
    await expect(save).toHaveAttribute('aria-disabled', 'true')
    await expect(save).not.toHaveAttribute('disabled')
    const unavailable = await readableInk(page, save)

    await dialog.getByLabel('Amount', { exact: true }).fill('4500')
    await dialog.getByRole('button', { name: /^Category/ }).click()
    await page.getByRole('dialog', { name: 'Category options' }).getByRole('button', { name: category, exact: true }).click()
    await expect(save).not.toHaveAttribute('aria-disabled', 'true')

    expect((await ink(page, save)).backgroundColor).not.toBe(unavailable.backgroundColor)
  })
}
