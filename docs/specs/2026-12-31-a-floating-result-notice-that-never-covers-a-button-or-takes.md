---
status: draft
---
## Goal

Build `FloatingResult`, the notice that shows the result of a tap (success, attention or offline) over the page. It is for a seller who taps an action like Publish, Copy, Share or Send me a test on the phone and needs to know at once whether it worked. It takes no space, leaves no protected button covered and moves nothing under the seller's hand.

This is part 5 of 9 of GH-2320. No screen uses the component yet, so the seller sees no change.

## Acceptance criteria

- Each kind has its role and its text: success `status`, attention `alert` with the Attention icon, offline `status` with the Offline notice's title and detail. Passing nothing draws nothing.
- Neither the notice nor the page moves while a finger is down or before the page settles, and exactly one new placement follows.
- A banner that appears or leaves causes one new placement; an unrelated page change causes none.
- A new calculation caused by the notice's own placement or added room moves neither the notice nor the page.
- A newer result replaces the older one, so only one is drawn, and it starts on the same edge.
- No offline result is drawn while the global banner or the screen's own network-failure notice shows.
- After that other notice leaves, the hidden offline result is still not drawn, and the next offline result is, even with the same text.
- A long attention sentence is drawn in full, with no ellipsis, and scrolls inside the notice only when its height is capped.
- Taps go through the notice except when its text is height-capped and scrolls inside.
- The room added at the end of the page survives the notice and is removed when the screen is left.
- No observer or listener remains when no result shows, or after the screen is left.
- Nothing added here scrolls the page directly, `scrollIntoView` included; it only uses the existing page-scroll request.
- No screen mounts the component, and existing toasts and notices look and behave as before.
- The `front-exclude` entries of the three modules now used are removed, and one is added for `FloatingResult` and its hook.
- CI check `ci-ok` passes.

## Out of scope

- Mounting the notice on any screen, or changing any existing notice or toast.
- Marking the protected buttons on screens.
- Proving real geometry, which belongs to the part that puts the notice on Products.
- Protected buttons in a fixed or sticky row, which the existing planner does not support.
- Building or testing how long a result stays. The screens that use the notice follow the GH-2320 plan: 3 s for a success, and until the next tap or leaving the screen for the rest.

## Decisions

- The component has no timer, queue, close button or tap to dismiss; the screen decides when a result ends.
  - Reason: the screen passes one result or nothing, and taps go through the notice.
- An offline result hidden by another offline notice is spent and never appears later, including one already showing when the other notice arrives.
  - Reason: a late "You're offline" would probably be false, because the other notice usually leaves when the connection is back.
- Each tap gives a new result, even when its text repeats the last one.
  - Reason: a new offline failure must be seen even though an earlier one was spent.
- Success and attention results still show beside a banner and are placed around it.
  - Reason: only a second Offline notice would repeat what the banner says.
- A result that replaces another starts on the edge where that one is.
  - Reason: a second tap must not make the notice jump under the hand.
- The notice adds no new visual style, and a long attention sentence wraps in full.
  - Reason: the seller already knows these looks, and a cut sentence could hide what went wrong.
- An offline result has no rule of its own for when the connection returns.
  - Reason: the GH-2320 plan already sets how long it stays.

## Risks

- Placement is checked with faked measurements, so a problem with real geometry would appear only when the notice is put on Products.
- Room added by the notice changes the page's size, which could start a loop of new placements if planning again is not stable.
- The styles build on the position shared with today's toasts and the phone's offline banner, so a broad rule could change them.
- No drawing for this notice was found, so its look is unverified until the Products part.

## Screens

none

## Slices

### floating-result

#### Acceptance criteria

- `FloatingResult` and its placement hook meet every acceptance criterion of this Spec at the component, with measured boxes faked and the scroller driven by hand.
- No screen mounts the component, and it is listed in its own `front-exclude` file.

#### Risks

- none