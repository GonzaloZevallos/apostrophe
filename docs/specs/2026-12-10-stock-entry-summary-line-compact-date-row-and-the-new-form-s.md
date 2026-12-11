---
status: draft
---
## Goal

Ships the presentational pieces of the new "Stock came in" form (GH-1049, part 2 of 4). These are `EntrySummary` (the summary line for a new entry and the compact date row for an edit) and the form's new copy in `copy/stock.ts`. They serve the seller who records stock that just came in and wants to see at once what each unit cost. No screen mounts them yet, so nothing a seller sees changes in this part.

## Acceptance criteria

- `web/src/screens/stockEntry/EntrySummary.tsx` exists and no screen mounts it.
- For a new entry with a valid quantity and a cost above 0, `EntrySummary` reads "That is $X each · date: today", where `$X` is the value from `unitCost` formatted with the Business's Money format.
- For a new entry with no cost, a negative Adjustment included, `EntrySummary` reads "date: today" alone.
- For a new entry whose quantity is not valid yet, `EntrySummary` renders nothing.
- When `unitCost` returns null, `EntrySummary` shows no amount, no $0 and no error, only the date text.
- `EntrySummary` never divides or rounds the cost itself: the amount comes only from `unitCost`.
- On an edit, `EntrySummary` shows the compact date row with the entry's own date, which can be changed, and no "That is $X each".
- On an edit, picking a date after the Business's today shows the inline error from `copy/stock.ts` under the date row, with the Attention icon next to its sentence; today is accepted; the entry's own date stays the valid value; and the component reports the date as invalid to its caller.
- `EntrySummary` takes today from what the app already gives for the Business and never works out its own day.
- `copy/stock.ts` has the new keys: the title and the editing title; 'What came in', 'How much', 'Where from', 'How much you paid' and '(required for a purchase)'; 'Has {quantity} {unit} today'; the summary texts; 'Record · {quantity} {product} in', 'Save changes' and 'Delete entry'; and the inline errors.
- The old stock-form copy keys are still present.
- `web/scripts/docs/front-exclude.json` lists `EntrySummary`.
- Testing Library tests of `EntrySummary` cover the half-up amount, "date: today" alone without a cost, nothing before a valid quantity and a future date rejected on edit.
- Neither the component nor its tests write a unit ("g") or a currency symbol as a literal.

## Out of scope

- Mounting `EntrySummary` in any screen, and rewriting the Stock entry form (part 4 of GH-1049).
- Removing the old copy texts.
- How Save changes behaves when the date is invalid.
- Backdating a new entry in the new form.
- Showing the unit cost on an edit.
- Drawing "Has {quantity} {unit} today": in this part the key only exists in `copy/stock.ts`.
- Selector, product order, e2e locator, Mobile check or offender changes.

## Decisions

- An edit shows only the compact date row, with no "That is $X each".
  - Reason: the request gives the amount only to a new entry. Adding it to an edit would be a visible addition that neither the request nor the drawing asks for. The form rewrite can raise it against the drawing.
- A null from `unitCost` shows the date text alone, with no amount and no error.
  - Reason: the seller's cost is valid, so it is not an error, and $0 each would hide a real cost (invariant 4).
- The future-date message appears under the date row as soon as the date is picked, with the Attention icon. Today is allowed, and the entry's own date stays the valid value.
  - Reason: this follows the icon-and-text rule and the existing rule that a Stock entry's date may not be in the future.
- `EntrySummary` has no loading state of its own. The caller keeps invariant 7 by passing no valid quantity, or by not mounting the summary, while the reads load.
  - Reason: the component is presentational. The form rewrite owns the reads and wires and tests this.
- The new-entry date is read-only text in this part.
  - Reason: the request says "date: today". Whether the new form allows backdating belongs to the rewrite and its drawing.

## Risks

The half-up test can pass by accident if its case does not land exactly on a .5 at the Business's decimals.
If the future-date check uses the device clock instead of the Business's today, it can reject a valid date around midnight.

## Screens

none

## Slices

### entry-summary-and-copy

#### Acceptance criteria

- `EntrySummary` renders "That is $X each · date: today" for a new entry with a valid quantity and a cost above 0, "date: today" alone with no cost or a null from `unitCost`, and nothing before the quantity is valid.
- On an edit, `EntrySummary` renders the compact date row with the entry's own date, rejects a date after the Business's today with the inline error and the Attention icon, and accepts today.
- `copy/stock.ts` has every new key listed in the request, and the old keys stay.
- `web/scripts/docs/front-exclude.json` lists `EntrySummary`, and no screen mounts it.
- Testing Library tests cover the half-up amount, "date: today" alone, nothing before a valid quantity and a future date rejected on edit.

#### Risks

- half-up-test-coverage
- business-today-source