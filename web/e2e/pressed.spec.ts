/**
 * The pressed state (GH-77, GH-102, "touch and keyboard"), measured on the built front, in
 * both themes (dark by setting `data-tema`, never by emulating a dark system): while a finger
 * is down on a control, its computed `transform` and its fill change at once; a disabled
 * button's do not.
 *
 * It is the backstop of `src/architecture/touch.test.ts`, which finds every tappable control
 * in the markup and reads the stylesheet. This one is the authority on what a person sees,
 * but it runs on an empty business, so it covers chrome and settings only: the bar, the
 * tabs, Análisis, Gastos, Configuración's list, Tu cuenta, Apariencia, the
 * computer sidebar with its Settings gear, and Entrar signed out. List rows (sales, expenses,
 * customers, varieties) are covered by the static scan and by eye.
 *
 * The sweep never sees the search field's Clear, since a field is empty at rest: its own case
 * below types in Products search on the phone and holds it down. Its cue is a disc on its
 * `::before`, with the button's own fill unchanged.
 */

import { VARIETY_NAME_LABEL } from './helpers/labels.js'
import {
  ANALYSIS,
  CUSTOMERS,
  EXPENSES,
  HOME,
  LOGIN,
  SALE_NEW,
  SALES,
  SETTINGS,
  SETTINGS_ACCOUNT,
  SETTINGS_APPEARANCE,
  SETTINGS_CATALOG_MESSAGE,
  SETTINGS_PRICES,
  VARIETIES,
} from '../src/routes.js'
import { EXEMPT } from '../src/architecture/pressedExempt.js'
import { expect, test } from './fixtures.js'
import { expectToast } from './helpers/toast.js'
import { effectiveRatio, ink } from './helpers/ink.js'
import type { Page } from '@playwright/test'
import { signUpNewBusiness } from './helpers/signup.js'
import { watchConsole } from './console.js'
import { saleRow } from './helpers/accountRow.js'
import { installPageClock, STEP_MS } from './helpers/clock.js'
import { pausedSave } from './helpers/pausedSave.js'
import { expectSaleReadyToSend, fillSaleLine, payInFull, saveSale } from './helpers/sale.js'
import { railSettingsLink } from './helpers/chrome.js'
import { whilePressed, type Look } from './helpers/pressed.js'
import { uniqueTag } from './helpers/unique.js'

const PHONE = { width: 390, height: 844 }
const COMPUTER = { width: 1280, height: 920 }
const PER_CLASS_SET = 3
const CONTROLS = 'button, a[href], [role=button], [role=tab], [role=radio], [role=switch]'
const EXEMPT_CLASSES = EXEMPT.flatMap((entry) => entry.classes)
const THEMES = ['claro', 'oscuro'] as const

/** The sidebar's gear is a 44 px touch box that overlaps no other entry; its drawn 42 px row is its child. */
async function expectGearBoxClear(page: Page): Promise<void> {
  const gear = railSettingsLink(page)
  const box = await gear.boundingBox()
  const analysis = await page
    .getByRole('navigation', { name: 'Navigation' })
    .getByRole('link', { name: 'Analysis', exact: true })
    .boundingBox()
  expect(box, 'the Settings gear is drawn').not.toBeNull()
  expect(analysis, 'Analysis is drawn').not.toBeNull()
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(44)
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44)
  expect(box?.y ?? 0).toBeGreaterThanOrEqual((analysis?.y ?? 0) + (analysis?.height ?? 0))
  const row = await gear.locator('xpath=./*[1]').boundingBox()
  expect(row?.height).toBe(42)
}
function expectFillChanged(name: string, found: { resting: Look; pressed: Look }): void {
  const fillChanged =
    found.pressed.boxShadow !== found.resting.boxShadow || found.pressed.fill !== found.resting.fill
  expect(fillChanged, `${name} changes its fill while pressed`).toBe(true)
}

