---
status: draft
---
## Goal
Whoever maintains the product can trust a red Screen images run: the capture refuses a shot only when a screen really changed while it was being shot.

Today `VariedadArchivada` fails because one icon height moves by 0.0000019 px and the capture compares sizes already rounded to 0.01 px. This task makes the size comparison use unrounded values, for every screen, so that every row captures `ok` and every screen image can stay current. Sellers see no change.

## Acceptance criteria
- A width or height counts as changed when its unrounded values differ by 1/128 px or more, and a smaller difference does not count. One shared comparison applies this to every reader of sizes in the capture tooling, with no exception by screen, side or element type.
- A check in `web/src/design/shot.test.ts` with the measured numbers (4.125 and 4.124998092651367) fails on the code before the fix and passes after it, and the delivery shows both results.
- A 1/64 px change in width and a 1/64 px change in height are both refused.
- Every existing refusal case in `web/src/design/shot.test.ts` and `web/src/design/take-shot.test.ts` still refuses.
- A browser fixture with the measured geometry is in `web/src/design/take-shot.test.ts` if it fails before the fix in local Chromium; otherwise the delivery says it does not reproduce there.
- The census prints sizes rounded to 0.01 in the same format as before.
- The diagnostic of a refused shot lists only size differences that refuse it, with no "not failing today" part, and prints no page text.
- `scripts/design/screen-images.sh --out <dir> --twice`, run in the container without `--apply`, reports every row `ok`, `VariedadArchivada` included, and no row whose two captures differ in pixels.
- ADR-0052 and `docs/product/design-capture.md` describe the delivered comparison and diagnostic, and `docs/evidence/GH-1908-archived-product-capture.md` records the result.
- The pull request head has both the `ci-ok` and `capture` checks green.

## Out of scope
- Any change to the archived Product page, which stays read-only with "Restore" as its one action, or to any other app screen or shared control.
- How `top` is rounded or compared, and `PAGE_TOP_SLOP`.
- Any new wait, wider tolerance, mask, hidden element or row-specific branch, under `scripts/design/` or in `screens.json`.
- Loosening or removing an existing refusal case.
- The closed `shot:` reason table and its exact match.
- Committing files under `docs/assets/screens/` or touching `.github/`.
- The Screen images run on `master` that publishes the images, which is observed after the merge.

## Decisions
- Only the rounding branch of the request applies.
  - Reason: the evidence file names the Rounding case, with one height differing by far less than 1/128 px and identical icon pixels.
- The "not failing today" part of the diagnostic is removed.
  - Reason: it lists size differences of 1/128 px or more that are not refused, and under the new rule all of those are refused.
- A listed census change may print two equal sizes.
  - Reason: the request keeps the census format rounded to 0.01, and a change of 1/128 px can round to the same value.
- If another row fails in the container run, it is reported with its note and the task is not done.
  - Reason: loosening the capture to get a green run would bring back the loss of trust this task removes.
- If the failure no longer reproduces or no longer matches the Rounding case, no fix is written and the task goes back to the Tech Lead.
  - Reason: the fix is only justified by the measured cause.

## Risks
- Two sizes that differ by 1/128 px or more but round to the same 0.01 pass today and will be refused, so another row could start to fail.
- The container run covers only the Screen images rows, so desktop captures depend on the unit tests for this rule.
- The cause was measured only in the pinned container, not on a real phone, in Safari or at scale 3.

## Screens
none

## Slices
### unrounded-size-comparison
#### Acceptance criteria
- The check with the measured numbers fails before the fix and passes after it.
- A 1/64 px change in width or in height is refused, and every existing refusal case still refuses.
- Every reader of sizes uses the one shared comparison, and sizes are rounded only when printed.
- The full container run with `--twice` and without `--apply` reports every row `ok` and no row that differs in pixels.
- ADR-0052, `docs/product/design-capture.md` and the evidence file match what was delivered.
- The pull request head has both `ci-ok` and `capture` green.
#### Risks
- none