---
status: draft
---
## Goal

The Stock withdrawal detail shows each line in its Product's own Unit and a total with one group per Unit, in the server's order. The delete confirmation names that same total. A figure that can't be read shows the shared "can't be shown" sentence in its own place. This is for the seller checking a withdrawal or about to delete it, on any Unit and any Withdrawal reason, so they know exactly what left stock and what comes back.

## Acceptance criteria

- `WithdrawalLine.unit` is required in `web/src/api/stock.ts`.
- `Withdrawal` gains `total_quantity_by_unit: { unit: Unit; quantity: number }[]`.
- `total_quantity` stays in the type, and no screen reads it.
- The `withdrawal` fixture has a kilogram line and a unit line. Its `total_quantity_by_unit` is the sum per Unit in the server's enum order (kg 2 + u 3 reads "3 u · 2 kg"), and `total_quantity` stays the server's sum.
- `tests/test_contract_shapes.py` passes unedited.
- Each detail line shows `quantityText(line.quantity, line.unit)` with `cifra-n`.
- A line whose quantity or Unit is unreadable (undefined, `'stone'`, `'constructor'`) shows only the shared `QuantityCantBeShown` in place of its figure and gets `retiro__linea--sin-cifra`.
- `WithdrawalFacts` takes the required prop `total: string | null` and always renders a third `retiro__dato` row "Total" (`STOCK_TEXT.withdrawalTotalLabel`), a one-line withdrawal included. Its `dd` has `cifra-n`, or `QuantityCantBeShown` on null.
- `WithdrawalDetail` calls `totalText(withdrawal.total_quantity_by_unit)` once per render and feeds that result to Facts and the confirmation. `WithdrawalDetailBehind` makes its own single call.
- `totalText` never throws and never sorts.
- Readable total: the confirmation is `borrasElRetiroDel(reason, date, total)` with the same text as the Total row.
- Unreadable total:
  - the confirmation is `deleteWithdrawalWithoutQuantity(reason, date)`, with no figure and no "grams";
  - `attention` is `STOCK_TEXT.quantityCantBeShown` with the Attention icon;
  - Delete still works.
- No figure is ever shown as 0 or in assumed grams, and the total is never derived from the lines (or the reverse).
- `WithdrawalDetail.tsx`, `WithdrawalFacts.tsx` and `EntriesList.tsx` import no quantity formatting from `format/money`.
- `quantityImports.test.ts` covers both withdrawal files.
- No copy parameter is named after grams.
- If `totalText` is listed in `web/scripts/docs/front-exclude.json`, its entry is removed.
- `.retiro__linea` styling:
  - the name span gets an ellipsis (`min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap`);
  - the figure gets `flex-shrink:0`;
  - `--sin-cifra` wraps;
  - no other CSS changes.
- Mobile check states at 320 and 246 px pass with no new offender, and no offender list grows:
  - a detail with kg and u lines, a 60-character name with no spaces and a three-Unit nine-digit total;
  - its delete confirmation;
  - a detail with an unreadable line and total.
- Testing Library on the detail covers:
  - kg and u lines;
  - a mixed total in enum order;
  - a single-Unit total;
  - the confirmation naming the same total;
  - an unreadable Unit on a line and on a total entry showing the sentence;
  - the confirmation without the figure.
- `web/e2e/withdrawals.spec.ts` migrates every locator on quantity text that changed (`−5 g`, `−2 g`, `/−1 g/`, `/1 g go back to stock\./` and the rest), with `\s` where U+00A0 sits, and puts nothing back.
- One e2e case uses the API to set two Products to kilogram and unit and record a mixed withdrawal, then asserts the lines, the total and the confirmation.
- tsc, oxlint, vitest, pytest and e2e with the mobile project are green.
- `docs/api/**`, `docs/architecture/generated/**` and `docs/architecture/decisiones.md` are not committed.

## Out of scope

- The withdrawal form (`WithdrawalForm.tsx`) and its tests, which #1516 owns. The only allowed change is adding `unit` to a test literal if tsc requires it.
- Any "without cost" part on the withdrawal detail.
- Removing `total_quantity` from the front type or the API response.
- Choosing a Product's Unit on a screen.
- The Stock entry delete confirmation, the threshold and Home, which belong to other parts.

## Decisions

- The Total row always shows, a one-line withdrawal included.
  - Reason: the confirmation always names a total, so the screen always shows the figure it refers to, and a row that only sometimes appears makes the layout less predictable.
- Each unreadable figure is handled on its own, instead of failing the whole reading as the Stock screens do.
  - Reason: the seller must still be able to delete the withdrawal, and a readable figure must not be hidden because a neighbour failed.
- With an unreadable total, the confirmation names the reason and date and says what was taken goes back to stock, with no amount and never "grams".
  - Reason: blocking the deletion would trap the seller, and saying "grams" would assume a Unit (Assume nothing).
- A total with several Units wraps between whole Unit groups and is never cut with an ellipsis. Only the Product name is cut.
  - Reason: a figure that has been cut can be misread as a smaller number (Phone first).
- The Total row and the per-Unit figures are not verified against a drawing. Any difference from an approved drawing goes to the owner in the Design capture review.
  - Reason: Drawing as guide leaves departures to the owner, not to a role.

## Risks

- Locators in the e2e suite that rely on the old gram text can break. They are migrated in this task under D-69509906, and old text is never put back.
- The nine-digit three-Unit total at 246 px may overflow if the wrap is not between groups. The Mobile check states cover it.
- #1583 may change `stock.md` and `quantityImports.test.ts` first. This task builds on its result and must not revert it.

## Screens

The screens come from the design stage.

## Slices

### withdrawal-detail-per-unit

#### Acceptance criteria

- Lines show each Product's Unit, and the Total row shows one group per Unit in the server's order ("3 u · 2 kg"), always present.
- The confirmation names the same total. With an unreadable total, it has no figure and no "grams", the detail shows `STOCK_TEXT.quantityCantBeShown` with the Attention icon, and Delete still works.
- An unreadable line or total shows only the shared `QuantityCantBeShown` in its own place, never 0 or "g".
- The API type and fixture carry `unit` and `total_quantity_by_unit`. `total_quantity` is kept and read by no screen, and `tests/test_contract_shapes.py` passes unedited.
- `quantityImports.test.ts` covers both withdrawal files, and no `format/money` quantity import remains in them.
- Mobile check states at 320 and 246 px pass with no new offender.
- The e2e locators are migrated with `\s`, nothing is put back, and the mixed-Unit e2e case passes.
- tsc, oxlint, vitest, pytest and e2e with the mobile project are green.

#### Risks

- e2e-locator-migration
- narrow-phone-wrap
- depends-on-1583
