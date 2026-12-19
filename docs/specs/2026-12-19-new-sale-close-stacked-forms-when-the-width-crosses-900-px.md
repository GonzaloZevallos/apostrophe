---
status: draft
---
## Goal

New sale's host (`NewSaleSheetHost.tsx`, not routed until the flip of GH-496) draws the computer register at 900 px and wider and the phone Sheet below that. This task makes a crossing of 900 px close any form stacked over the sale: Customer search, Create customer, Collect (its method Selector included) and the line detail. The seller lands back on the sale with every line, the Customer, the Note and the date intact. It is for the owner of a small business working from the phone, so a crossing never costs them the Sale in progress.

## Acceptance criteria

- `closeStacked()` in `NewSaleSheetHost.tsx` returns without doing anything while `over.kind === 'collect' && savingRef.current`. Otherwise it calls `sheet.closeAll()`.
- One effect keyed on `useViewport()`, with a `lastViewport` ref latch, calls `closeStacked()` once per real crossing. It returns if the ref equals the viewport, and otherwise writes the ref first and then calls `closeStacked()`. It never writes `over` or the draft directly.
- With each stacked form open at a crossing, the form closes and the router depth is 0. This covers Customer search, Create customer untyped and typed, Collect and the line detail.
- After a crossing, the pathname, lines, Customer, Note and date are intact. Neither "Discard the sale?" nor "Discard the customer?" shows.
- Collect with its method Selector open (depth 2) returns to depth 0 in one crossing.
- A crossing at depth 0 issues no navigation.
- A crossing during a Collect save leaves Collect open.
- Crossing there and back closes the form again on the second crossing.
- All of the above are covered by `NewSaleSheetHost.crossing.test.tsx`, rendered under `<StrictMode>`, switching width with `renderWithViewport` / `flipViewport` from `web/src/test-viewport.ts`, never a `matchMedia` stub.
- The width-change cases of `NewSaleSheetHost.register.create.test.tsx` and the crossing case of `NewSaleSheetHost.leave.test.tsx` assert the new rule.
- No Copy module key is added.
- `NewSaleSheetHost` keeps its `web/scripts/docs/front-exclude.json` entry and has no non-test importer.

## Out of scope

- Routing the host or removing its front-exclude entry (the flip of GH-496).
- Keeping scroll position, focus, or a form's unconfirmed input across layouts.
- Any notice or new text about the close.
- Changing the register's CustomerTypeahead text rule (`customerQuery`).
- Dedicated polish for the computer layout.

## Decisions

- A crossing closes every stacked form, replacing the GH-1605 part 3 rule that an open entry stays open and takes the new layout's shape.
  - Reason: decided in the interview. Landing back on the sale with nothing committed lost serves the job better than carrying a form into a layout it was not opened for.
- A crossing never asks "Discard the sale?" or "Discard the customer?", even with a typed Create customer.
  - Reason: the interview settled no notice and dropping unconfirmed input. A question at a crossing the seller caused adds a step for nothing.
- The register's own CustomerTypeahead text keeps its existing rule at a crossing.
  - Reason: it is part of the register, not a stacked form, so the closing rule does not reach it.
- Tests switch width with the `test-viewport.ts` helpers instead of a `matchMedia` stub.
  - Reason: the host's existing tests forbid a `matchMedia` stub, and one convention keeps the suites comparable.

## Risks

While Create customer is open, the leave guard's floor is 1 or 2 and `sheetDirty` can be true, so `closeAll()` from there could trigger a question. The implementation must confirm no question appears without changing the guard's behaviour for Close, Escape or the back gesture.
Rewriting the GH-1605 part 3 width-change tests could weaken their coverage of Create customer's saved-token rules if cases are deleted rather than updated.
There is no approved drawing for a crossing, and the host is unrouted, so the visible result stays unverified until the flip.

## Screens

The screens come from the design stage.

## Slices

### close-stacked-forms-on-crossing

#### Acceptance criteria

- `closeStacked()` and the `lastViewport`-latched crossing effect exist in `NewSaleSheetHost.tsx`. They close every stacked form in one crossing, and do nothing while Collect saves or at depth 0.
- `NewSaleSheetHost.crossing.test.tsx` under `<StrictMode>` covers every stacked form (typed Create customer included), Collect at depth 2, depth 0, a Collect save and there-and-back. It asserts depth 0, the draft intact and no discard question.
- The existing width-change tests in `.register.create` and `.leave` assert the new rule, and the host stays unrouted with its front-exclude entry.

#### Risks

- leave-guard-floor-with-typed-create-customer
- weakened-gh-1605-width-tests
