---
status: draft
---
## Goal

A seller picking from a long list while recording something can clear a search that didn't find the option with one tap and type again, without losing their place or anything already entered. To do this, the search inside every Selector's list becomes the app's shared `SearchField`, with the same height, icon and clear button (×) as the app's other searches, on the phone and on the computer.

## Acceptance criteria

- The search inside a Selector's list is the shared `SearchField`, on the phone and on the computer; `.selector-lista__buscar` and its `::placeholder` rule no longer exist in `web/src/styles/app.css`.
- With text typed, one tap or pointer click on × empties the search and shows the full list, with focus still in the search field.
- On the phone, clearing keeps the list open; on the computer, clearing with the pointer keeps the dropdown open.
- Enter on × clears the text, picks nothing and leaves the list open.
- The × appears only when there is text, and its accessible name is "Clear", from a shared key in `web/src/copy/locales/en/common.json` with its `en-XA` twin regenerated.
- The search keeps the accessible name "Search" and the placeholder "Search", and the existing tests that look it up by that name stay green.
- The search stays in view while the list scrolls, clear of the phone's status bar area, with no background behind it.
- On the computer there are at least 8 px on all four sides of the field.
- On the phone there are 8 px below the field, its sides line up with the list, and they are at least 8 px from the screen edge.
- The search still appears only with more than 8 options and starts empty each time the list opens; matching, option order and the taps to choose are unchanged.
- In the computer dropdown, arrows, the first Enter in the field, Escape and Tab behave as before.
- `SearchField.tsx` and every `.search-field*` rule are unchanged, and no new CSS selects them.
- Typed text never goes to the console, storage or a URL.
- `docs/product/selector.md` says the list's search is the shared `SearchField` and that clearing neither closes the list nor picks a value, and `docs/product/shared-controls.md` names the Selector's list as a use of the field; both in Rioplatense Spanish.
- New tests in `Selector.computer.test.tsx` and `Selector.phone.test.tsx` cover clearing on each layout and Enter on ×; the web typecheck, lint and tests pass and `ci-ok` is green.

## Out of scope

- Any change to `SearchField` or its styles; if it lacks something the Selector needs, the work stops and reports it.
- A look of the Selector's own for its search field.
- A new keyboard route to × in the computer dropdown.
- Redrawing `Componentes.dc.html`.
- The other parts of GH-1827.

## Decisions

- The shared field ships as it is, with its visible border, 16 px corners, magnifier and ×, in place of the filled pill drawn in `Componentes.dc.html`.
  - Reason: the owner accepted this departure ("Drawing 1: accept"), and `shared-controls.md` says there is one search field and that its text wins over a drawing.
- On the computer, Tab from the search still closes the list and returns to the field, so × is for the pointer.
  - Reason: the request keeps the Selector's keyboard behaviour unchanged, and keyboard users can still delete the text as they do today.
- On the phone the field has 8 px below it and its sides line up with the list; the minimum of 8 px on all four sides applies to the computer dropdown.
  - Reason: the request gave a measure only for the dropdown's edge, and the drawing shows 8 px below the field on the phone.
- A repeated Enter from a held key is dropped in the list's search.
  - Reason: it is the shared field's existing rule for every screen, and the first Enter still acts as before.
- `shared-controls.md` is corrected in the same change.
  - Reason: its sentence saying only the Products search uses the field becomes false.

## Risks

- The task is blocked by #1844 and cannot start until it lands.
- The computer dropdown picks the active row on Enter, so an Enter on × that reached it would choose an option by mistake; the shared field stops it, and a test must prove it.
- If the shared field turns out to lack something the Selector needs, the work stops and is reported.

## Screens

The screens come from the design stage.

## Slices

### selector-shared-search

#### Acceptance criteria

- Every Selector list with more than 8 options shows the shared `SearchField`, named "Search", on the phone and on the computer.
- Clearing with × empties the search, keeps the list open, keeps focus in the search field and picks nothing, including with Enter on ×.
- The field stays in view while the list scrolls, with at least 8 px on all four sides on the computer, and on the phone 8 px below and sides lined up with the list.
- The Selector's old search styles are deleted, and `SearchField` and its styles are unchanged.
- `selector.md` and `shared-controls.md` describe the new behaviour, and the web typecheck, lint and tests pass.

#### Risks

- none