function expectPressed(name: string, found: { resting: Look; pressed: Look }): void {
  expect(found.resting.transform, `${name} rests unscaled`).toBe('none')
  expect(found.pressed.transform, `${name} shrinks while pressed`).toBe('matrix(0.98, 0, 0, 0.98, 0, 0)')
  expectFillChanged(name, found)
}

/**
 * A label-wrapped control (an EXEMPT entry's `pressedOn`) answers a press with its fill alone:
 * its input is stretched over it, and a scaled label would move the input off the finger.
 */
function expectFillOnly(name: string, found: { resting: Look; pressed: Look }): void {
  expect(found.resting.transform, `${name} rests unscaled`).toBe('none')
  expect(found.pressed.transform, `${name} stays unscaled while pressed`).toBe('none')
  expectFillChanged(name, found)
}

async function openIn(page: Page, route: string, theme: (typeof THEMES)[number]): Promise<void> {
  await page.goto(route)
  await page.waitForLoadState('networkidle')
  await page.evaluate((value) => {
    if (value === 'oscuro') document.documentElement.setAttribute('data-tema', value)
  }, theme)
  await expect(page.locator(`:is(${CONTROLS}):visible`).first()).toBeVisible()
}

/**
 * Tags the visible, enabled controls of the route that are not exempt, at most
 * `PER_CLASS_SET` per distinct class set, and returns what it tagged.
 */
async function tagControls(page: Page): Promise<{ probe: string; name: string }[]> {
  return page.evaluate(
    ({ selector, exempt, perSet }) => {
      const taken = new Map<string, number>()
      const tagged: { probe: string; name: string }[] = []
      document.querySelectorAll('[data-probe]').forEach((element) => element.removeAttribute('data-probe'))
      for (const element of document.querySelectorAll(selector)) {
        const box = element.getBoundingClientRect()
        const unavailable =
          (element as HTMLButtonElement).disabled === true || element.getAttribute('aria-disabled') === 'true'
        const classes = [...element.classList]
        if (box.width === 0 || box.height === 0 || unavailable) continue
        if (element.tagName === 'INPUT' || classes.some((cls) => exempt.includes(cls))) continue
        // The Settings avatar is a box only: its cue is on its disc, measured in its own test below.
        if (classes.includes('inicio__avatar')) continue
        const key = `${element.tagName} ${classes.join(' ')}`
        const count = taken.get(key) ?? 0
        if (count >= perSet) continue
        taken.set(key, count + 1)
        const probe = `p${tagged.length}`
        element.setAttribute('data-probe', probe)
        tagged.push({ probe, name: `<${element.tagName.toLowerCase()}> .${classes.join(' .') || '(no class)'}` })
      }
      return tagged
    },
    { selector: CONTROLS, exempt: EXEMPT_CLASSES, perSet: PER_CLASS_SET },
  )
}

async function expectEveryControlPressed(page: Page, route: string): Promise<void> {
  const found = await tagControls(page)
  expect(found.length, `${route} has controls to press`).toBeGreaterThan(0)
  for (const { probe, name } of found) {
    expectPressed(`${name} on ${route}`, await whilePressed(page, `[data-probe="${probe}"]`))
  }
}

const SWITCH = '.opcion-interruptor'

async function switchStates(page: Page): Promise<boolean[]> {
  return page.locator(`${SWITCH}:not(#prueba-interruptor-inactivo) input`).evaluateAll((inputs) =>
    inputs.map((input) => (input as HTMLInputElement).checked),
  )
}

const PHONE_ROUTES = [HOME, SALES, CUSTOMERS, VARIETIES, ANALYSIS, EXPENSES, SETTINGS, SETTINGS_ACCOUNT, SETTINGS_APPEARANCE]

