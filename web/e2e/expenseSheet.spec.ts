/**
 * The expense form as a sheet on a phone (ADR-0062): a direct address to the new-expense form
 * opens it over Expenses, editing an expense in Expenses opens an in-page sheet, focus is in the
 * first field, and the action sits at the bottom of the sheet within the bottom inset. Roles,
 * names, text and URLs only.
 */

import { FRONT_HEADER } from '../src/api/frontHeader.js'
import type { Page } from '@playwright/test'
import { EXPENSE_NEW, EXPENSES } from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { businessToday } from './helpers/seed.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { expectToast } from './helpers/toast.js'

test.use({ viewport: { width: 390, height: 844 } })

/** Records "Bolsas" under the business's first category, dated on the business's own today. */
async function recordBolsas(page: Page): Promise<void> {
  const me = (await (await page.request.get('/auth/me')).json()) as { today: string }
  // A new business starts with its categories; the form lists them, so any one will do.
  const categories = (await (await page.request.get('/expense-categories')).json()) as { id: number }[]
  const id = categories[0]?.id
  if (id === undefined) throw new Error('a new business has no expense category')
  const recorded = await page.request.post('/expenses', {
    headers: FRONT_HEADER,
    data: { spent_on: me.today, category_id: id, amount: 4500, detail: 'Bolsas' },
  })
  expect(recorded.status()).toBe(201)
}

async function expectActionAtTheBottom(page: Page, dialogName: string): Promise<void> {
  const dialog = page.getByRole('dialog', { name: dialogName })
  const save = dialog.getByRole('button', { name: /^Save expense/ })
  await expect(save).toBeInViewport()
  // `.sheet__actions` ends at the sheet's bottom, and its own padding (one spacing step plus
  // `--inset-abajo`) is all that lies between the action and that edge.
  const padding = await page
    .locator('.sheet__actions')
    .evaluate((element) => parseFloat(getComputedStyle(element).paddingBottom))
  const sheet = await page.locator('.sheet').boundingBox()
  const action = await save.boundingBox()
  if (sheet === null || action === null) throw new Error('no box')
  const gap = sheet.y + sheet.height - (action.y + action.height)
  expect(Math.abs(gap - padding)).toBeLessThanOrEqual(1)
}

test('a direct address to Add expense opens the sheet over Expenses, focus in Amount', async ({ page }) => {
  await signUpNewBusiness(page)
  await recordBolsas(page)
  await page.goto(EXPENSE_NEW)

  const dialog = page.getByRole('dialog', { name: 'Add expense' })
  await expect(dialog).toBeVisible()
  await expect(page.getByLabel('Amount', { exact: true })).toBeFocused()
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeVisible()
  await expect(page.locator('.behind-pane')).toHaveAttribute('inert', '')
  await expect(page.locator('.behind-pane')).toContainText('Bolsas')
  await expectActionAtTheBottom(page, 'Add expense')
})

test('editing an expense opens an in-page sheet, focus in Amount, Delete above Save', async ({ page }) => {
  await signUpNewBusiness(page)
  await recordBolsas(page)
  await page.goto(EXPENSES)

  await page.getByRole('button', { name: /Bolsas/ }).click()

  const dialog = page.getByRole('dialog', { name: 'Edit expense' })
  await expect(dialog).toBeVisible()
  await expect(page.getByLabel('Amount', { exact: true })).toBeFocused()
  await expect(page.locator('.behind-pane')).toHaveCount(0)
  const del = dialog.getByRole('button', { name: 'Delete expense' })
  const save = dialog.getByRole('button', { name: /^Save expense/ })
  const deleteBox = await del.boundingBox()
  const saveBox = await save.boundingBox()
  if (deleteBox === null || saveBox === null) throw new Error('no box')
  expect(deleteBox.y + deleteBox.height).toBeLessThanOrEqual(saveBox.y)
  await expectActionAtTheBottom(page, 'Edit expense')
})

/** What the date row reads for `iso` against the business's `today`. */
function rowText(iso: string, today: string): string {
  const [year, month, day] = iso.split('-')
  if (iso === today) return `Today ${day}/${month}`
  return year === today.slice(0, 4) ? `${day}/${month}` : `${day}/${month}/${year}`
}

test('a later or empty date typed in Add expense is never sent, by Enter or by Save', async ({ page }) => {
  await signUpNewBusiness(page)
  const sent: { spent_on: string }[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/expenses') {
      sent.push(request.postDataJSON() as { spent_on: string })
    }
  })
  const today = await businessToday(page)
  const categories = (await (await page.request.get('/expense-categories')).json()) as { name: string }[]
  const category = categories[0]?.name
  if (category === undefined) throw new Error('a new business has no expense category')
  await page.goto(EXPENSE_NEW)
  const dialog = page.getByRole('dialog', { name: 'Add expense' })

  // Save must be enabled, or the form itself would block and this would prove nothing.
  await dialog.getByLabel('Amount', { exact: true }).fill('4500')
  await dialog.getByRole('button', { name: /^Category/ }).click()
  await page.getByRole('dialog', { name: 'Category options' }).getByRole('button', { name: category, exact: true }).click()
  const save = dialog.getByRole('button', { name: /^Save expense/ })
  await expect(save).not.toHaveAttribute('aria-disabled', 'true')

  // Chromium orders the parts by the browser's own language, not the context's: in CI it is month
  // first under es-AR. 12 December reads the same either way, and in 2096 it is after any today.
  const later = '12122096'
  const date = dialog.getByLabel('Date', { exact: true })
  await date.focus()
  await page.keyboard.type(later)
  await expect(date).toHaveValue('2096-12-12')
  await page.keyboard.press('Enter')
  await expect(dialog).toBeVisible()
  expect(sent).toEqual([])

  // The cursor is on the year: clear the three parts from there.
  for (const key of ['Delete', 'ArrowLeft', 'Delete', 'ArrowLeft', 'Delete']) await page.keyboard.press(key)
  await expect(date).toHaveValue('')
  await page.keyboard.press('Enter')
  await expect(dialog).toBeVisible()
  expect(sent).toEqual([])

  await page.keyboard.type(later)
  await expect(date).toHaveValue('2096-12-12')
  // Leaving the field brings the input back to the last accepted day, which the row shows.
  await date.blur()
  const shown = await dialog.getByText(/^(Today )?\d\d\/\d\d(\/\d{4})?$/).innerText()
  await expectToast(page, 'Expense saved', () => save.click())

  expect(sent).toHaveLength(1)
  const spentOn = sent[0]?.spent_on ?? ''
  expect(spentOn).not.toBe('2096-12-12')
  expect(spentOn <= today).toBe(true)
  expect(shown).toBe(rowText(spentOn, today))
})
