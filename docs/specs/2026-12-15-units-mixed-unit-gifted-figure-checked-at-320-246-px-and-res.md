---
status: draft
---
## Goal

The owner of a small business reads on her phone what her Gifts cost her in a week or a month, on Home and on Analysis. This task proves that the long case reads in full at 320 px and 246 px: a money figure followed by a "without cost" mark that lists several Units. It also brings the product docs in line with the owner decision of 2026-12-13: "You gave away" is the Gift cost in money, never a quantity by Unit. It adds no new visible behaviour.

## Acceptance criteria

- A new e2e spec fakes only `/api/panel` and `/api/analysis` with `page.route` and signs in through the existing helpers. `web/src/api/fixtures/*.json` and `web/e2e/analysis.spec.ts` are not changed.
- Case "part pending", at 320 px and 246 px, on Home Week and Month, on an Analysis week card and on the Analysis month header: the document has `scrollWidth <= clientWidth`, and no computed `text-overflow: ellipsis` sits on the figure, the mark or their ancestors.
- In that same case, the money figure sits on one line and has the same font-size, weight and Tabular figures classes as the money figure next to it.
- In the Analysis mark [{kilogram,1.5},{unit,3},{liter,2}], `white-space` and `overflow-wrap` are `normal`, and each of '1,5 kg', '3 u' and '2 l', measured with a Range on the mark's text node, has exactly one line box.
- At computer width, the "You gave away" column shows the amount and its mark, and the document does not scroll sideways.
- Case "all pending", at 246 px on Analysis and on Home: the screen never shows "$ 0" for the gifted figure. Analysis shows the pending quantities followed by "without cost", and Home shows its existing "without cost" wording and note.
- The `mobile` e2e project passes, no list in `web/src/mobile-standard/offenders/` grows, and no copy key is added.
- `docs/product/results.md` no longer says that Analysis shows the gifted quantity; it says that Analysis shows the same Gift cost as Home for the same period.
- No file in `docs/product/` or `CONTEXT.md` describes "You gave away" as a quantity by Unit, says that a period without Gifts reads "0", or names `formatQuantityTotal`.
- The PR carries the Design capture of Home Week/Month and Analysis, phone and computer, with the mixed case.

## Out of scope

- Quantities by Unit under "You gave away", on any screen.
- Changing the shape of `/panel` or Home Today.
- Removing `quantity_gifted` from the API, or sending pending quantities by Unit from the API.
- Letting a Unit be chosen in any screen.
- New copy keys, generated docs, or growth of any offender list.
- Redesigning the gifted figure or its mark.

## Decisions

- The narrow-width proof goes in its own e2e spec, with the fake responses built inside it.
  - Reason: `analysis.md` forbids editing the shared fixtures and `analysis.spec.ts` to test the by-Unit marks.
- The "one line box per quantity" check applies only on Analysis. On Home, the checks are the money figure, its note and the absence of overflow and "…".
  - Reason: `/panel` sends `gift_cost` with no quantities, so there is no quantity to measure on Home.
- The money figure keeps its `nowrap`; only the "without cost" mark may wrap, between quantities.
  - Reason: the owner's decision 2 from part 6 (break only at " · ") moves to the mark once the owner decision of 2026-12-13 turns the figure into money, and `analysis.md` already says a money figure never wraps.
- Invariants 1, 3, 4 and 5 of the request do not apply to "You gave away". Invariants 2, 6 and 7 still apply.
  - Reason: those invariants described a gifted quantity by Unit, which the owner decision of 2026-12-13 dropped.
- The PM consolidates `quantity.md` in the approval, and the PR only fixes the stale `results.md` line.
  - Reason: `analysis.md` and the glossary already match what was built, and `quantity.md` was the file that still contradicted the owner decision.

## Risks

The current pending mark in Analysis is read from a single pending quantity per figure through `legacyPendingByUnit`. A three-Unit mark may not be expressible through a faked `/api/analysis` response without a contract change, and that change is out of scope: it has to be reported, not built.
At 246 px a nine-digit money figure plus its mark may not fit, which is a finding to report. The money figure must never wrap.
A wrap fix in CSS could touch rules shared with neighbouring money figures and change their look.

## Screens

none

## Slices

### gifted-cost-narrow-proof

#### Acceptance criteria

- A new e2e spec, with `page.route` for `/api/panel` and `/api/analysis`, proves the part-pending case at 320 px and 246 px on Home Week/Month, an Analysis week card and the Analysis month header, plus the computer column: no sideways scroll, no ellipsis, the money figure on one line with its neighbour's size, weight and Tabular figures classes, and in the Analysis mark each quantity on one line box, with `white-space` and `overflow-wrap` `normal`.
- The same spec proves the all-pending case once at 246 px on Analysis and on Home, with no "$ 0".
- The `results.md` line about Analysis showing the gifted quantity is corrected, and no doc names `formatQuantityTotal` or describes "You gave away" as a quantity by Unit.
- The `mobile` project passes, offender lists, copy keys, shared fixtures and `analysis.spec.ts` are unchanged, and the Design capture is attached to the PR.

#### Risks

- pending-by-unit-wire-limit
- money-figure-fit-at-246
- shared-figure-css