test.describe('on a phone', () => {
  test.use({ viewport: PHONE })

  for (const theme of THEMES) {
    test(`every control of the chrome and settings shows a press at once (${theme})`, async ({ page }) => {
      const messages: string[] = []
      watchConsole(page, messages)
      await signUpNewBusiness(page, {
        businessName: `Flores del Toque ${theme} ${uniqueTag()}`,
        email: `duena-toque-${theme}-${uniqueTag()}@example.com`,
      })

      for (const route of PHONE_ROUTES) {
        await openIn(page, route, theme)
        await expectEveryControlPressed(page, route)
      }

      await openIn(page, SETTINGS_ACCOUNT, theme)
      await page.evaluate(() => {
        const row = document.querySelector('button.boton--suave')
        if (row === null) throw new Error('no button.boton--suave to clone')
        const disabled = row.cloneNode(true) as HTMLButtonElement
        disabled.id = 'prueba-fila-inactiva'
        disabled.disabled = true
        row.parentElement?.append(disabled)
      })
      const inactive = await whilePressed(page, '#prueba-fila-inactiva')
      expect(inactive.pressed.transform, 'a disabled button stays unscaled').toBe('none')
      expect(inactive.pressed.boxShadow).toBe(inactive.resting.boxShadow)
      expect(inactive.pressed.fill).toBe(inactive.resting.fill)

      expect(messages).toEqual([])
    })
  }
})

test.describe("the search field's Clear on a phone", () => {
  test.use({ viewport: PHONE })

  for (const theme of THEMES) {
    test(`shows a press as a disc behind the × and clears nothing (${theme})`, async ({ page }) => {
      const messages: string[] = []
      watchConsole(page, messages)
      await signUpNewBusiness(page, {
        businessName: `Flores de la Cruz ${theme} ${uniqueTag()}`,
        email: `duena-cruz-${theme}-${uniqueTag()}@example.com`,
      })
      await openIn(page, VARIETIES, theme)
      const search = page.getByRole('searchbox', { name: 'Search products' })
      await search.fill('rosa')

      const found = await whilePressed(page, page.getByRole('button', { name: 'Clear', exact: true }))
      expect(found.resting.transform, 'Clear rests unscaled').toBe('none')
      expect(found.pressed.transform, 'Clear shrinks while pressed').toBe('matrix(0.98, 0, 0, 0.98, 0, 0)')
      expect(found.pressed.fill, 'the button paints no fill of its own').toBe(found.resting.fill)
      const behind = await search.evaluate((input) => getComputedStyle(input).backgroundColor)
      expect(found.resting.before, 'no disc at rest').toBe('rgba(0, 0, 0, 0)')
      expect(found.pressed.before, 'the disc shows while pressed').not.toBe('rgba(0, 0, 0, 0)')
      expect(found.pressed.before, "the disc differs from the input's fill").not.toBe(behind)

      await expect(search).toHaveValue('rosa')
      await expect(search).toBeFocused()
      expect(messages).toEqual([])
    })
  }
})

test.describe('the Catalog language choice on a phone', () => {
  test.use({ viewport: PHONE })

  for (const theme of THEMES) {
    test(`the unselected language takes a fill that differs from its track while pressed (${theme})`, async ({ page }) => {
      const messages: string[] = []
      watchConsole(page, messages)
      await signUpNewBusiness(page, {
        businessName: `Flores del Idioma ${theme} ${uniqueTag()}`,
        email: `duena-idioma-${theme}-${uniqueTag()}@example.com`,
      })
      await openIn(page, SETTINGS_CATALOG_MESSAGE, theme)

      const found = await whilePressed(page, page.getByRole('radio', { name: 'Spanish' }))
      expectPressed('Spanish', found)
      // The option paints nothing at rest, so its resting fill is the track's: a shadow alone
      // would pass the check above and still vanish into the track.
      expect(found.pressed.fill, 'the pressed fill differs from the track').not.toBe(found.resting.fill)
      await expect(page.getByRole('radio', { name: 'English' })).toBeChecked()
      expect(messages).toEqual([])
    })
  }
})

