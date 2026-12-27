import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium, type Browser, type BrowserContext } from 'playwright'
import { PNG } from 'pngjs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Census } from '../../../scripts/design/census.mjs'
import { SETTLE_ADVANCE_MS } from '../../../scripts/design/settle.mjs'
import { CALM_CONTEXT, CAPTURE_SCALE, named, type DifferenceRecord } from '../../../scripts/design/shot.mjs'
import { addProbe, configureShot, pauseClock, settle, takeShot } from '../../../scripts/design/take-shot.mjs'

// The seam: `takeShot(page, { block, ofFirstText, census, side })` in `scripts/design/take-shot.mjs`,
// driven by Playwright over `setContent` fixtures and judged on the colour bands of the stitched PNG.
// The fixtures live here and never in `screens.json`: each is a few solid bands, so a row drawn twice or
// never is a wrong colour at a known place.
//
// The step bound every case runs at: the same one the census test uses (`web/src/design/census.test.ts`):
// one page load starved of CPU takes 8 to 20 s beside the other workers, and 60 s is 3 times that.
const CENSUS_STEP_MS = 60_000
// The ceiling of one case: max(180000, 2 x slowest case, slowest case + CENSUS_STEP_MS) by the census
// rule. Measured 2026-11-07 (two runs of `vitest run src/design/take-shot.test.ts` beside `pytest -n 8` and
// `npm run typecheck` in loops, load average 17 to 20): slowest case 2455 ms ('refuses a page that jumps
// on a repeating timer'), the file 15.9 to 16.1 s in all. max(180000, 4910, 62455) = 180000, so the 180 s
// floor sets it. If a loaded run breaks it, cut fixtures; never loosen a bound.
const TAKE_SHOT_TEST_MS = 180_000

const VIEWPORT = { width: 375, height: 812 }
const FONT = resolve(__dirname, '../../node_modules/@fontsource/geist/files/geist-latin-400-normal.woff2')
const FACES = [400, 500, 600, 700]
  .map(
    (weight) =>
      `@font-face{font-family:'Geist';font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(FONT).toString('base64')}) format('woff2')}`,
  )
  .join('')

// A page of solid bands. `bands` are `[height, colour]` in CSS px, drawn in order.
const bands = (...list: Array<[number, string]>): string =>
  list.map(([height, colour]) => `<div style="height:${height}px;background:${colour}"></div>`).join('')

const html = (body: string, head = ''): string =>
  `<!doctype html><meta charset="utf-8"><style>${FACES}html,body{margin:0}body{font-family:'Geist',sans-serif}</style>${head}${body}`

const RED = '#ff0000'
const GREEN = '#00ff00'
const BLUE = '#0000ff'
const PURPLE = '#800080'
const ORANGE = '#ff8000'

let browser: Browser

beforeAll(async () => {
  browser = await chromium.launch()
  configureShot({ timeoutMs: CENSUS_STEP_MS, instant: new Date('2026-09-16T12:00:00-03:00') })
})

afterAll(async () => {
  await browser.close()
})

async function context(scale: number = CAPTURE_SCALE): Promise<BrowserContext> {
  const made = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: scale, ...CALM_CONTEXT })
  await pauseClock(made)
  await addProbe(made)
  return made
}

// One fixture, one fresh context: its settled page, then the shot.
async function shoot(markup: string, block: string | null = null, scale: number = CAPTURE_SCALE) {
  const made = await context(scale)
  try {
    const page = await made.newPage()
    await page.setContent(markup)
    const first = await settle(page, { advanceMs: SETTLE_ADVANCE_MS, afterGoto: true, ofFirstText: false })
    expect(first).toBeNull()
    return await takeShot(page, { block: block === null ? null : page.locator(block), ofFirstText: false, census: null, side: 'built' })
  } finally {
    await made.close()
  }
}

type Rgb = [number, number, number]
const rgb = (hex: string): Rgb => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as Rgb

// The colour at a CSS y (the middle of the row's device pixels), in the middle of the width.
function colourAt(png: PNG, cssY: number, scale: number = CAPTURE_SCALE): Rgb {
  const at = (Math.floor(cssY * scale) * png.width + Math.floor(png.width / 2)) * 4
  return [png.data[at] ?? -1, png.data[at + 1] ?? -1, png.data[at + 2] ?? -1]
}

function decode(shot: { png: Buffer | null; failure: string | null }): PNG {
  expect(shot.failure).toBeNull()
  if (shot.png === null) throw new Error('no PNG')
  return PNG.sync.read(shot.png)
}

const changed = named('the page changed while it was shot', 'built')

