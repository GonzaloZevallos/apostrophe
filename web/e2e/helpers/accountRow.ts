/**
 * The Account row a save has just recorded (Payment reveal), found by the id in the save's response.
 */

import type { Locator, Page } from '@playwright/test'
import { revealOffset } from '../../src/shell/revealPlan.js'
import { customerNewSaleLink } from './sale.js'

/** Starts listening for the Payment's save; call it before tapping Save, await it afterwards. */
export async function savedPaymentRow(page: Page): Promise<Locator> {
  const response = await page.waitForResponse((r) => r.request().method() === 'POST' && /\/customers\/\d+\/payments$/.test(r.url()))
  const saved: { payment: { id: number } } = await response.json()
  // What `accountRowKey` makes for a Payment. Its module cannot be imported here: its own imports
  // have no file extension, which the specs' module resolution refuses.
  return page.locator(`[data-account-row="payment-${saved.payment.id}"]`)
}

type Box = Pick<DOMRect, 'top' | 'bottom'>

async function boxOf(element: Locator): Promise<Box | null> {
  const box = (await element.count()) === 0 ? null : await element.boundingBox()
  return box === null || box.width === 0 || box.height === 0 ? null : { top: box.y, bottom: box.y + box.height }
}

/**
 * What is wrong with how the row is shown, one line each; `toast` is a notice it must not be under
 * either. `atOffset` also asks for the rule's offset: a restored page can show the row by chance.
 */
export async function rowProblems(
  page: Page,
  row: Locator,
  { toast, atOffset = false }: { toast?: string; atOffset?: boolean } = {},
): Promise<string[]> {
  const found = await boxOf(row)
  if (found === null) return ['the row is not on the page']
  const { y, height, width, maxY } = await page.evaluate(() => ({
    y: window.scrollY,
    height: window.innerHeight,
    width: window.innerWidth,
    maxY: document.documentElement.scrollHeight - window.innerHeight,
  }))
  const problems: string[] = []
  if (found.top < -1 || found.bottom > height + 1) problems.push(`the row is outside the viewport: ${found.top} to ${found.bottom}`)

  // The pinned footer is the box around its button.
  const pinned: [string, Locator][] = [['the pinned footer', customerNewSaleLink(page).locator('xpath=..')]]
  // The bottom bar is the phone's; a computer's navigation is the side rail.
  if (width < 900) pinned.push(['the bottom bar', page.getByRole('navigation', { name: 'Navigation' })])
  // The clear band, by the rule of `revealTarget.ts`: each box takes from the half its centre is in.
  const band = { top: 0, bottom: height }
  for (const [name, element] of pinned) {
    const box = await boxOf(element)
    if (box === null || box.bottom <= 0 || box.top >= height) continue
    if (found.top < box.bottom - 1 && found.bottom > box.top + 1) problems.push(`the row is under ${name}`)
    if ((box.top + box.bottom) / 2 < height / 2) band.top = Math.max(band.top, box.bottom)
    else band.bottom = Math.min(band.bottom, box.top)
  }
  const notice = toast === undefined ? null : await boxOf(page.getByText(toast, { exact: true }))
  if (notice !== null && found.top < notice.bottom - 1 && found.bottom > notice.top + 1) problems.push('the row is under the toast')

  if (atOffset) {
    const offset = revealOffset({ row: { top: found.top + y, bottom: found.bottom + y }, band, y: 0, maxY })
    const wanted = offset === 'stay' ? 0 : offset
    if (Math.abs(y - wanted) > 2) problems.push(`the page is at ${y}, not at ${wanted}`)
  }
  return problems
}