test.describe("Expenses' title row on a phone", () => {
  for (const theme of THEMES) {
    // 390 px draws the back with its word and Add expense as the pill or the icon; 246 px draws
    // the round chevron and the round "+": each shape answers a press.
    for (const width of [390, 246]) {
      test(`the round back and Add expense show a press at ${width} px (${theme})`, async ({ page }) => {
        const messages: string[] = []
        watchConsole(page, messages)
        await page.setViewportSize({ width, height: PHONE.height })
        await signUpNewBusiness(page, {
          businessName: `Flores de la Fila ${theme} ${width} ${uniqueTag()}`,
          email: `duena-fila-${theme}-${width}-${uniqueTag()}@example.com`,
        })
        await openIn(page, EXPENSES, theme)
        const row = page.getByRole('main').locator('.gastos__fila-titulo')
        expectPressed(`the round back at ${width} px`, await whilePressed(page, row.getByRole('button', { name: /Analysis/ })))
        expectPressed(`Add expense at ${width} px`, await whilePressed(page, row.getByRole('link', { name: 'Add expense' })))
        expect(messages).toEqual([])
      })
    }
  }
})

test.describe('the Settings avatar on a phone', () => {
  for (const theme of THEMES) {
    for (const route of [HOME, ANALYSIS]) {
      test(`${route}: a 44 px link holding the drawn disc, clear of the segment, with a ring and a press cue (${theme})`, async ({ page }) => {
        const messages: string[] = []
        watchConsole(page, messages)
        await page.setViewportSize(PHONE)
        await signUpNewBusiness(page, {
          businessName: `Flores del Avatar ${theme} ${uniqueTag()}`,
          email: `duena-avatar-${theme}-${uniqueTag()}@example.com`,
        })
        for (const width of [320, 360, 390]) {
          await page.setViewportSize({ width, height: PHONE.height })
          await openIn(page, route, theme)
          const avatar = page.getByRole('link', { name: 'Settings', exact: true })
          await expect(avatar).toHaveCount(1)

          const m = await avatar.evaluate((link) => {
            const disc = link.firstElementChild as HTMLElement
            const own = link.getBoundingClientRect()
            const drawn = disc.getBoundingClientRect()
            const style = getComputedStyle(link)
            const at = (x: number, y: number) => {
              const hit = document.elementFromPoint(x, y)
              return hit === link || hit === disc
            }
            return {
              own: { x: own.x, y: own.y, width: own.width, height: own.height },
              drawn: { x: drawn.x, y: drawn.y, width: drawn.width, height: drawn.height },
              fill: style.backgroundColor,
              border: style.borderTopWidth,
              hits: [
                at(own.x + own.width / 2, own.y + own.height / 2),
                at(own.x + 2, own.y + 2),
                at(own.x + own.width - 2, own.y + 2),
                at(own.x + 2, own.y + own.height - 2),
                at(own.x + own.width - 2, own.y + own.height - 2),
              ],
            }
          })
          expect(m.own.width, `${route} at ${width}: the box is at least 44 wide`).toBeGreaterThanOrEqual(44)
          expect(m.own.height, `${route} at ${width}: the box is at least 44 tall`).toBeGreaterThanOrEqual(44)
          expect(m.drawn.width, 'the drawn disc is 36 wide').toBe(36)
          expect(m.drawn.x - 4).toBeGreaterThanOrEqual(m.own.x - 0.01)
          expect(m.drawn.y - 4).toBeGreaterThanOrEqual(m.own.y - 0.01)
          expect(m.drawn.x + m.drawn.width + 4).toBeLessThanOrEqual(m.own.x + m.own.width + 0.01)
          expect(m.drawn.y + m.drawn.height + 4).toBeLessThanOrEqual(m.own.y + m.own.height + 0.01)
          expect(m.fill, 'the link draws no fill').toBe('rgba(0, 0, 0, 0)')
          expect(m.border, 'the link draws no border').toBe('0px')
          expect(m.hits, 'the link or its disc is hit at the centre and the four inset corners').toEqual([true, true, true, true, true])

          const segment = page.getByRole('group', { name: 'Home view' }).getByRole('link')
          for (const link of await segment.all()) {
            const apart = await link.evaluate((other, mine) => {
              const a = other.getBoundingClientRect()
              return a.right <= mine.x || a.left >= mine.x + mine.width || a.bottom <= mine.y || a.top >= mine.y + mine.height
            }, m.own)
            expect(apart, `${route} at ${width}: the avatar's box and a segment link do not overlap`).toBe(true)
          }
        }

        // Keyboard: Tab reaches the link; the ring is the disc's, never the link's.
        await openIn(page, route, theme)
        const avatar = page.getByRole('link', { name: 'Settings', exact: true })
        for (let step = 0; step < 12; step += 1) {
          await page.keyboard.press('Tab')
          if (await avatar.evaluate((link) => link === document.activeElement)) break
        }
        await expect(avatar).toBeFocused()
        const ring = await avatar.evaluate((link) => ({
          link: getComputedStyle(link).outlineStyle,
          disc: getComputedStyle(link.firstElementChild as Element).outlineStyle,
        }))
        expect(ring).toEqual({ link: 'none', disc: 'solid' })

        // Pressed: the link scales and the ring shows over the disc; the link paints no fill.
        const box = await avatar.boundingBox()
        if (box === null) throw new Error('the avatar has no box')
        const cue = async () =>
          avatar.evaluate((link) => ({
            transform: getComputedStyle(link).transform,
            ring: getComputedStyle(link, '::after').boxShadow,
          }))
        const resting = await cue()
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
        await page.mouse.down()
        const pressed = await cue()
        await page.mouse.move(0, 0)
        await page.mouse.up()
        expect(resting.transform).toBe('none')
        expect(pressed.transform).toBe('matrix(0.98, 0, 0, 0.98, 0, 0)')
        expect(pressed.ring).not.toBe(resting.ring)
        expect(messages).toEqual([])
      })
    }
  }
})

