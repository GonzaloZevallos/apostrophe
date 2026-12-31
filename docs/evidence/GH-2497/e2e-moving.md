# A debtor's row while it moves (GH-2502)

Customers, "Owed to you", below 900 px. Spec: `web/e2e/slidingRowLook.spec.ts`.

```
npm --prefix web run e2e -- slidingRowLook.spec.ts
```

`:active` is forced through the DevTools protocol, because Chromium drops it when a touch scroll
starts. This proves the styles, not what iOS does.

## Without the fix

The same command, with `SlidingRow.tsx`, `SlidingRow.css` and `app.css` taken from the merge base
(`a2dcc3a13`): 6 failed, each of

- `a slid debtor's row has no fill on its content (light, 320 px)`
- `a slid debtor's row has no fill on its content (light, 390 px)`
- `a slid debtor's row has no fill on its content (light, 430 px)`
- `a slid debtor's row has no fill on its content (dark, 320 px)`
- `a slid debtor's row has no fill on its content (dark, 390 px)`
- `a slid debtor's row has no fill on its content (dark, 430 px)`

Every one of the six reports these soft failures.

Focus: `focused, half way`, `focused, open`, `focused, back at the start, finger down`. In light at
320 px the content's background is `rgb(226, 241, 232)` where `rgba(0, 0, 0, 0)` is expected, and
its shadow is `rgb(226, 241, 232) -8px 0px 0px 0px, rgb(226, 241, 232) 8px 0px 0px 0px` where
`none` is expected. Avatar and transform are as expected.

Pressed: `pressed, half way`, `pressed, open`. In light at 320 px the background is
`rgb(255, 255, 255)` where transparent is expected, the transform is
`matrix(0.98, 0, 0, 0.98, 0, 0)` where `none` is expected, and the avatar is `rgb(246, 247, 245)`
where `rgb(255, 255, 255)` is expected.

Two checks pass without the fix by design: the geometry (the row opens by the width of "Collect"
and its scroll width does not change) and the pressed `box-shadow`, which is `none` either way.

## With the fix

6 passed (1.6 min). Run again after merging master at `af71742d8`, together with
`slidingRowEdge.spec.ts`: 12 passed (1.9 min).

## What the captures show

Taken with a temporary `page.screenshot` that is not in the committed spec.

**Half way, touch held, `:active` forced, link not focused** (320, 390 and 430 px, light and dark).
The content is on the page's own background: no fill, no side shadow, no shrink. The avatar keeps
its resting colour. "Collect" comes in from the right edge. The 390 px pair is committed:
`half-way-390-light.png`, `half-way-390-dark.png`.

**Pressed, closed, before the finger goes down** (same widths and themes). The content shows a
filled rectangle, shrunk and inset from the row's sides, and the avatar takes its pressed colour.
This change does not touch it. The shape of the tap belongs to part 2 of GH-2497 and is still open.

**Pulled past the end** (finger 120 px past what the row scrolls, same widths and themes). Headless
Chromium shows no overscroll: the row stays exactly at its end, with "Collect" flush against the
right edge and no fill on the content. So what shows past the end, as on iOS, was **not observed**.
The colour past the end belongs to part 3 of GH-2497 (GH-2503). It reached master after these
captures were taken, and `web/e2e/slidingRowEdge.spec.ts` checks it.

**Computer** (1024, 1280 and 1440 px, light and dark). The resting list, with "Collect" inside the
row. The six captures are byte-identical to the same captures taken on the merge base: nothing
changed.
