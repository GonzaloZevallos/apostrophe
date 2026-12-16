---
status: draft
---
## Goal

This part finishes the Customer typeahead, which no route mounts yet. It gives the popup its styles: the popup sits over the New sale form on the computer without pushing it down, and scrolls inside itself. It also brings the "Customer typeahead" section of `docs/product/customer-search.md` in line with the code, so a reader can predict every read and see where the status block sits. It serves the computer job already in `customer-search.md` (choose the Customer from the list under the field without leaving the sale) and GH-1437's job (a failed read, and coming back from another window). Nothing reaches a screen until #1404 mounts the typeahead.

## Acceptance criteria

- `web/src/screens/ventas/CustomerTypeahead.css` exists, `CustomerTypeahead.tsx` imports it, and it uses only design tokens, with no loose hex or px.
- The typeahead root, popup and options carry `customer-typeahead__*` classes, while name, phone and mark keep the `customer-search__*` classes.
- The root is positioned to anchor the popup, and the popup is absolute, under the input, at the field's full width and above the content.
- The popup uses the surface, border, radius and elevation tokens of the computer's Selector dropdown, and no new token is added.
- The popup is the single scroll area, with a max-height, `overflow: auto` and `overscroll-behavior: contain`, and the status block scrolls with the listbox.
- The status block has spacing from tokens.
- Every option is a row with the icon first when it has one, and a Customer option stacks name over Phone number with no icon.
- "Create «query»" and "No customer" get no separator, no dimmer text and no new element.
- Every option row is at least `--alto-tocable` tall, with hover and `:active` states from tokens.
- One assertion in `CustomerTypeahead.test.tsx` checks that the popup and the options carry their classes.
- The component markup changes only by added classNames, and the existing typeahead tests stay green unchanged.
- `CustomerSearchSheet.tsx` is untouched, and the component stays listed in `web/scripts/docs/front-exclude.json`.
- The "Customer typeahead" section of `docs/product/customer-search.md`, in Rioplatense Spanish, defines "popup", "status block" and "listbox".
- The section says the status block sits in the popup, outside the listbox, above it.
- The section states that one read happens per focus from outside the widget while armed, and that a window blur disarms it.
- The section states that the first focus always reads, even with the window unfocused, because armed starts true.
- The section states that Try again reads once even when disarmed, so with no data a failed read always leaves Try again.
- The section states that focus moving inside the widget never reads, and that rows can be stale after a window blur and return.
- The section names `web/src/architecture/customerTypeaheadUnrouted.test.ts`.
- The section fixes the drift toward the code: up to 8 recents (`RECENT_LIMIT`), the listbox `hidden` while closed, and the popup's `onMouseDown` keeping the focus in the field.
- The section adds a bullet saying the popup's styles (surface, option rows, hover and press) have no drawing and still await the owner's approval.
- `vitest`, `web`, `docs` and `ci-ok` are green.

## Out of scope

- Mounting or routing the typeahead, removing its `front-exclude.json` entry, and what the field shows after a choice (#1404).
- Keyboard handling: arrows, Enter, Escape and `aria-activedescendant`.
- Any change to `CustomerSearchSheet.tsx`, to copy or to the Copy module.
- A new token, component or visual element, including an icon on Customer options.
- Phone behaviour, computer polish, Design capture and screen images.

## Decisions

- The popup reuses the surface, border, radius and elevation tokens of the computer's Selector dropdown. If none fits, the work stops and asks.
  - Reason: a list that opens under a field then looks like the same kind of thing everywhere, and no new token is invented.
- The popup is the single scroll area, and the status block scrolls with the listbox.
  - Reason: no status ever sits pinned over the options, and the page behind never scrolls.
- Every option shares one row layout. Customer options keep no icon, and the exits get no separator or dimmer text.
  - Reason: a Customer reads the same in the Sheet and in the typeahead, and anything more is scope without value.
- In the doc, "popup", "status block" and "listbox" are doc-only words, not glossary terms.
  - Reason: the rule "status block outside the listbox" needs precise words, and they never reach a screen.
- The popup's styles are recorded as awaiting the owner's approval, not as approved.
  - Reason: no drawing exists, and the owner approves what is visible at #1404, before mounting.
- The component stays listed in `front-exclude.json` (D-62e6dc23).
  - Reason: the part that wires it, #1404, removes the entry.

## Risks

The Selector dropdown may have no token for one of the popup's properties. The work then stops to ask instead of inventing a value.
A CSS `display` rule on the listbox or the options could override `hidden` and show a closed listbox.
The visual result is only judged by the owner when #1404 mounts the typeahead.

## Screens

none

## Slices

### customer-typeahead-styles-and-read-rule

#### Acceptance criteria

- `CustomerTypeahead.css` is imported by the component and uses tokens only, with no loose hex or px.
- The popup is anchored under the field at full width, above the content, and is the single scroll area with `overscroll-behavior: contain`.
- Every option is a row with the icon first when it has one, and a Customer option has name over phone and no icon.
- Every option row is at least `--alto-tocable` tall, with hover and `:active` from tokens.
- Name, phone and mark keep the `customer-search__*` classes.
- One test assertion checks the `customer-typeahead__*` classes on the popup and the options, and the existing typeahead tests stay green unchanged.
- The "Customer typeahead" section of `customer-search.md` defines popup, status block and listbox, and states that the status block sits outside the listbox.
- The section states the five read rules and names `web/src/architecture/customerTypeaheadUnrouted.test.ts`.
- The section fixes the drift toward the code and adds the bullet saying the popup's styles are pending the owner's approval.
- `CustomerSearchSheet.tsx` is untouched, the component stays in `front-exclude.json`, and `vitest`, `web`, `docs` and `ci-ok` are green.

#### Risks

- no-fitting-token
- css-overrides-hidden-listbox