test.describe('a switch on a phone', () => {
  test.use({ viewport: PHONE })

  for (const theme of THEMES) {
    test(`answers a press with its fill alone, and does not flip (${theme})`, async ({ page }) => {
      const messages: string[] = []
      watchConsole(page, messages)
      await signUpNewBusiness(page, {
        businessName: `Flores del Interruptor ${theme} ${uniqueTag()}`,
        email: `duena-interruptor-${theme}-${uniqueTag()}@example.com`,
      })
      await openIn(page, SETTINGS_PRICES, theme)

      const switches = await page.locator(`${SWITCH}:visible`).count()
      expect(switches, `${SETTINGS_PRICES} has switches to press`).toBeGreaterThan(0)
      const before = await switchStates(page)
      for (let at = 0; at < switches; at += 1) {
        const target = `${SWITCH}:visible >> nth=${at}`
        expectFillOnly(`switch ${at} on ${SETTINGS_PRICES}`, await whilePressed(page, target))
        expect(await switchStates(page), `releasing outside leaves switch ${at} as it was`).toEqual(before)
      }

      await page.evaluate((selector) => {
        const row = document.querySelector(selector)
        if (row === null) throw new Error('no switch to clone')
        const disabled = row.cloneNode(true) as HTMLElement
        disabled.id = 'prueba-interruptor-inactivo'
        disabled.removeAttribute('for')
        disabled.classList.add('opcion-interruptor--inactiva')
        const input = disabled.querySelector('input')
        if (input === null) throw new Error('the switch has no input')
        input.removeAttribute('id')
        input.disabled = true
        row.parentElement?.append(disabled)
      }, SWITCH)
      const inactive = await whilePressed(page, '#prueba-interruptor-inactivo')
      expect(inactive.pressed.transform, 'a disabled switch stays unscaled').toBe('none')
      expect(inactive.pressed.boxShadow).toBe(inactive.resting.boxShadow)
      expect(inactive.pressed.fill).toBe(inactive.resting.fill)
      expect(await switchStates(page)).toEqual(before)

      expect(messages).toEqual([])
    })
  }
})

