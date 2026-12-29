/**
 * The Account row a save has just recorded (Payment reveal), found by the id in the save's response,
 * and what is wrong with how it is shown.
 */

import type { Locator, Page, Request, Response } from '@playwright/test'
import { revealOffset } from '../../src/shell/revealPlan.js'
import { customerNewSaleLink } from './sale.js'

/** A save that records an Account row: its request, and the row the answer to it names. */
export interface SavedRow {
  isSave: (request: Request) => boolean
  rowOf: (page: Page, response: Response) => Promise<Locator>
}

export const paymentRow: SavedRow = {
  isSave: (request) => request.method() === 'POST' && /\/customers\/\d+\/payments$/.test(request.url()),
  async rowOf(page, response) {
    const saved: { payment: { id: number } } = await response.json()
    // What `accountRowKey` makes for a Payment. Its module cannot be imported here: its own imports
    // have no file extension, which the specs' module resolution refuses.
    return page.locator(`[data-account-row="payment-${saved.payment.id}"]`)
  },
}

/** For a spec on the running clock: listens for the Payment's save; call it before tapping Save. */
export async function savedPaymentRow(page: Page): Promise<Locator> {
  return paymentRow.rowOf(page, await page.waitForResponse((response) => paymentRow.isSave(response.request())))
}

export const saleRow: SavedRow = {
  isSave: (request) => request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/sales'),
  async rowOf(page, response) {
    const saved: { id: number } = await response.json()
    return page.locator(`[data-account-row="sale-${saved.id}"]`)
  },
}

type Box = Pick<DOMRect, 'top' | 'bottom'>

async function boxOf(element: Locator): Promise<Box | null> {
  const box = (await element.count()) === 0 ? null : await element.boundingBox()
  return box === null || box.width === 0 || box.height === 0 ? null : { top: box.y, bottom: box.y + box.height }
}

/**
 * What is wrong with how the row is shown, one line each; `toast` is a notice that must be up, with
 * the row not under it. `floats` says it floats over the page (a saved Sale's), so its whole box,
 * Undo included, also narrows the clear band; "Payment saved" is in the page's flow. `atOffset` also
 * asks for the rule's offset: a restored page can show the row by chance.
 */
export async function rowProblems(
  page: Page,
  row: Locator,
  { toast, floats = false, atOffset = false }: { toast?: string; floats?: boolean; atOffset?: boolean } = {},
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
  const notice = toast === undefined ? null : page.getByText(toast, { exact: true })
  const noticeBox = notice === null ? null : await boxOf(notice)
  if (notice !== null && noticeBox === null) problems.push('the toast is not on the page')
  // A floating toast is told by a status two boxes inside the one that floats.
  const floating: [string, Locator][] = notice !== null && floats ? [['the toast', notice.locator('xpath=../..')]] : []
  // The clear band, by the rule of `revealTarget.ts`: the footer and the bar take from the half of
  // the viewport their centre is in, then the toast from the half of what those left.
  const band = { top: 0, bottom: height }
  const narrow = async (boxes: [string, Locator][], middle: number): Promise<void> => {
    for (const [name, element] of boxes) {
      const box = await boxOf(element)
      if (box === null || box.bottom <= 0 || box.top >= height) continue
      if (found.top < box.bottom - 1 && found.bottom > box.top + 1) problems.push(`the row is under ${name}`)
      if ((box.top + box.bottom) / 2 < middle) band.top = Math.max(band.top, box.bottom)
      else band.bottom = Math.min(band.bottom, box.top)
    }
  }
  await narrow(pinned, height / 2)
  await narrow(floating, (band.top + band.bottom) / 2)
  if (!floats && noticeBox !== null && found.top < noticeBox.bottom - 1 && found.bottom > noticeBox.top + 1) {
    problems.push('the row is under the toast')
  }

  if (atOffset) {
    const offset = revealOffset({ row: { top: found.top + y, bottom: found.bottom + y }, band, y: 0, maxY })
    const wanted = offset === 'stay' ? 0 : offset
    if (Math.abs(y - wanted) > 2) problems.push(`the page is at ${y}, not at ${wanted}`)
  }
  return problems
}
