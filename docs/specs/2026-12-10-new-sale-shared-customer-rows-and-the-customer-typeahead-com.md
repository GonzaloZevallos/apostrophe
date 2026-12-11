---
status: draft
---
## Goal
This task moves the Customer search's row logic into one shared rule, `customerRows`, in `web/src/sales/customerSearch.ts`. It also adds an unrouted Customer typeahead, `web/src/screens/ventas/CustomerTypeahead.tsx`. The coming computer layout of New sale (the New sale register) will use it to choose the Customer in place, matching exactly as the phone Sheet does. The seller sees nothing new until the register part wires it in, and the Customer search Sheet behaves exactly as before.

## Acceptance criteria
- `customerRows({ customers, recent, query, recentLimit })` lives in `sales/customerSearch.ts`. It follows `searchView`: a typed query returns the matches, and otherwise it returns the resolved recent Customers, up to `recentLimit`. It has unit tests in `customerSearch.test.ts`.
- `CustomerSearchSheet` gets its rows from `customerRows` with `RECENT_ROWS`. Its existing tests stay green. Neither component filters or orders Customers itself.
- `CustomerTypeahead` is a combobox with the props `recentIds`, `onChosen(customer | null)` and `onCreate(prefill)`.
- The typeahead's label is the new key `SALES_TEXT.newSaleRegister.customerLabel` ("Customer"), added through the baseline script. Every other text reuses the `SALES_TEXT.customerSearch` keys.
- The typeahead reads the Customer list once, and only when the field is focused or holds text. A test at `fetch` checks that it is not read before focus.
- With no text, the typeahead lists at most 8 recent Customers, filtered through `customerRows` with `recentLimit` 8, and "No customer" is the only exit. Empty `recentIds` give no recent rows and no heading.
- An accented, capitalised query matches part of a name or phone number, as the Customer search does.
- With text typed, "Create «query»" and "No customer" are both offered.
  - "No customer" is offered in every state and calls `onChosen(null)`.
  - "Create «query»" appears only when the trimmed text is not empty. It calls `onCreate(prefillOf(query.trim()))`, closes the list and keeps the typed text.
- Nothing is highlighted when the list opens or the text changes. ArrowDown and ArrowUp move the highlight and stop at the ends. The option order is the Customers, then "Create «query»" when offered, then "No customer".
- A Customer is chosen only by a click or by Enter on the highlighted row. Enter on a highlighted exit acts like a click on it. Enter with nothing highlighted chooses nobody and calls `preventDefault`.
- Escape closes the list, keeps the typed text and calls `preventDefault`. Typing or ArrowDown reopens the list.
- After a choice (a Customer or "No customer"), the list closes and the typeahead clears its own text.
- States:
  - While the list read has no data, `RECENT_ROWS` "Loading customers" skeleton rows show.
  - A failed read with no data shows "Customers did not load." with "Try again". Try again returns focus to the field and re-runs the read.
  - Typed text with no matches shows the Customer search's no-match line, and the exits are still offered.
- `CustomerTypeahead` is listed in `web/scripts/docs/front-exclude.json`, and no module imports it.

## Out of scope
- Routing or importing the typeahead, the New sale register layout, and what the field shows after a choice.
- Any change to `prefillOf`, or to the Customer search Sheet's behaviour or text.
- Any glossary term or ADR change.

## Decisions
- "Create «query»" is offered only when the trimmed text is not empty, as in the Sheet. "No customer" is always offered.
  - Reason: "Create «»" with nothing typed has no name to pre-fill, and the Sheet already behaves this way.
- `onCreate` receives `prefillOf(query.trim())`.
  - Reason: it is the same text the Sheet sends and the "Create «…»" label shows, so what the seller reads is what the form receives.
- Nothing starts highlighted, the highlight stops at the ends, and Enter with no highlight chooses nobody and calls `preventDefault`.
  - Reason: nothing is chosen without a deliberate act, and the sale is never submitted by accident.
- Escape keeps the typed text. A choice clears it. Create keeps it.
  - Reason: a stale query is never left over a different selection, and Create keeps the typed text as the Sheet does.
- Loading, failed and no-match states follow `searchView` and reuse only the Customer search's keys. The failed state is the named exception to the Offline notice (GH-1013).
  - Reason: the field never looks empty while loading, and no wording is invented.
- `CustomerTypeahead` is added to `front-exclude.json` until the register part wires it in.
  - Reason: owner's decision D-62e6dc23 lets a part that adds a module not yet wired into a screen exclude it, and the part that wires it removes the entry.

## Risks
- The extraction could change the Sheet's matching or order without anyone noticing. The existing Sheet tests and the `searchView` table are the guard.
- Combobox semantics could be misread: the active option must never be marked as chosen with `aria-selected`.

## Screens
none

## Slices
### customer-rows-and-typeahead
#### Acceptance criteria
- `customerRows` is extracted with unit tests, and `CustomerSearchSheet` uses it with `RECENT_ROWS` while its tests stay green.
- `CustomerTypeahead` meets every criterion above: reads only on focus or text, at most 8 recent Customers, matches regardless of accents and capitals, exits as specified, keyboard highlight and Enter, Escape, and the loading, failed and no-match states. All of this is covered by tests at `fetch`.
- `CustomerTypeahead` is in `web/scripts/docs/front-exclude.json` and is imported nowhere.
#### Risks
- sheet-behaviour-regression
- combobox-selection-semantics