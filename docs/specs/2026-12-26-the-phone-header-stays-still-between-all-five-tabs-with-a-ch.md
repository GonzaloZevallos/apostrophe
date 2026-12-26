---
status: draft
---
## Goal

A seller who switches between tabs on the phone sees only the content change. The Settings avatar, the title or date, the bottom bar and its + stay exactly where they were on Home, Analysis, Sales, Customers and Products, also while a tab is loading, in error, empty or offline. Home, Analysis and Sales move to the shared header row that Customers and Products already use, and an e2e guard, committed before the fix, keeps it that way.

## Acceptance criteria

- At 320 and 390 px, on the five tabs, the avatar's box, the left edge and vertical centre of the title or date, the row's height, and the bottom bar with its + are the same within 0.5 px, for every pair of tabs in the same state.
- The same measures hold for every pair of states of one tab: loading, error, empty, offline and with data.
- `web/e2e/nothingSharedMoves.spec.ts` is committed before the fix, takes its tabs from `SCREENS` with `kindOf(entry, 'phone') === 'root'`, has no exception and no tolerance above 0.5 px, and does not use `settle()` for readiness.
- For every tab and state, the guard asserts that the state was reached before measuring; a state not reached or a missing element is its own failure.
- The guard is listed in `scripts/e2e_screen_specs.json` under the 13 screens the request names, in sorted position.
- `docs/evidence/GH-2138/guard.md` holds the red run with real distances and the later green run, each as printed with its command and commit, and the red lines are not edited.
- Home, Analysis and Sales render their phone header through `PhoneHeaderRow`, and none of them has a CSS rule of its own for the row's height, padding, alignment or right edge.
- In `PhoneHeaderRow`, the title or date, the actions and the avatar are direct children of one row element, title or date first and avatar last, and the date never carries the class `encabezado__titulo`.
- Elements, texts, accessible names, font sizes and weights of every header are unchanged, except that the empty, inert "Editar" span is removed.
- The computer looks as before; on Sales the title is a direct child of `.ventas__cabecera`, with no avatar.
- A search for `inicio-cabecera__` in `web/`, `scripts/` and `tests/` finds nothing, and `homeDateLine.spec.ts` and `offlineBanner.spec.ts` are migrated without putting the old elements back.
- `DESIGN_STANDARDS.md`, "Visual bar", has the rule "Nothing shared moves", names the guard as its test and does not claim that it covers 1280 px.
- `docs/product/shared-controls.md` is identical to the file at commit `20b31fe0f`, or is left as master has it when master already has the section "Lo que se repite entre pestañas no se mueve".
- The guard, `homeDateLine`, `offlineBanner`, `productsHeader`, `customersTitleRow` and `mobile.spec.ts` are run on the final code and their results reported, and `ci-ok` is green.
- `docs/evidence/GH-2138/` has `tabs-320-light.png`, `tabs-320-dark.png`, `tabs-390-light.png` and `tabs-390-dark.png`, taken on the final code with the five tabs side by side showing data; the script that makes them is not committed.
- `TodayDateRow.tsx`, `today.css` and `web/src/architecture/pressedBlock.bdc2945.ts` are not in the diff.
- The pull request says in one line that `shared-controls.md` already states computer rules and a 1280 px test that GH-2139 delivers, and lists any pinned position updated elsewhere because of the fix.

## Out of scope

- Any header redesign, new element or computer polish.
- The round "+" in a tab's own header, which the guard does not compare.
- The switched-off Today header.
- The computer rules and the 1280 px test, which GH-2139 delivers.
- Any document under `docs/product/` other than `shared-controls.md`, including the lines of `navigation.md` that describe the empty "Editar" place.

## Decisions

- The delivered `shared-controls.md` is the file at commit `20b31fe0f`, even if the branch received another version from the product definition.
  - Reason: the request fixes that exact file, and the PM could not read the commit, so the PM's version is provisional.
- Whether the section already exists is checked on master, never on the task branch.
  - Reason: the provisional definition uses the same heading and could make the replacement look done.
- The stale "Editar" lines in `navigation.md` are reported as an outside finding and not edited here.
  - Reason: the request forbids touching any other document under `docs/product/`.
- The evidence stays in `docs/evidence/GH-2138/`.
  - Reason: the request names that path, although this task has another number.
- The guard and the fix are delivered in one pull request, as separate commits.
  - Reason: the guard fails until the fix lands, so it cannot be merged alone.

## Risks

- The guard makes many navigations and could time out or be flaky; it needs an explicit timeout and real readiness checks, and a red run caused by a timeout is not evidence.
- The provisional definition of `shared-controls.md` could overwrite the file from `20b31fe0f`; the final file must be compared with that commit.
- Content under the header moves about 8 px on three tabs, so a position pinned in another spec may need updating.
- The sheets go stale if the row changes after they are taken.

## Screens

The screens come from the design stage. No new screen is added: only the phone header of Home, Analysis and Sales changes position.

## Slices

### phone-header-stays-still

#### Acceptance criteria

- The guard is committed first and its red run, with real distances, is recorded in `docs/evidence/GH-2138/guard.md`.
- Home, Analysis and Sales use `PhoneHeaderRow` on the phone, and the guard passes on the final code without having been loosened.
- Every use of a removed class is migrated, and nothing else in the headers changes on the phone or the computer.
- The written rule, `shared-controls.md` as fixed by the request, the green run and the four sheets are in the same pull request, with `ci-ok` green.

#### Risks

- guard-flakiness
- shared-controls-overwrite
- pinned-positions-elsewhere