// What a page does on a scroll, done inside the `scrollTo` call: a `scroll` event arrives only at the
// browser's next rendering update, which a read of the page can beat.
const onScrollTo = (react: string) =>
  `<script>{ const jump = window.scrollTo.bind(window); window.scrollTo = (to) => { jump(to); ${react} } }</script>`

describe('takeShot on a phone page (scroll and stitch)', () => {
  it('refuses a page that jumps on its first scroll', async () => {
    const shot = await shoot(
      html(
        `<div id="hero" style="height:600px;background:${RED}"></div>${bands([1400, GREEN])}
         <script>addEventListener('scroll', () => { document.getElementById('hero').style.height = '900px' }, { once: true })</script>`,
      ),
    )
    expect(shot).toEqual({ png: null, failure: changed })
  }, TAKE_SHOT_TEST_MS)

  it('refuses a page that jumps on a repeating timer', async () => {
    const shot = await shoot(
      html(
        `<div id="hero" style="height:600px;background:${RED}"></div>${bands([1400, GREEN])}
         <script>let tick = 0
         setInterval(() => { if (scrollY > 0) document.getElementById('hero').style.height = 600 + (tick += 1) + 'px' }, 10)</script>`,
      ),
    )
    expect(shot.png).toBeNull()
    expect(shot.failure).not.toBeNull()
  }, TAKE_SHOT_TEST_MS)

  it('draws a top-sticky element below the fold and a fixed bar once each, with no gap', async () => {
    const shot = await shoot(
      html(
        `${bands([500, RED], [500, GREEN])}
         <div style="position:sticky;top:0;height:60px;background:${BLUE}"></div>${bands([340, PURPLE])}
         <div style="position:fixed;left:0;right:0;bottom:0;height:50px;background:${ORANGE}"></div>`,
      ),
    )
    const png = decode(shot)
    expect(png.height).toBe(1400 * CAPTURE_SCALE)
    expect(colourAt(png, 300)).toEqual(rgb(RED))
    expect(colourAt(png, 700)).toEqual(rgb(GREEN))
    expect(colourAt(png, 790)).toEqual(rgb(ORANGE))
    expect(colourAt(png, 1030)).toEqual(rgb(BLUE))
    expect(colourAt(png, 1100)).toEqual(rgb(PURPLE))
    expect(colourAt(png, 1380)).toEqual(rgb(PURPLE))
  }, TAKE_SHOT_TEST_MS)

  it('draws a bottom-sticky footer holding a fixed bar once at the end of its card, the bar once on frame 0', async () => {
    const shot = await shoot(
      html(
        `<div style="background:${RED}"><div style="height:1120px"></div>
           <div style="position:sticky;bottom:0;height:80px;background:${BLUE}">
             <div style="position:fixed;left:0;right:0;bottom:0;height:40px;background:${ORANGE}"></div>
           </div></div>${bands([600, PURPLE])}`,
      ),
    )
    const png = decode(shot)
    expect(png.height).toBe(1800 * CAPTURE_SCALE)
    expect(colourAt(png, 400)).toEqual(rgb(RED))
    expect(colourAt(png, 790)).toEqual(rgb(ORANGE))
    expect(colourAt(png, 740)).toEqual(rgb(RED))
    expect(colourAt(png, 1160)).toEqual(rgb(BLUE))
    expect(colourAt(png, 1190)).toEqual(rgb(BLUE))
    expect(colourAt(png, 1210)).toEqual(rgb(PURPLE))
    expect(colourAt(png, 1600)).toEqual(rgb(PURPLE))
  }, TAKE_SHOT_TEST_MS)

  it('refuses a header that collapses when the probe scrolls the page', async () => {
    const shot = await shoot(
      html(
        `<div id="header" style="height:200px;background:${RED}"></div>${bands([1000, GREEN])}
         <div style="position:sticky;top:0;height:60px;background:${BLUE}"></div>${bands([600, PURPLE])}
         <script>addEventListener('scroll', () => { document.getElementById('header').style.height = '50px' }, { once: true })</script>`,
      ),
    )
    expect(shot).toEqual({ png: null, failure: changed })
  }, TAKE_SHOT_TEST_MS)

  it('refuses an IntersectionObserver lazy list', async () => {
    const shot = await shoot(
      html(
        `<div id="list">${'<div class="row" style="height:100px;background:#00ffff"></div>'.repeat(30)}</div>
         <script>const seen = new IntersectionObserver((entries) => {
           for (const entry of entries) if (entry.isIntersecting) { entry.target.style.height = '180px'; seen.unobserve(entry.target) }
         })
         document.querySelectorAll('.row').forEach((row) => seen.observe(row))</script>`,
      ),
    )
    expect(shot).toEqual({ png: null, failure: changed })
  }, TAKE_SHOT_TEST_MS)

  it('refuses a sticky element that is stuck where the probe read it', async () => {
    const shot = await shoot(
      html(
        `${bands([300, RED])}<div style="height:100px;background:${GREEN}">
           <div style="position:sticky;bottom:0;height:1000px;background:${BLUE}"></div></div>${bands([1200, PURPLE])}`,
      ),
    )
    expect(shot).toEqual({ png: null, failure: named('a pinned element could not be placed', 'built') })
  }, TAKE_SHOT_TEST_MS)

  it('stitches a page whose root has scroll-behavior: smooth', async () => {
    const shot = await shoot(html(bands([600, RED], [600, GREEN], [600, BLUE]), '<style>html{scroll-behavior:smooth}</style>'))
    const png = decode(shot)
    expect(png.height).toBe(1800 * CAPTURE_SCALE)
    expect(colourAt(png, 300)).toEqual(rgb(RED))
    expect(colourAt(png, 900)).toEqual(rgb(GREEN))
    expect(colourAt(png, 1500)).toEqual(rgb(BLUE))
  }, TAKE_SHOT_TEST_MS)

  it('takes one frame of a page that fits the phone', async () => {
    const shot = await shoot(html(bands([400, RED])))
    const png = decode(shot)
    expect(png.height).toBe(VIEWPORT.height * CAPTURE_SCALE)
    expect(png.width).toBe(VIEWPORT.width * CAPTURE_SCALE)
    expect(colourAt(png, 200)).toEqual(rgb(RED))
  }, TAKE_SHOT_TEST_MS)

  it('draws a fixed bar once when its child sets visibility: visible and has a pseudo-element', async () => {
    const shot = await shoot(
      html(
        `<style>.bar{position:fixed;left:0;right:0;bottom:0;height:60px;background:#808080}
         .bar .child{visibility:visible;height:60px;background:${ORANGE}}
         .bar .child::after{content:'';display:block;position:absolute;left:0;right:0;top:0;height:10px;background:${BLUE}}</style>
         ${bands([1000, RED], [500, PURPLE])}<div class="bar"><div class="child"></div></div>`,
      ),
    )
    const png = decode(shot)
    expect(png.height).toBe(1500 * CAPTURE_SCALE)
    expect(colourAt(png, 790)).toEqual(rgb(ORANGE))
    expect(colourAt(png, 756)).toEqual(rgb(BLUE))
    expect(colourAt(png, 1470)).toEqual(rgb(PURPLE))
    expect(colourAt(png, 1442)).toEqual(rgb(PURPLE))
  }, TAKE_SHOT_TEST_MS)

  it('crops a section to its own columns and rows, on every frame', async () => {
    const shot = await shoot(
      html(
        `${bands([900, RED])}<div id="card" style="margin-left:51.4px;width:200.2px;height:400px;background:${GREEN}"></div>${bands([900, BLUE])}`,
      ),
      '#card',
    )
    const png = decode(shot)
    // Out to whole CSS px: columns 51 to 252 (201 wide), rows 900 to 1300, the grow path's crop.
    expect(png.width).toBe(201 * CAPTURE_SCALE)
    expect(png.height).toBe(400 * CAPTURE_SCALE)
    expect(colourAt(png, 200)).toEqual(rgb(GREEN))
    expect(colourAt(png, 2)).toEqual(rgb(GREEN))
    expect(colourAt(png, 398)).toEqual(rgb(GREEN))
  }, TAKE_SHOT_TEST_MS)

  it('crops a section to its CSS size at deviceScaleFactor 1, the scale of the screen images', async () => {
    const shot = await shoot(
      html(
        `${bands([900, RED])}<div id="card" style="margin-left:51.4px;width:200.2px;height:400px;background:${GREEN}"></div>${bands([900, BLUE])}`,
      ),
      '#card',
      1,
    )
    const png = decode(shot)
    // The same CSS crop as at scale 2, columns 51 to 252 and rows 900 to 1300, with one device px per CSS px.
    expect(png.width).toBe(201)
    expect(png.height).toBe(400)
    expect(colourAt(png, 200, 1)).toEqual(rgb(GREEN))
    expect(colourAt(png, 398, 1)).toEqual(rgb(GREEN))
  }, TAKE_SHOT_TEST_MS)

  it('takes a page whose textarea holds more text than its box, as the grow path did', async () => {
    const lines = Array.from({ length: 30 }, (_, at) => `line ${at}`).join('\n')
    const shot = await shoot(html(`<textarea style="display:block;height:56px;width:300px">${lines}</textarea>${bands([200, RED])}`))
    const png = decode(shot)
    expect(png.height).toBe(VIEWPORT.height * CAPTURE_SCALE)
    expect(colourAt(png, 150)).toEqual(rgb(RED))
  }, TAKE_SHOT_TEST_MS)

  it('refuses a page that fits whose element scrolls inside itself, naming it as the inner scroll', async () => {
    const shot = await shoot(
      html(`<div style="height:100px;overflow:auto"><div style="height:400px;background:${RED}"></div></div>${bands([200, BLUE])}`),
    )
    expect(shot.png).toBeNull()
    expect(shot.failure).toBe(named('the page scrolls inside an element', 'built'))
  }, TAKE_SHOT_TEST_MS)
})

