/**
 * A button with an icon and a word keeps the same space left and right of its content, also with
 * the text at 130 % on a 320 px phone (`docs/product/shared-controls.md`), measured in a real
 * browser: jsdom lays nothing out. The bar's + is the icon-only button and takes no padding.
 */

import type { Locator, Page } from '@playwright/test'
import { EXPENSE_CATEGORIES, HOME, ONBOARDING_STOCK, WITHDRAWAL_NEW } from '../src/routes.js'
import { expect, test } from './fixtures.js'
import { newSaleEntry } from './helpers/chrome.js'
import { signUpNewBusiness } from './helpers/signup.js'
import { PHONE_CONTEXT, TEXT_SCALE, TOLERANCE, applyTextScale, expectTextScaled } from './helpers/textScale.js'

/** `--espacio-lg`. */
const SIDE_PADDING = 16
/** `--plus-size`. */
const PLUS_BOX = 52

test.use({ ...PHONE_CONTEXT, viewport: { width: 320, height: 700 } })

async function expectEvenSides(page: Page, button: Locator, where: string): Promise<void> {
  await expect(button).toBeVisible()
  await expectTextScaled(page, await applyTextScale(page, 'body', TEXT_SCALE), TEXT_SCALE)
  const box = await button.evaluate((element) => {
    const style = getComputedStyle(element)
    const outer = element.getBoundingClientRect()
    // The drawn content is the icon and each line of text: a wrapper's own box would fill the
    // button and hide uneven sides.
    const range = document.createRange()
    const rects = [...element.querySelectorAll('svg')].map((icon) => icon.getBoundingClientRect())
    const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    for (let text = texts.nextNode(); text !== null; text = texts.nextNode()) {
      range.selectNodeContents(text)
      rects.push(...range.getClientRects())
    }
    const content = {
      left: Math.min(...rects.map((rect) => rect.left)),
      right: Math.max(...rects.map((rect) => rect.right)),
      top: Math.min(...rects.map((rect) => rect.top)),
      bottom: Math.max(...rects.map((rect) => rect.bottom)),
    }
    return {
      paddingLeft: parseFloat(style.paddingLeft),
      paddingRight: parseFloat(style.paddingRight),
      left: content.left - outer.left,
      right: outer.right - content.right,
      above: content.top - outer.top,
      below: outer.bottom - content.bottom,
    }
  })
  expect(box.paddingLeft, `${where}: left padding`).toBeGreaterThanOrEqual(SIDE_PADDING)
  expect(box.paddingRight, `${where}: right padding`).toBeGreaterThanOrEqual(SIDE_PADDING)
  expect(box.left, `${where}: space left of the content`).toBeGreaterThanOrEqual(SIDE_PADDING - TOLERANCE)
  expect(box.right, `${where}: space right of the content`).toBeGreaterThanOrEqual(SIDE_PADDING - TOLERANCE)
  expect(Math.abs(box.left - box.right), `${where}: left and right differ`).toBeLessThanOrEqual(1)
  expect(box.above, `${where}: content above the button`).toBeGreaterThanOrEqual(-TOLERANCE)
  expect(box.below, `${where}: content below the button`).toBeGreaterThanOrEqual(-TOLERANCE)
}

test('buttons with an icon and a word keep even sides at 130 % text, and the + keeps no padding', async ({ page }) => {
  await signUpNewBusiness(page)
  const made = await page.request.post('/api/products', { data: { name: 'Rosa' } })
  expect(made.ok(), await made.text()).toBe(true)

  await page.goto(HOME)
  const plus = newSaleEntry(page)
  await expect(plus).toBeVisible()
  expect(
    await plus.evaluate((element) => ({
      width: element.getBoundingClientRect().width,
      height: element.getBoundingClientRect().height,
      padding: getComputedStyle(element).padding,
    })),
  ).toEqual({ width: PLUS_BOX, height: PLUS_BOX, padding: '0px' })

  await page.goto(EXPENSE_CATEGORIES)
  await expectEvenSides(page, page.getByRole('button', { name: 'Category', exact: true }), '+ Category')

  await page.goto(ONBOARDING_STOCK)
  await expectEvenSides(page, page.getByRole('button', { name: 'Back', exact: true }), '‹ Back')

  await page.goto(WITHDRAWAL_NEW)
  await expectEvenSides(
    page,
    page.getByRole('dialog', { name: 'Take from stock' }).getByRole('button', { name: 'Add another product' }),
    '+ Add another product',
  )
})
