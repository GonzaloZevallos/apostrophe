/**
 * What the browser computes for a control's link line (`shared-controls.md`, "Enlaces de
 * texto"): an underline, a 1 px bottom box-shadow or a `::after` line. It reads the built
 * `web/dist`: after a CSS edit, `vite build` first, or the run sees the old rule.
 */

import type { Locator } from '@playwright/test'

import { expect } from '../fixtures.js'

const ONE_PIXEL_UNDERLINE = /\b0px 1px 0px 0px\b/

/** The look of the control and of every element inside it, since a line may sit on a span. */
async function lineLooks(control: Locator): Promise<{ line: string; shadow: string; after: string }[]> {
  await expect(control).toBeVisible()
  return control.evaluate((element) =>
    [element, ...element.querySelectorAll('*')].map((each) => {
      const style = getComputedStyle(each)
      return { line: style.textDecorationLine, shadow: style.boxShadow, after: getComputedStyle(each, '::after').content }
    }),
  )
}

export async function expectNoLine(control: Locator): Promise<void> {
  for (const look of await lineLooks(control)) {
    expect(look.line).toBe('none')
    expect(look.shadow).not.toMatch(ONE_PIXEL_UNDERLINE)
    expect(look.after).toBe('none')
  }
}

export async function expectTextLink(control: Locator): Promise<void> {
  const [look] = await lineLooks(control)
  expect(look?.line).toBe('underline')
  expect(look?.shadow).not.toMatch(ONE_PIXEL_UNDERLINE)
  expect(look?.after).toBe('none')
}