describe('takeShot reading on after a miss', () => {
  // A census that only counts `atShot`: a miss at the second top read must not call it.
  const counting = () => {
    const calls = { atShot: 0 }
    const census: Census = {
      record: {},
      before: async () => {},
      atShot: () => {
        calls.atShot += 1
      },
      after: async () => {},
      dispose: async () => {},
    }
    return { calls, census }
  }

  // Every offset the page is scrolled to, in order, and the shot itself.
  async function watched(markup: string, onDifference?: (record: DifferenceRecord) => void) {
    const made = await context()
    try {
      const page = await made.newPage()
      await page.setContent(
        markup +
          `<script>window.__scrolls = []; const go = window.scrollTo.bind(window)
           window.scrollTo = (to) => { window.__scrolls.push(to.top); go(to) }</script>`,
      )
      expect(await settle(page, { advanceMs: SETTLE_ADVANCE_MS, afterGoto: true, ofFirstText: false })).toBeNull()
      const { calls, census } = counting()
      const shot = await takeShot(page, { block: null, ofFirstText: false, census, side: 'built', onDifference })
      const scrolls = await page.evaluate(() => (window as unknown as { __scrolls: number[] }).__scrolls)
      return { shot, scrolls, atShot: calls.atShot }
    } finally {
      await made.close()
    }
  }

  // 3000 px: frames at 0, 812, 1624 and 2188. The hero grows on the first scroll, so frame 1 misses;
  // `later` runs on every scroll beyond it.
  const jumps = (later = '') =>
    html(
      `<div id="hero" class="hero" style="height:600px;background:${RED}"></div>${bands([2400, GREEN])}
       ${onScrollTo(`
         if (scrollY === 812) document.getElementById('hero').style.height = '600.515625px'
         if (scrollY > 1000) { ${later} }
       `)}`,
    )
  const collapses = (extra = '') =>
    html(
      `<div id="header" class="header" style="height:200px;background:${RED}"></div>${bands([1000, GREEN])}
       <div style="height:300px"><div style="position:sticky;top:0;height:60px;background:${BLUE}"></div></div>
       ${bands([600, PURPLE])}${extra}
       ${onScrollTo(`if (scrollY > 0) document.getElementById('header').style.height = '50px'`)}`,
    )

  const recorded = async (markup: string) => {
    const records: DifferenceRecord[] = []
    const run = await watched(markup, (record) => void records.push(record))
    expect(records).toHaveLength(1)
    return { ...run, record: records[0] as DifferenceRecord }
  }

  it('reads the frames left after a miss and hands the unrounded difference, with no image', async () => {
    const { shot, scrolls, record } = await recorded(jumps())
    expect(shot).toStrictEqual({ png: null, failure: changed })
    expect(record).toMatchObject({ side: 'built', miss: { frame: 1, offset: 812 }, planned: 4, framesRead: 4, ending: 'complete' })
    expect(scrolls).toEqual([0, 0, 0, 812, 1624, 2188])
    expect(record.differences).toContainEqual(
      expect.objectContaining({ at: { frame: 3, offset: 2188 }, condition: 'height', path: 'div.hero', before: 600, after: 600.515625 }),
    )
    // The frame that passed before the miss is compared too: nothing differed there.
    expect(record.differences.filter((d) => d.at.frame === 0 || d.at.frame === null)).toEqual([])
  }, TAKE_SHOT_TEST_MS)

  it('keeps the reason, and what it read, when a later frame fails to read', async () => {
    const { shot, record } = await recorded(jumps(`window.matchMedia = () => { throw new Error('page text') }`))
    expect(shot).toStrictEqual({ png: null, failure: changed })
    expect(record).toMatchObject({ planned: 4, framesRead: 2, ending: 'reading failed' })
    expect(record.differences.map((d) => d.at.frame)).toContain(1)
    expect(JSON.stringify(record)).not.toContain('page text')
  }, TAKE_SHOT_TEST_MS)

  it('keeps the reason when a later frame does not settle, and stops there', async () => {
    const { shot, scrolls, record } = await recorded(jumps(`setInterval(() => { document.body.dataset.tick = String(Math.random()) }, 1)`))
    expect(shot).toStrictEqual({ png: null, failure: changed })
    expect(record).toMatchObject({ planned: 4, framesRead: 2, ending: 'stopped' })
    expect(scrolls).toEqual([0, 0, 0, 812, 1624])
  }, TAKE_SHOT_TEST_MS)

  it('plans the frames only for the difference when the second top read misses', async () => {
    const { shot, atShot, record } = await recorded(collapses())
    expect(shot).toStrictEqual({ png: null, failure: changed })
    expect(record).toMatchObject({ miss: { frame: null, offset: 0 }, ending: 'complete' })
    expect(record.planned).toBeGreaterThan(1)
    expect(record.framesRead).toBe(record.planned)
    expect(atShot).toBe(0)
  }, TAKE_SHOT_TEST_MS)

  it('notes a plan it cannot place as stopped, keeping the reason', async () => {
    const bar = `<div style="position:fixed;left:0;right:0;bottom:0;height:50px;transform:translateX(1px)"></div>`
    const { shot, record } = await recorded(collapses(bar))
    expect(shot).toStrictEqual({ png: null, failure: changed })
    expect(record).toMatchObject({ framesRead: 0, ending: 'stopped' })
    expect(record.differences.length).toBeGreaterThan(0)
  }, TAKE_SHOT_TEST_MS)

  it('gives the same outcome when the callback throws', async () => {
    const { shot } = await watched(jumps(), () => {
      throw new Error('a broken listener')
    })
    expect(shot).toStrictEqual({ png: null, failure: changed })
  }, TAKE_SHOT_TEST_MS)

  it('reads nothing extra without a callback, and nothing extra on a page that passes', async () => {
    const deaf = await watched(jumps())
    expect(deaf.shot).toStrictEqual({ png: null, failure: changed })
    expect(deaf.scrolls).toEqual([0, 0, 0, 812])
    const records: DifferenceRecord[] = []
    const passing = await watched(html(bands([600, RED], [1200, GREEN])), (record) => void records.push(record))
    expect(passing.shot.failure).toBeNull()
    expect(passing.scrolls).toEqual([0, 0, 0, 812, 988, 0])
    expect(records).toEqual([])
  }, TAKE_SHOT_TEST_MS)
})

