/**
 * What a form's pinned main button must do on a phone (`PinnedActions`), for any form that uses
 * it: the helpers take the page and locators and name no screen. The row is found from the
 * button, as its parent; the row's parent is the fixed container.
 */

import type { Locator, Page } from '@playwright/test'
import { expect } from '../fixtures.js'

/** The least room between the button and any edge or neighbour. */
const GAP = 8
/** How much shorter the viewport gets for a keyboard: well over `KEYBOARD_GAP_PX`. */
const KEYBOARD = 300

const rowOf = (button: Locator): Locator => button.locator('xpath=..')

const rect = (locator: Locator) =>
  locator.evaluate((element) => {
    const { top, right, bottom, left, height } = element.getBoundingClientRect()
    return { top, right, bottom, left, height }
  })

const containerPosition = (button: Locator) =>
  rowOf(button).evaluate((row) => (row.parentElement === null ? '' : getComputedStyle(row.parentElement).position))

/** The space the page reserves at the bottom for the pinned row, as CSS resolves it. */
const reserved = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--pinned-actions-share').trim())

export async function scrollToEnd(page: Page): Promise<void> {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
}

/** The button is fixed at the bottom, whole, uncovered and clear of the viewport's edges. */
export async function expectPinnedAtBottom(page: Page, button: Locator): Promise<void> {
  expect(await containerPosition(button)).toBe('fixed')
  const size = page.viewportSize() ?? { width: 0, height: 0 }
  const box = await rect(button)
  expect(box.top, 'button top').toBeGreaterThanOrEqual(0)
  expect(box.left, 'room at the left').toBeGreaterThanOrEqual(GAP)
  expect(size.width - box.right, 'room at the right').toBeGreaterThanOrEqual(GAP)
  expect(size.height - box.bottom, 'room below').toBeGreaterThanOrEqual(GAP)
  const row = await rect(rowOf(button))
  expect(Math.abs(row.bottom - size.height), 'the row ends at the bottom edge').toBeLessThanOrEqual(1)
  const reached = await button.evaluate((element) => {
    const { left, top, width, height } = element.getBoundingClientRect()
    const hit = document.elementFromPoint(left + width / 2, top + height / 2)
    return hit !== null && element.contains(hit)
  })
  expect(reached, 'the button is not covered').toBe(true)
}

/** The reserved space is the row's rendered height, rounded up (headless has no safe area). */
export async function expectReservesRow(page: Page, button: Locator): Promise<void> {
  const row = await rect(rowOf(button))
  await expect.poll(() => reserved(page)).toBe(`${Math.ceil(row.height)}px`)
}

/** `content` is seen whole, and ends far enough above the button. */
export async function expectEndsAboveRow(content: Locator, button: Locator): Promise<void> {
  const box = await rect(content)
  expect(box.top, 'content top').toBeGreaterThanOrEqual(0)
  expect(box.bottom, 'content ends above the row').toBeLessThanOrEqual((await rect(rowOf(button))).top)
  expect((await rect(button)).top - box.bottom, 'room above the button').toBeGreaterThanOrEqual(GAP)
}

export async function expectNoOverlap(one: Locator, other: Locator): Promise<void> {
  const a = await rect(one)
  const b = await rect(other)
  const apart = a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left
  expect(apart, `no overlap: ${JSON.stringify(a)} and ${JSON.stringify(b)}`).toBe(true)
}

/** The row around the button, to check what floats against it. */
export const pinnedRow = rowOf

/**
 * A text keyboard over `field`: it takes focus and the viewport shrinks, as Android does. The row
 * is then back in the form, reserving nothing, and the field is in view.
 */
export async function openKeyboard(page: Page, field: Locator, button: Locator): Promise<void> {
  const size = page.viewportSize() ?? { width: 0, height: 0 }
  await field.focus()
  await page.setViewportSize({ width: size.width, height: size.height - KEYBOARD })
  await expect(page.locator('[data-teclado="abierto"]').first()).toBeVisible()
  expect(await containerPosition(button)).toBe('static')
  await expect.poll(() => reserved(page)).toBe('0px')
  await expect(field).toBeInViewport({ ratio: 1 })
}
