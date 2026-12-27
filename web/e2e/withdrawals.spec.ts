/**
 * Stock withdrawals' own end-to-end run (PRD metric "No curl"): a seller records a
 * withdrawal from Products' "Take from stock" and one from a variety's page, edits one and deletes one, and reads
 * Marketing and Own use on Inicio (Semana and Mes, never Hoy) and on Análisis,
 * through the built front alone, against the real backend.
 *
 * Rosa's only lot is 50 g for $ 20.000 ($ 400 the gram), so each line's cost is its grams
 * times 400: the promotion ends at 4 g ($ 1.600) and the own use at 2 g ($ 800).
 */

import { FRONT_HEADER } from '../src/api/frontHeader.js'
import { PRODUCT_LABEL, STOCK_COST_LABEL, VARIETY_NAME_LABEL } from './helpers/labels.js'
import { expect, test } from './fixtures.js'
import { openStockSegment } from './helpers/stockSegment.js'
import { expectToast } from './helpers/toast.js'
import { fillWithdrawalQuantity, pickStockVariety, pickWithdrawalReason, pickWithdrawalVariety } from './helpers/stockVariety.js'
import { stockEntryQuantity } from './helpers/stockEntryQuantity.js'
import { HOME, VARIETIES, WITHDRAWAL, WITHDRAWAL_NEW, pathTo } from '../src/routes.js'
import { watchConsole } from './console.js'
import { openAnalysis, openTakeFromStock } from './helpers/openScreens.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { uniqueTag } from './helpers/unique.js'
import { pickGram } from './helpers/soldBy.js'

test('a seller records, edits and deletes withdrawals and reads Marketing and Own use', async ({
  page,
}) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)

  const businessName = `Flores del Retiro ${uniqueTag()}`
  await signUpNewBusiness(page, { businessName, email: `duena-retiro-${uniqueTag()}@example.com` })
  await expect(page.locator('.encabezado__negocio')).toHaveText(businessName)

  // A variety with one lot: 50 g for $ 20.000.
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: 'New product' }).click()
  await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
  await pickGram(page)
  await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
  await page.goto(VARIETIES)
  await openStockSegment(page)
  await page.getByRole('link', { name: '+ Stock entry' }).click()
  await pickStockVariety(page, 'Rosa')
  await (await stockEntryQuantity(page, 'Rosa')).fill('50')
  await page.getByLabel(STOCK_COST_LABEL, { exact: true }).fill('20000')
  await expectToast(page, 'Entry saved', () => page.getByRole('button', { name: 'Save the entry' }).click())

  // From Products' "Take from stock": a promotion of 5 g. The reason has no default, so saving waits for it.
  await openTakeFromStock(page)
  await pickWithdrawalVariety(page, 'Rosa')
  await fillWithdrawalQuantity(page, 1, '5')
  await expect(page.getByRole('button', { name: 'Save the withdrawal' })).toBeDisabled()
  await pickWithdrawalReason(page, 'Marketing')
  await expectToast(page, 'Withdrawal saved', () => page.getByRole('button', { name: 'Save the withdrawal' }).click())

  // From the variety's page: an own use of 2 g, with the variety already chosen.
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: /Rosa/ }).click()
  await expect(page.getByText(/−5\sg/)).toBeVisible()
  // The variety's own "Take from stock" (the list beside it carries one with no product).
  await page.locator(`a[href*="${WITHDRAWAL_NEW}?variety="]`, { hasText: 'Take from stock' }).click()
  await expect(page.getByRole('group', { name: PRODUCT_LABEL, exact: true }).getByRole('button')).toContainText('Rosa')
  await pickWithdrawalReason(page, 'Own use')
  await fillWithdrawalQuantity(page, 1, '2')
  await expectToast(page, 'Withdrawal saved', () => page.getByRole('button', { name: 'Save the withdrawal' }).click())
  await expect(page.getByText(/−2\sg/)).toBeVisible()

  // A third one, a promotion of 1 g, to delete.
  await openTakeFromStock(page)
  await pickWithdrawalVariety(page, 'Rosa')
  await fillWithdrawalQuantity(page, 1, '1')
  await pickWithdrawalReason(page, 'Marketing')
  await expectToast(page, 'Withdrawal saved', () => page.getByRole('button', { name: 'Save the withdrawal' }).click())

  // Delete it from its detail, after "Before deleting".
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: /Rosa/ }).click()
  await page.getByRole('link', { name: /−1\sg/ }).click()
  await expect(page).toHaveURL(/\/withdrawals\/\d+$/)
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Before deleting')).toBeVisible()
  await expect(page.getByText(/1\sg go back to stock\./)).toBeVisible()
  await expectToast(page, 'Withdrawal deleted', () => page.getByRole('button', { name: 'Yes, delete it' }).click())

  // Edit the 5 g promotion down to 4 g; saving is confirmed first.
  await page.goto(VARIETIES)
  await page.getByRole('link', { name: /Rosa/ }).click()
  await expect(page.getByRole('link', { name: /−1\sg/ })).toHaveCount(0)
  await page.getByRole('link', { name: /−5\sg/ }).click()
  await page.getByRole('link', { name: 'Edit' }).click()
  await fillWithdrawalQuantity(page, 1, '4')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expectToast(page, 'Withdrawal saved', () => page.getByRole('button', { name: 'Yes, save' }).click())

  // Inicio: Hoy shows neither line; Semana and Mes show both, at lot cost.
  await page.goto(HOME)
  await expect(page.getByText('You sold today')).toBeVisible()
  await expect(page.getByText('Marketing')).toHaveCount(0)
  await expect(page.getByText('Own use')).toHaveCount(0)
  for (const [tab, heading] of [
    ['Week', 'You sold this week'],
    ['Month', 'You sold this month'],
  ] as const) {
    await page.getByRole('button', { name: tab, exact: true }).click()
    await expect(page.getByText(heading)).toBeVisible()
    const promotion = page.getByRole('group', { name: 'Marketing', exact: true })
    await expect(promotion).toContainText('$ 1.600')
    const ownUse = page.getByRole('group', { name: 'Own use', exact: true })
    await expect(ownUse).toContainText('$ 800')
    await expect(page.getByRole('group', { name: 'Cost of goods sold', exact: true })).toContainText(
      '$ 0',
    )
  }

  // Análisis: the same two figures, apart from Stock shortfall.
  await openAnalysis(page)
  await expect(page.getByText('Marketing $ 1.600').first()).toBeVisible()
  await expect(page.getByText('Own use $ 800').first()).toBeVisible()

  expect(consoleMessages).toEqual([])
})