// The sizes `takeShot` compares between two frames are the browser's own, unrounded (GH-2108).
describe('takeShot on a size that moves by less than 1/128 px', () => {
  // A 33 px band squashed from the top to 4.125 px, and to 33 times `second` on the first scroll. The page is
  // 820 px tall, so the second frame is 8 px down: further down, Chromium's floats lose the difference.
  const squashed = (second: number) =>
    html(
      `<div id="squashed" style="height:33px;transform-origin:top;transform:scaleY(0.125);background:${RED}"></div>${bands([787, GREEN])}
       ${onScrollTo(`if (scrollY > 0) document.getElementById('squashed').style.transform = 'scaleY(${second})'`)}`,
    )

  it('takes a page whose height goes from 4.125 to 4.124998092651367 px between frames', async () => {
    const shot = await shoot(squashed(0.12499994))
    expect(decode(shot).height).toBe((33 + 787) * CAPTURE_SCALE)
  }, TAKE_SHOT_TEST_MS)

  it('refuses a page whose height shrinks by 1/64 px between frames', async () => {
    const shot = await shoot(squashed(4.109375 / 33))
    expect(shot).toEqual({ png: null, failure: changed })
  }, TAKE_SHOT_TEST_MS)

  // The measured geometry (docs/evidence/GH-1908-archived-product-capture.md), with no injected size: the
  // "Restaurar" icon at its place on the page, whose path Chromium reads as 4.125 px high at offset 0 and
  // 4.124996185302734 px at offset 175, the second frame of this page.
  it('takes a page whose icon path reads a different height once it is scrolled', async () => {
    const icon = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" style="display:block"><path d="M4 12a8 8 0 1 0 2.3-5.6"/><path d="M4 4v4.5h4.5"/></svg>`
    const shot = await shoot(
      html(
        `<div style="height:231.3125px"></div><button style="display:block;border:0;padding:0">${icon}</button>${bands([733.6875, GREEN])}`,
      ),
    )
    expect(decode(shot).height).toBe((VIEWPORT.height + 175) * CAPTURE_SCALE)
  }, TAKE_SHOT_TEST_MS)
})
