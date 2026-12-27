/** The layout check's kit and rules on static HTML, in a phone context of the walk's own `newCell`. */

import type { Browser, Page } from '@playwright/test'
import { LAYOUT_RULES, type LayoutRule } from '../src/mobile-standard/violation.ts'
import { mobileBaseUrl } from './env.js'
import { expect, test } from './fixtures.js'
import { newCell } from './mobile/cells.js'
import { collect } from './mobile/collect.js'
import { LAYOUT_COLLECTORS } from './mobile/layout/index.js'

const PATH = '/layout-fixture'

/** Serves `body` on the mobile base URL, so the cell's init scripts run, and `css` beside it. */
async function onPage<T>(browser: Browser, body: string, act: (page: Page) => Promise<T>, css = ''): Promise<T> {
  const context = await newCell(browser, '375x812', 'claro', { cookies: [], origins: [] })
  try {
    const page = await context.newPage()
    const html = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body>${body}`
    await page.route(`${mobileBaseUrl()}${PATH}`, (route) => route.fulfill({ contentType: 'text/html', body: html }))
    await page.route('**/layout.css', (route) => route.fulfill({ contentType: 'text/css', body: css }))
    await page.route('http://elsewhere.test/**', (route) => route.fulfill({ contentType: 'text/css', body: 'a {}' }))
    await page.goto(PATH)
    return await act(page)
  } finally {
    await context.close()
  }
}

const run = (page: Page) =>
  collect(page, 'loaded', { screen: 'layout-fixture', size: '375x812', theme: 'claro' }, LAYOUT_COLLECTORS)

const targets = async (page: Page): Promise<string[]> => (await run(page)).map((violation) => violation.target)

const rules = async (page: Page): Promise<string[]> => [...new Set((await run(page)).map((violation) => violation.rule))].sort()

const css = (text: string): string => `<style>${text}</style>`
const CANCEL = '::-webkit-search-cancel-button'
const RESET = '{ -webkit-appearance: none }'
const AREA = '<textarea data-testid="area" style="padding: 0"></textarea>'
const SEARCH = '<input type="search" data-testid="find" value="x">'
const fieldset = (style: string): string => `<fieldset data-testid="set" style="${style}"><legend>L</legend>x</fieldset>`
const inside = (attrs: string, html = AREA): string => `<div ${attrs}>${html}</div>`
const modal = (html: string, attrs = ''): string => `<div role="dialog" aria-modal="true" ${attrs}>${html}</div>`
const native = (method: 'show' | 'showModal'): string => `<dialog>x</dialog><script>document.querySelector('dialog').${method}()</script>`
const named = (id: string): string => AREA.replace('"area"', `"${id}"`)

const CASES: Record<LayoutRule, string> = { 'raw-control': AREA }
const CLEAN = [
  fieldset('border: 1px solid'),
  '<textarea style="padding: 4px"></textarea>',
  css(`input${CANCEL} ${RESET}`) + SEARCH,
].join('')

/** `[what, html, the reported test ids]`; each row that expects none has a reported twin in the table. */
const ROWS: [string, string, string[]][] = [
  ['a groove fieldset', fieldset(''), ['set']],
  ['a restyled fieldset', fieldset('border: 1px solid'), []],
  ['one groove side', fieldset('border: 0; border-left: 2px groove'), ['set']],
  ['one groove side of no width', fieldset('border: 0; border-left: 0 groove'), []],
  ['a padded textarea', '<textarea data-testid="area" style="padding: 0 0 0 4px"></textarea>', []],
  ['a bare textarea', AREA, ['area']],
  ['an empty search field', '<input type="search" data-testid="find">', ['find']],
  ['a search field holding a value', SEARCH, ['find']],
  ['a restyled search field', css(`input${CANCEL} ${RESET}`) + SEARCH, []],
  ['inert', inside('inert'), []],
  ['aria-hidden', inside('aria-hidden="true"'), []],
  ['neither inert nor hidden', inside('aria-hidden="false"'), ['area']],
  ['an inert fieldset', fieldset('').replace('<fieldset', '<fieldset inert'), []],
  ['opacity 0.05 as a product', inside('style="opacity: 0.2"', inside('style="opacity: 0.25"')), []],
  ['opacity 0.06 as a product', inside('style="opacity: 0.2"', inside('style="opacity: 0.3"')), ['area']],
  ['beneath an open modal', AREA + modal('x'), []],
  ['beside a dialog that is not modal', AREA + '<div role="dialog">x</div>', ['area']],
  ['inside an open modal', modal(AREA), ['area']],
  ['two stacked modals', modal(named('first')) + modal(named('later')), ['later']],
  ['under a later modal', modal(AREA) + modal('x'), []],
  ['under a later alert dialog', modal(AREA) + '<div role="alertdialog" aria-modal="true">x</div>', []],
  ['a later inert modal', modal(AREA) + modal('x', 'inert'), ['area']],
  ['a later invisible modal', modal(AREA) + modal('x', 'style="visibility: hidden"'), ['area']],
  ['a later transparent modal', modal(AREA) + modal('x', 'style="opacity: 0.05"'), ['area']],
  ['beneath a native modal', AREA + native('showModal'), []],
  ['beside a native dialog that is not modal', AREA + native('show'), ['area']],
  ['a bare reset', css(`${CANCEL} { appearance: none }`) + SEARCH, []],
  ['a list with decoration', css(`input::-webkit-search-decoration, input[type="search"]${CANCEL} ${RESET}`) + SEARCH, []],
  ['a list ending in a bare part', css(`.none, ${CANCEL} ${RESET}`) + SEARCH, []],
  [':is with a comma', css(`:is(input, textarea)${CANCEL} { display: none }`) + SEARCH, []],
  ['a descendant combinator', css(`form ${CANCEL} ${RESET}`) + inside('', `<form>${SEARCH}</form>`), []],
  ['the same combinator, outside it', css(`form ${CANCEL} ${RESET}`) + SEARCH, ['find']],
  ['decoration alone', css(`input::-webkit-search-decoration ${RESET}`) + SEARCH, ['find']],
  ['a hover reset', css(`input${CANCEL}:hover ${RESET}`) + SEARCH, ['find']],
  ['appearance on the input', css(`input[type="search"] ${RESET}`) + SEARCH, ['find']],
  ['a media block that matches', css(`@media (min-width: 1px) { ${CANCEL} ${RESET} }`) + SEARCH, []],
  ['a media block that does not', css(`@media (min-width: 9000px) { ${CANCEL} ${RESET} }`) + SEARCH, ['find']],
  ['a sheet for another medium', `<style media="print">${CANCEL} ${RESET}</style>` + SEARCH, ['find']],
  ['a layer block', css(`@layer base { ${CANCEL} ${RESET} }`) + SEARCH, []],
  ['a layered import', css('@import url(/layout.css) layer(base);') + SEARCH, []],
  ['a container reset beside a plain one', css(`@container (min-width: 1px) { ${CANCEL} ${RESET} } ${CANCEL} ${RESET}`) + SEARCH, []],
]

/** Resets the walk cannot evaluate, alone on a shown search field. */
const UNEVALUABLE: [string, string][] = [
  ['@container', css(`@container (min-width: 1px) { ${CANCEL} ${RESET} }`)],
  ['@supports', css(`@supports (display: block) { input${CANCEL} ${RESET} }`)],
  ['nesting', css(`input { &${CANCEL} ${RESET} }`)],
  ['a block nested in the reset', css(`input${CANCEL} { @media screen ${RESET} }`)],
  ['a media import', css('@import url(/layout.css) screen;')],
  ['a supports import', css('@import url(/layout.css) supports(display: block);')],
  ['@scope through :scope', css(`@scope (body) { :scope input${CANCEL} ${RESET} }`)],
]

test('the fixture page fails with exactly the layout rules, each case with its own, the clean page with none', async ({
  browser,
}) => {
  expect(await onPage(browser, Object.values(CASES).join(''), rules)).toEqual([...LAYOUT_RULES].sort())
  for (const rule of LAYOUT_RULES) expect(await onPage(browser, CASES[rule], rules)).toEqual([rule])
  expect(await onPage(browser, CLEAN, rules)).toEqual([])
})

for (const [what, html, reported] of ROWS) {
  test(`raw-control: ${what}`, async ({ browser }) => {
    expect(await onPage(browser, html, targets, `${CANCEL} ${RESET}`)).toEqual(reported)
  })
}

for (const [what, html] of UNEVALUABLE) {
  test(`raw-control throws on a reset under ${what}`, async ({ browser }) => {
    const found = onPage(browser, html + SEARCH, run, `${CANCEL} ${RESET}`)
    await expect(found).rejects.toThrow(/cannot tell whether ".*search-cancel-button" restyles/)
  })
}

const FOREIGN = 'http://elsewhere.test/other.css'
const UNREADABLE: [string, string][] = [
  ['a linked sheet', `<link rel="stylesheet" href="${FOREIGN}">`],
  ['a linked sheet for another medium', `<link rel="stylesheet" media="print" href="${FOREIGN}">`],
  ['an import in a sheet for another medium', `<style media="print">@import url(${FOREIGN});</style>`],
]

for (const [what, html] of UNREADABLE) {
  test(`raw-control throws on ${what} that it cannot read`, async ({ browser }) => {
    await expect(onPage(browser, html, run)).rejects.toThrow('raw-control: cannot read a stylesheet')
  })
}

const BARE = css('body { margin: 0; font: 20px monospace }')

test('the kit cuts text to the padding box of a clipping ancestor, on the axis it clips', async ({ browser }) => {
  const body = `${BARE}<div style="width: 100px; border: 5px solid; overflow-x: clip; white-space: nowrap">
    <div id="long">aaaaaaaaaaaaaaaaaaaaaaaaa</div><div style="position: relative; left: 150px">gone</div></div>
    <div style="width: 100px; height: 20px; overflow: auto"><i>x</i></div>`
  const read = () => {
    const kit = window.__layout
    const long = document.querySelector('#long')
    if (kit === undefined || long === null) throw new Error('the fixture is not there')
    const scrolled = kit.clipBox(document.querySelector('i') ?? long)
    return {
      box: kit.clipBox(long),
      scroller: [scrolled.right - scrolled.left, scrolled.bottom - scrolled.top],
      cuts: kit.textBoxes().slice(0, 2).map((text) => text.clipped?.right ?? null),
    }
  }
  expect(await onPage(browser, body, (page) => page.evaluate(read))).toEqual({
    box: { left: 5, right: 105, top: -Infinity, bottom: Infinity },
    scroller: [100, 20],
    cuts: [105, null],
  })
})

test('the kit clips along the containing blocks, not the parents', async ({ browser }) => {
  const wrapper = (style: string, id: string, position: string): string =>
    `<div style="width: 50px; height: 50px; overflow: hidden; ${style}"><i id="${id}" style="position: ${position}">x</i></div>`
  const body = [
    BARE,
    wrapper('', 'escapes', 'absolute'),
    wrapper('position: relative', 'held', 'absolute'),
    wrapper('position: relative', 'fixed', 'fixed'),
    wrapper('transform: translate(0)', 'transformed', 'fixed'),
    wrapper('overflow: visible; contain: paint', 'painted', 'static'),
  ].join('')
  const read = () =>
    Object.fromEntries(Array.from(document.querySelectorAll('i'), (i) => [i.id, window.__layout?.clipBox(i).right]))
  expect(await onPage(browser, body, (page) => page.evaluate(read))).toEqual({
    escapes: Infinity,
    held: 50,
    fixed: Infinity,
    transformed: 50,
    painted: 50,
  })
})

test('the kit cuts an ellipsis by its own element', async ({ browser }) => {
  const body = `${BARE}<div style="width: 50px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis">a long name</div>`
  const read = () => {
    const boxes = window.__layout?.textBoxes() ?? []
    return [Math.max(...boxes.map((text) => text.clipped?.right ?? 0)), boxes.some((text) => text.rect.right > 50)]
  }
  expect(await onPage(browser, body, (page) => page.evaluate(read))).toEqual([50, true])
})

test('the kit walks past a wrapper without a box, and lists no text that is hidden or muted', async ({ browser }) => {
  const body = `<div style="display: contents; overflow: auto; opacity: 0">direct<span>child</span><button>go</button></div>
    <div style="display: contents; visibility: hidden">unseen</div><div inert>stale</div>
    <div aria-hidden="true">muted</div><select><option>choice</option></select>`
  const read = () => ({
    texts: window.__layout?.textBoxes().map((text) => [
      text.element.textContent,
      JSON.stringify(text.clipped) === JSON.stringify(text.rect),
    ]),
    controls: window.__layout?.controls().map((control) => control.tagName),
  })
  expect(await onPage(browser, body, (page) => page.evaluate(read))).toEqual({
    texts: [['directchildgo', true], ['child', true], ['go', true]],
    controls: ['BUTTON', 'SELECT'],
  })
})

test('the kit answers the layer an element sits in', async ({ browser }) => {
  const body = '<button id="under">a</button><div role="dialog" aria-modal="true"><button id="over">b</button></div>'
  const read = () => {
    const kit = window.__layout
    const [under, over] = Array.from(document.querySelectorAll('button'))
    const dialog = document.querySelector('[role=dialog]')
    if (kit === undefined || under === undefined || over === undefined) throw new Error('the fixture is not there')
    const covered = [kit.layer(under), kit.layer(over) === dialog, kit.shown(under), kit.textBoxes().length]
    dialog?.remove()
    return [...covered, kit.layer(under) === document.documentElement]
  }
  expect(await onPage(browser, body, (page) => page.evaluate(read))).toEqual([null, true, false, 1, true])
})

test('the kit and the rule refuse a page without what they read', async ({ browser }) => {
  const noToolkit = onPage(browser, AREA, (page) =>
    page.evaluate(() => {
      delete window.__phone
      return window.__layout?.controls()
    }),
  )
  await expect(noToolkit).rejects.toThrow('the phone toolkit is not installed in this page')
  const noKit = onPage(browser, AREA, async (page) => {
    await page.evaluate(() => {
      delete window.__layout
    })
    return run(page)
  })
  await expect(noKit).rejects.toThrow('the layout kit is not installed in this page')
})