test.describe('on a computer', () => {
  test.use({ viewport: COMPUTER })

  for (const theme of THEMES) {
    test(`the sidebar, with its Settings gear, shows a press at once (${theme}) and the gear's box is 44 px clear of Analysis`, async ({ page }) => {
      const messages: string[] = []
      watchConsole(page, messages)
      await signUpNewBusiness(page, {
        businessName: `Flores del Riel ${theme} ${uniqueTag()}`,
        email: `duena-riel-${theme}-${uniqueTag()}@example.com`,
      })

      await openIn(page, HOME, theme)
      expectPressed('the Settings gear', await whilePressed(page, railSettingsLink(page)))
      await expectGearBoxClear(page)
      await expectEveryControlPressed(page, HOME)

      await openIn(page, SETTINGS, theme)
      expectPressed(
        'the marked Settings gear',
        await whilePressed(page, railSettingsLink(page)),
      )
      await expectEveryControlPressed(page, SETTINGS)

      expect(messages).toEqual([])
    })
  }
})

test.describe('signed out', () => {
  test.use({ viewport: PHONE })

  for (const theme of THEMES) {
    test(`Entrar shows a press at once (${theme})`, async ({ page }) => {
      const messages: string[] = []
      watchConsole(page, messages)
      await openIn(page, LOGIN, theme)
      await expectEveryControlPressed(page, LOGIN)
      expect(messages).toEqual([])
    })
  }
})

test.describe('Undo', () => {
  test.use({ viewport: PHONE })

  for (const theme of THEMES) {
    test(`keeps 4.5:1 at rest and while pressed (${theme})`, async ({ page }) => {
      await signUpNewBusiness(page, {
        businessName: `Flores del Deshacer ${theme} ${uniqueTag()}`,
        email: `duena-deshacer-${theme}-${uniqueTag()}@example.com`,
      })
      await page.goto(VARIETIES)
      await page.getByRole('link', { name: 'New product' }).click()
      await page.getByLabel(VARIETY_NAME_LABEL, { exact: true }).fill('Rosa')
      await expectToast(page, 'Product saved', () => page.getByRole('button', { name: 'Add the product' }).click())
      await page.getByRole('link', { name: /Rosa/ }).click()
      await page.getByRole('link', { name: 'New price' }).click()
      await page.getByLabel(/^List price/).fill('1000')
      await expectToast(page, 'Price saved', () => page.getByRole('button', { name: 'Save the price' }).click())

      await page.goto(SALE_NEW)
      await page.evaluate((value) => {
        if (value === 'oscuro') document.documentElement.setAttribute('data-tema', value)
      }, theme)
      // The notice lasts 5 s (`UNDO_WINDOW_MS`): the clock stops before the tap that saves and is
      // stepped only until the notice is up, so it cannot go while the button is read.
      const clock = await installPageClock(page)
      await fillSaleLine(page, 1, { variety: 'Rosa', grams: '2' })
      await payInFull(page, 'Cash')
      await expectSaleReadyToSend(page)
      await clock.pause()
      await pausedSave(page, clock, saleRow.isSave, () => saveSale(page))
      await expect
        .poll(
          async () => {
            await clock.step(STEP_MS)
            return page.getByText('Sale to No customer saved').isVisible()
          },
          { intervals: [STEP_MS] },
        )
        .toBe(true)
      await expect(page.getByText('Sale to No customer saved')).toBeVisible()

      const deshacer = '.aviso-exito__deshacer'
      // The fill behind Undo is its row's.
      const backdrop = await page.getByRole('button', { name: 'Undo', exact: true }).locator('..').evaluate((bar) => getComputedStyle(bar).backgroundColor)
      const found = await whilePressed(page, deshacer)
      expectPressed('Undo', found)

      const resting = await ink(page, deshacer)
      expect(effectiveRatio(resting, backdrop), 'Deshacer at rest').toBeGreaterThanOrEqual(4.5)
      const box = await page.locator(deshacer).boundingBox()
      if (box === null) throw new Error('Deshacer has no box')
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      const pressed = await ink(page, deshacer)
      await page.mouse.move(0, 0)
      await page.mouse.up()
      expect(effectiveRatio(pressed, backdrop), 'Deshacer while pressed').toBeGreaterThanOrEqual(4.5)

      await expect(page.getByText('Sale to No customer saved')).toBeVisible()
      await expect(page.getByText('Sale deleted · its stock goes back')).toHaveCount(0)
    })
  }
})
