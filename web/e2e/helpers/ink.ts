/** The contrast the eye gets from a control, read from its computed look. */

import { composite, contrastRatio, parseColour } from '../../src/test/contrast.js'
import type { Locator, Page } from '@playwright/test'

/** What the eye gets from a control: its fill and its ink, both shown at its `opacity`. */
export interface Ink {
  backgroundColor: string
  color: string
  opacity: string
}

export async function ink(page: Page, selector: string | Locator): Promise<Ink> {
  const target = typeof selector === 'string' ? page.locator(selector) : selector
  return target.first().evaluate((element) => {
    const { backgroundColor, color, opacity } = getComputedStyle(element)
    return { backgroundColor, color, opacity }
  })
}

/** The ratio the eye gets from a control that rests on `backdrop` (an opaque background). */
export function effectiveRatio(look: Ink, backdrop: string): number {
  const opacity = Number(look.opacity)
  const fill = composite(parseColour(look.backgroundColor), opacity, parseColour(backdrop))
  const text = composite(parseColour(look.color), opacity, fill)
  return contrastRatio(text, fill)
}
