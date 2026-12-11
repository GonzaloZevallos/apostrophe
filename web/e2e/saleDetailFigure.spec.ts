/**
 * The Sale detail's figures in a real phone browser (GH-1305): the owed figure and the
 * covered figure fit their block on one line at 320, 375 and 430 px and at 246 px (320 px at
 * 130 %), light and dark. The shared `figure-split` and `tabular-figures` checks only match `$`, so
 * this spec is what proves a figure under the `ABCD` symbol with decimals fits (`ABCD 6,50` owed,
 * `ABCD 3,25` covered). It does not reach `ABCD 999.999.999,99`: the Detail's own Total is a fixed
 * 54 px that does not fit nine digits at 320 px (#1396), so the walk's stubs stay at seven digits
 * and the nine-digit width is only derived (`figureChOf`), never measured. The states are the walk's own
 * (`statesSales.ts`), their reads installed only through `stubReads`; the mobile project's own
 * server, pinned clock and signed-in business serve them.
 */

import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.js'
import { MOBILE_FACTS_FILE, MOBILE_STATE_FILE } from './env.js'
import { newCell, THEMES, viewportOf, type Theme } from './mobile/cells.js'
import { guardWrites, stubReads } from './mobile/network.js'
import { asScreen } from './mobile/states.js'
import { open, settle, type Facts } from './mobile/walk.js'
import { STATES } from '../src/mobile-standard/allStates.ts'
import { parseFacts } from '../src/mobile-standard/registry.ts'

const SUBPIXEL = 0.5
const FLOOR_PX = 12
const WIDTHS = ['320x568', '375x812', '430x932', '246x437'] as const

const STATE_OF = (screen: string) => {
  const found = STATES.find((state) => state.screen === screen)
  if (found === undefined) throw new Error(`no walk state ${screen}`)
  return found
}

const CASES = [
  { screen: 'sale/payment-unpaid', symbol: '$', covered: false },
  { screen: 'sale/payment-part-paid-abcd', symbol: 'ABCD', covered: true },
] as const

interface Measured {
  fontFamily: string
  geistLoaded: boolean
  owedFontSize: number
  owedText: string
  coveredText: string | null
  figures: { name: string; lines: number; right: number }[]
  blockRight: number
}

async function measure(page: Page): Promise<Measured> {
  return page.evaluate(async () => {
    await document.fonts.ready
    const block = document.querySelector<HTMLElement>('.sale-payment-block')
    const owed = block?.querySelector<HTMLElement>('.sale-payment-block__figure')
    if (block === null || block === undefined || owed === null || owed === undefined) throw new Error('no payment block')
    const style = getComputedStyle(block)
    const content = block.getBoundingClientRect()
    const right = content.right - parseFloat(style.paddingRight)
    const nowrap = [...block.querySelectorAll<HTMLElement>('*')].filter((el) => getComputedStyle(el).whiteSpace === 'nowrap')
    const lines = (el: HTMLElement): number => {
      const range = document.createRange()
      range.selectNodeContents(el)
      return new Set([...range.getClientRects()].map((box) => Math.round(box.top))).size
    }
    const covered = block.querySelector<HTMLElement>('.sale-payment-block__covered')
    return {
      fontFamily: getComputedStyle(owed).fontFamily,
      geistLoaded: document.fonts.check('600 16px Geist'),
      owedFontSize: parseFloat(getComputedStyle(owed).fontSize),
      owedText: owed.textContent ?? '',
      coveredText: covered?.textContent ?? null,
      figures: nowrap.map((el) => ({ name: el.className, lines: lines(el), right: el.getBoundingClientRect().right })),
      blockRight: right,
    }
  })
}

for (const theme of THEMES) {
  for (const size of WIDTHS) {
    for (const item of CASES) {
      test(`${item.screen} fits its block at ${size}, ${theme}`, async ({ browser }) => {
        const facts: Facts = parseFacts(JSON.parse(readFileSync(MOBILE_FACTS_FILE, 'utf-8')))
        const state = STATE_OF(item.screen)
        const context = await newCell(browser, '320x568', theme as Theme, MOBILE_STATE_FILE)
        await guardWrites(context)
        await stubReads(context, state.reads ?? [])
        const page = await context.newPage()
        await page.setViewportSize(viewportOf(size))
        await open(page, asScreen(state), facts)
        await settle(page)
        await expect(page.locator('.sale-payment-block__figure')).toBeVisible()

        const found = await measure(page)
        const where = `${item.screen} at ${size}, ${theme}`
        // 1. The rendered money symbol, on the owed figure and, part-paid, on the covered one.
        expect(found.owedText.startsWith(item.symbol), `${where}: owed figure "${found.owedText}"`).toBe(true)
        if (item.covered) expect(found.coveredText?.startsWith(item.symbol), `${where}: covered figure "${found.coveredText}"`).toBe(true)
        // 2. Geist is the font, and it is loaded before anything is measured.
        expect(found.fontFamily.split(',')[0]?.trim().replace(/"/g, ''), `${where}: font family`).toBe('Geist')
        expect(found.geistLoaded, `${where}: Geist 600 loaded`).toBe(true)
        // 3. Every nowrap figure: one line, inside the block's content box.
        expect(found.figures.length, `${where}: nowrap figures`).toBe(item.covered ? 2 : 1)
        for (const figure of found.figures) {
          expect(figure.lines, `${where}: ${figure.name} on one line`).toBe(1)
          expect(figure.right, `${where}: ${figure.name} inside the block`).toBeLessThanOrEqual(found.blockRight + SUBPIXEL)
        }
        // 4. The owed figure never goes under its floor.
        expect(found.owedFontSize, `${where}: owed figure size`).toBeGreaterThanOrEqual(FLOOR_PX)
        await context.close()
      })
    }
  }
}
