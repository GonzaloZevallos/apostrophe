---
status: draft
---
## Goal

Home's withdrawal-reason lines on Week and Month read pending quantities by Unit, the way Analysis already does, so a seller can trust Profit and never mistakes an unknown cost for $0. A fully pending line shows each Unit in its own abbreviation, never summed. An unreadable pending quantity fails the whole Home read and shows the existing generic error. A gram Business sees Home exactly as it does today. The gram-only leftovers are deleted, and a lock test keeps the single "without cost" builder. This is part 2 of 2 of GH-1487, for the small-business owner who checks the period on the phone.

## Acceptance criteria

- `web/src/api/panel.ts` exports `PanelPeriodView`, `PanelPeriodsView`, `PanelAnswerView` and `toPanelView`. `toPanelView` maps only each period's `withdrawals` through `toReasonCostView` and leaves debts and stock unchanged.
- `getPanel()` returns `Promise<PanelAnswerView>` through `toPanelView`, and `panelQuery` keeps its options.
- `PeriodFigures.tsx`, `InicioPanel.tsx` (and `Inicio.tsx` if it names the type) are typed on the view types and call `reasonCostParts`.
- No non-test screen module imports `ReasonCost`, `PanelPeriod`, `PanelPeriods`, `PanelAnswer` or `Analysis`. `PanelTab` is allowed.
- A gram Business reads Home exactly as before on Today, Week and Month, including "N g without cost" on a fully pending withdrawal line and the fixed "includes pending cost" note on a partly pending one.
- A fully pending withdrawal line shows its quantities without cost, each Unit in its own abbreviation and never summed, and never "$ 0". A partly pending line shows its amount and the fixed note, with no quantities.
- With an in-memory clone of `panel.json` where one withdrawal's `pending_quantity` is -1:
  - Home shows role alert with `t('common:genericError')`;
  - the whole screen has no "You're offline", no "$ 0" and no "without cost";
  - after unmounting, serving the good `panel.json` and remounting, today's marks show.
- `InicioFondo` renders an empty container for the same clone.
- `legacyReasonCostParts` and its `formatGrams` and `ANALYSIS_TEXT` imports are deleted from `analisisCost.ts`.
- The old `pendingSuffix(grams)` and its test cases are deleted from `analisis/pendingSuffix.ts`.
- The `src/screens/analisisCost.ts` entry is removed from `copyImports.json`.
- `web/src/architecture/pendingMarkBuilder.test.ts` exists, with a pure `pendingMarkViolations(path, source)` and a walker over every non-test `.ts`/`.tsx` under `src/screens/` with no exclude list. It passes on the code.
- The lock's inline self-test checks that each of these fails:
  - destructured `pending_quantity`;
  - `pending_quantity` after a URL containing `//`;
  - `const { pendingSuffix } = ANALYSIS_TEXT`;
  - an aliased import.
- The same self-test checks that each of these passes:
  - a commented-out `pending_quantity`;
  - the import path `'../analisis/pendingSuffix'`.
- `PeriodFigures.test.tsx` builds view objects with `pending_by_unit`. `Inicio.test.tsx` and `InicioPanel.test.tsx` keep the wire-shaped `pending_quantity` at fetch.
- No edit to `web/src/api/fixtures/*.json` or `web/e2e/analysis.spec.ts`. No tsc or oxlint silencing comment is added.
- `ci-ok` is green and the e2e shards ran. The PR attaches the mobile e2e result and the offender counts, with no new offender.
- The PR states that `front-exclude.json` has no GH-1480 part 1 entry to remove. It also carries the note that nobody has checked whether an approved drawing keeps the mark on one line.

## Out of scope

- Letting a seller choose a Unit on screen.
- Any change to Analysis wording.
- Quantities on a partly pending Panel figure.
- Any change to the mark's layout.
- A new retry or new wording for Home's generic error.
- Server or wire-shape changes to `/panel`.
- Editing `web/src/api/fixtures/*.json` or `web/e2e/analysis.spec.ts`.

## Decisions

- A rejected Panel read shows Home's existing generic error, never the Offline notice, with no new retry or text.
  - Reason: The cause is bad data, not the network. Reusing the existing screen needs no new drawing (PM interview, Q4).
- The rule that an unreadable pending quantity fails the whole read now covers the Panel as well as Analysis, and the Profit and Panel glossary entries say so.
  - Reason: Home shows the same withdrawal-reason costs as Analysis, so a half figure there would break the same promise (PM interview, Q3).
- Only the fully pending withdrawal line shows quantities. A partly pending line keeps its amount and the fixed note.
  - Reason: That is how Home draws these lines today (`amount ?? marker`), and `results.md` keeps quantities out of a partly pending Panel figure.
- The mark's layout is not touched. Whether an approved drawing keeps it on one line is left to the owner through a PR note.
  - Reason: Drawing as guide puts a departure from a drawing in the owner's hands, and this task changes nothing visible for a gram Business (PM interview, Q5).

## Risks

- If the rejection error is classified as a network failure, Home would show the Offline notice instead of the generic error.
- A lock regex that is too broad could flag legitimate import paths or URLs. The self-test cases guard against this.
- Nobody has checked whether an approved drawing keeps the mark on one line. The owner decides.

## Screens

The screens come from the design stage. This task reuses Home's existing Week/Month result rows and its existing generic error state, and adds no new screen.

## Slices

### home-pending-by-unit-and-lock

#### Acceptance criteria

- `getPanel` returns the view types through `toPanelView`, and Home's screens use `reasonCostParts` on them, with no non-test screen importing the wire types.
- A gram Business reads Home exactly as before. A fully pending withdrawal line shows each Unit in its own abbreviation, never "$ 0".
- A pending quantity of -1 in an in-memory clone shows the generic error with no "You're offline", "$ 0" or "without cost", and `InicioFondo` is empty. A later good read shows today's marks.
- `legacyReasonCostParts`, the old `pendingSuffix(grams)` and the `analisisCost.ts` entry in `copyImports.json` are gone.
- `pendingMarkBuilder.test.ts` passes on the code with no exclude list, and its self-test cases behave as specified.
- `ci-ok` is green, the e2e shards ran, and there is no new mobile offender.

#### Risks

- offline-misclassification
- lock-false-positive
- one-line-mark-unverified