test('a withdrawal of 2 kg and 3 u reads each line in its Unit, the Total "3 u · 2 kg" and the same total in the confirmation', async ({
  page,
}) => {
  const consoleMessages: string[] = []
  watchConsole(page, consoleMessages)
  await signUpNewBusiness(page, { email: `duena-unidades-${uniqueTag()}@example.com` })

  // Two fresh Products; their Units are set before any Stock entry (after one, the API answers product.unit_locked).
  const ids: number[] = []
  for (const [name, unit] of [
    ['Harina', 'kilogram'],
    ['Velas', 'unit'],
  ] as const) {
    const registered = await page.request.post('/api/products', { headers: FRONT_HEADER, data: { name } })
    expect(registered.status()).toBe(201)
    const { id } = (await registered.json()) as { id: number }
    const edited = await page.request.patch(`/api/products/${id}`, { headers: FRONT_HEADER, data: { name, unit } })
    expect(edited.status()).toBe(200)
    const opening = await page.request.post('/stock/entries', {
      headers: FRONT_HEADER,
      data: { product_id: id, origin: 'opening_stock', quantity: '10' },
    })
    expect(opening.status()).toBe(201)
    ids.push(id)
  }
  const reasons = (await (await page.request.get('/api/withdrawal-reasons')).json()) as { id: number }[]
  const reason = reasons[0]
  if (reason === undefined) throw new Error('a new business has no withdrawal reasons')
  const recorded = await page.request.post('/stock/withdrawals', {
    headers: FRONT_HEADER,
    data: {
      reason_id: reason.id,
      lines: [
        { product_id: ids[0], quantity: '2' },
        { product_id: ids[1], quantity: '3' },
      ],
    },
  })
  expect(recorded.status()).toBe(201)
  const { id: withdrawalId } = (await recorded.json()) as { id: number }

  await page.goto(pathTo(WITHDRAWAL, { id: withdrawalId }))
  const lines = page.getByRole('list', { name: 'Products' })
  await expect(lines.getByRole('listitem').filter({ hasText: 'Harina' })).toContainText(/2\skg/)
  await expect(lines.getByRole('listitem').filter({ hasText: 'Velas' })).toContainText(/3\su/)
  await expect(page.getByText(/^3\su · 2\skg$/)).toBeVisible()
  await page.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText(/3\su · 2\skg go back to stock\./)).toBeVisible()
  expect(consoleMessages).toEqual([])
})
