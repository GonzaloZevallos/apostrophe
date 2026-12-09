---
status: draft
---
## Goal

The seller opens the Sales tab on the phone and reads in one glance which period she is on (Today, Week, Month or Dates), how many sales it holds and what they add up to. The figures come from exactly the cards listed below. This task mounts the existing Sales summary header (`SalesSectionHeader`, built in #1039) in place of the old period total line. It also brings the loading, empty and failed states into the new style, so that a real zero can always be told apart from "not loaded yet".

## Acceptance criteria

- The Sales tab shows the Sales summary header, with the heading "<period> · N sales" and the period total on the right. The old period total line is gone.
- The period name is the `label()` of the selected `SALES_PERIODS` tab (Today, Week, Month or Dates) and never shows dates.
- The header's count and total equal the number of cards and the sum of their totals (one card per Sale, shipping included, paid or not), including after save, delete and Undo.
- Loading:
  - the header shows the name and the compact loading marker;
  - the list shows the shared list-shaped loading state with `aria-busy="true"` and the accessible name `sales:loading.label`;
  - nothing shows a digit, a currency symbol or empty wording.
- Empty: the full header ("0 sales" and a zero in the Money format), then one line, `EMPTY_STATE_KEYS.salesList`.
- Failed: the header shows the name only, then the Offline notice or the generic error.
- A Dates range that can't be used (a blank date, or a start after the end) shows only "Dates", with no figures and no loading marker. The list and the Dates fields stay as they were.
- Changing tab or range never shows a previous view's figures or cards. The query uses no `placeholderData` and no `keepPreviousData`, and a code comment says so.
- `rangeLabel`, the inline reduce, and the old line's markup and CSS rules are deleted. The three old classes return 0 hits in `web/`, `scripts/` and `docs/`, and `.ventas__cabecera` stays.
- The e2e Sales spec reads the level-2 heading "<period> · <N sales>" and the total inside the "Sales summary" group. The Ventas, VentasOscuro, VentasCompu and VentasCompuOscuro steps in `scripts/design/screens.json` use `{ press: 'Week' }`.
- `web/scripts/docs/front-exclude.json` no longer lists `salesSums` or `SalesSectionHeader`.
- `Ventas.test.tsx` (role and name only) covers:
  - header = list;
  - a table of loading, loaded, empty, offline and server error;
  - the held sequence Today → Dates (edited range) → Week;
  - each tab's heading label.
- Mobile check: the before and after offender counts show 0 new offenders and 0 entries that now pass.
- The PR has light and dark Design captures of `/sales`.

## Out of scope

- Showing the covered dates for Today, Week or Month anywhere on the tab.
- Showing what is owed, what was received, Profit or Cash in the header.
- Any change to the cards, the period tabs or the Dates inputs.
- New copy; every text comes from existing Copy module keys.
- Announcing the change to sellers, or a separate rollout.

## Decisions

- The texts quoted in the PRD for the empty line and the loading name are those of the existing keys (`EMPTY_STATE_KEYS.salesList`, `sales:loading.label`), and the key wins over the quote.
  - Reason: the request names the keys, not new wording, so this task adds no copy.
- This task removes the `salesSums` and `SalesSectionHeader` entries from `front-exclude.json`.
  - Reason: D-62e6dc23 says the part that wires a module into a screen removes its entry.
- Any mention of the three old classes elsewhere in `docs/`, such as in `sales.md`, is reworded in this task.
  - Reason: the request requires 0 hits in `docs/`, and D-69509906 forbids putting the element back.
- The loading header shows the name plus the compact loading marker, as the delivered component draws it.
  - Reason: `SalesSectionHeader` already decides this, and the PRD follows it.

## Risks

- The `docs/` grep can fail on product files that still name the old classes; they have to be reworded, never left in.
- Migrating the e2e and design-capture locators can break the e2e and the design captures if any use of the old classes is missed.
- The held-request screen test depends on the query never reusing previous data; a default added later in a shared query client would break it.

## Screens

The screens come from the design stage.

## Slices

### mount-sales-summary-header

#### Acceptance criteria

- The Sales tab mounts `SalesSectionHeader`, with the period name from the selected tab and figures from `salesSums` of the loaded list only.
- The loading, loaded, empty, failed and unusable-Dates states behave as the acceptance criteria above say, with no stale figures across a tab or range change.
- The old line's markup, CSS and the three classes are gone from `web/`, `scripts/` and `docs/`, and the e2e and `screens.json` locators are migrated.
- The `front-exclude.json` entries are removed, the screen tests pass, the Mobile check shows 0 new offenders and 0 entries that now pass, and the PR has the light and dark Design captures of `/sales`.

#### Risks

- docs-grep-hits
- e2e-locator-migration
- stale-query-default
