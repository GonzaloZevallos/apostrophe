# GH-2598: the full slide of `SlidingRow`, checked in a browser

`fullSlide` was turned on for "Collect" in `ClienteFila.tsx` in the working copy only, never committed. Real touch
through the DevTools protocol, production build, Playwright project `secure-origin`, viewport 390 px (row width 390,
scroll width 780). **Only Chromium was checked**: not Safari, not a real phone.

**Known limit:** if the element under the finger is removed during a touch, its release never reaches the row and
runs nothing. The next touch works. There is no listener for it.

## Run 2 (valid): commit `689e56833ec79b5288c6ff965fe9220affce47bd`

All five checks passed on the finished code. Positions are `scrollLeft` in px.

| Check | Released at | Rests at | What was seen |
| --- | --- | --- | --- |
| 1. A release after native scroll sends `touchend`; a cancel sends `touchcancel` | 204; cancel at 305 | 80; 80 | `touchend`; `touchcancel`, 0 runs |
| 2. Mandatory snap brings the row back | 204; 34 | 80; 0 | from far out to 80, to 0 when 0 is nearer |
| 3. The sticky action | held at 109, 154, 204, 340 | | right edge 390 short of the point; at 340 left edge 50 = content's right |
| 4. After a run the row ends at 0 | 342 | 0 | 0 on reaching 0 and after still frames; 1 run, `detail` 0 |
| 5. `scrollLeft` inside `touchend` is the released position | held 342, read 342 | 0 | equal |

- Computed `left` of the action: `0px` with the sign on; `310px` (`calc(100% - 80px)`) off, again after sliding back to 190.
- Computed `scroll-snap-align` of the marker: `none` while the row returns and rests closed after the run; `end` otherwise, and from the next touch.
- Still tap on the returning row (finger down at 313, lifted at 220): 0 more runs, rests at 80; the tap clicks the row's link.
- Vertical scroll starting on the returning row (down at 331, lifted at 8): 0 more runs, rests at 80.
- Full slide with reduced motion (released at 341): 1 run, rests at 0.

## Run 1: smallest build (uncommitted, on `780687b72`)

The gate before writing the option. The five checks passed: releases at 204 and 34 rested at 80 and 0; travel at 110,
154, 204 kept the action's right edge at 390; held at 341 the action sat at left 49, beside the content; released at
342, read 342 in `touchend`, rested at 0.

Two faults of that build, fixed before run 2:

- A cancelled touch ran the action: `touchcancel` still shared the handler of `touchend`.
- With reduced motion the run ended at 80, not 0: `scroll 0`, then the browser's snap of the gesture moved it to 80.
  The closing mark was removed on reaching 0. It now stays until the row is touched again or an action takes focus.

## The script

Run as a temporary spec in `web/e2e/`, with `openDebtor` as in `slidingRowLook.spec.ts`; it is not committed. Each
`click` on "Collect" was recorded with its `detail` and `preventDefault`ed, and each touch event with `scrollLeft`.

```ts
await openDebtor(page)
const row = page.locator('[data-list-row]', { has: collectLink(page, DEBTOR) })
await record(row) // logs touchstart, touchend, touchcancel and clicks
await holdRowTouch(page, row, async (finger) => {
  for (const distance of [115, 165, 215]) {
    await finger.slideTo(distance)
    say(await read(page, row)) // scrollLeft, mark, closing, action and content edges, computed left, marker snap
  }
  await finger.lift() // checks 1, 2, 3; again with slideTo(45)
})
await holdRowTouch(page, row, async (finger) => {
  await finger.slideTo(330)
  await finger.slideTo(215) // the sign goes off
  await finger.slideTo(330)
  await finger.cancel()
})
await holdRowTouch(page, row, async (finger) => {
  await finger.slideTo(330)
  await finger.lift() // checks 4, 5
})
await expect.poll(() => row.evaluate((element) => element.scrollLeft)).toBe(0)
// Returning row: a full slide, then at once touchStart at x = 30 and either touchEnd (tap) or six
// touchMove upwards and touchEnd (vertical), through withTouch.
await page.emulateMedia({ reducedMotion: 'reduce' }) // and the full slide once more
```
