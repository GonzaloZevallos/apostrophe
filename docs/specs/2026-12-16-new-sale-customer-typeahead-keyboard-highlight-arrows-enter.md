---
status: draft
---
## Goal

This part adds keyboard use to the unmounted Customer typeahead (`web/src/screens/ventas/CustomerTypeahead.tsx`), which is the computer's form of choosing a sale's Customer. A seller with their hands on the keyboard can move through the matches and pick a Customer, "Create «query»" or "No customer", or leave the list, without the mouse. A highlight is never a choice. The typeahead stays unrouted until #1404 mounts it, and the phone's `CustomerSearchSheet.tsx` does not change.

## Acceptance criteria

- The highlight is held as a `HighlightKey` (`null` is none) and resolved each render with `resolveHighlight(options, key)`. A re-read that drops the highlighted Customer leaves no highlight.
- Opening a closed list, any text change and Escape each clear the highlight. Hovering never moves it.
- The resolved option has the class `customer-typeahead__option--active`. It gets a surface from an existing token and a left accent bar like `prt__mark` (`--espacio-xs` wide, in `--acento`). No new token is added.
- The input has `aria-activedescendant` only while a highlight resolves. No element carries `aria-selected`, and every option id is built from its `HighlightKey`.
- An effect keyed on the resolved key calls `scrollIntoView({ block: 'nearest' })` on the highlighted option.
- While `isComposing`, every key is ignored.
- ArrowDown and ArrowUp always `preventDefault`. On a closed list, ArrowDown only opens it and ArrowUp does nothing. On an open list, `moveHighlight` moves the highlight, stopping at both ends without wrapping.
- Enter always `preventDefault` and acts only on the resolved highlighted option, exactly as a click on it does:
  - On a Customer or "No customer", it calls `onChosen`, closes the list and clears the text.
  - On "Create «query»", it calls `onCreate(prefillOf(trimmed))`, closes the list and keeps the text.
  - With no resolved highlight, it does nothing.
- Escape on an open list calls `preventDefault`, closes the list, keeps the text and clears the highlight. On a closed list it is not prevented.
- Tab never chooses. Home, End, PageUp and PageDown are not handled.
- With a failed Customers read, the keys behave the same: the arrows move among "No customer" and "Create «query»", Enter does nothing on the notice, and Escape neither retries nor dismisses the notice for good.
- The arrows, Enter and Escape never start a Customers read.
- The component header carries the open/close trigger table.
- The keyboard paragraph of `docs/product/customer-search.md` ("Customer typeahead") describes this behaviour.
- `CustomerTypeahead.test.tsx` (with `Element.prototype.scrollIntoView = vi.fn()` in `beforeEach`) covers the following:
  - The arrows highlight without choosing, and Enter on the highlighted row chooses.
  - Enter on "No customer" and on "Create «query»" works.
  - Enter with no highlight chooses nothing.
  - Escape and the arrows are default-prevented, Escape keeps the text, and Escape while the list is closed is not prevented.
  - Enter while composing chooses nothing.
  - A re-read that drops the highlighted Customer leaves Enter choosing nothing.
  - With a failed read and no data, ArrowDown and Enter reach "No customer".
  - `aria-activedescendant` is present only while a row is highlighted.
  - `scrollIntoView` was last called with `{ block: 'nearest' }`.
  - Escape and the arrows add 0 fetches.
- `CustomerSearchSheet.tsx` is unchanged.
- The component stays in `web/scripts/docs/front-exclude.json`, and `customerTypeaheadUnrouted.test.ts` passes.
- `vitest`, `web` (strict `tsc`, oxlint, nothing silenced), `docs` and `ci-ok` are green.

## Out of scope

- Mounting the typeahead, the computer layout of New sale, and what the field shows after a choice (#1404).
- Any change to `CustomerSearchSheet.tsx` or to the phone flow.
- Any new text, token, component or visual element.
- Wrapping at the ends, the Home/End/Page keys, and any new open/close-on-focus rule.

## Decisions

- With a failed Customers read, the keys follow the same rule as in any other state. Enter does nothing on the notice. Escape neither retries the read nor dismisses the notice for good. "Try again" stays reached with Tab.
  - Reason: The owner settled this in the interview (Q1). No key can choose or retry by surprise, and the keys never start a read.
- The highlighted option uses an existing token surface plus a `prt__mark`-style left bar. Hovering never moves the highlight.
  - Reason: The owner settled this in the interview (Q2). The highlight must not rely on colour alone, and no new token or element is added.
- Tab keeps its normal job and never chooses. Home, End and the Page keys are not handled.
  - Reason: The owner settled this in the interview (Q3). It is the smallest set of keys that meets the criteria, and a stray key can never pick a Customer.
- No focus-leave rule closes the list. Part 1's focus rules stay.
  - Reason: The owner overruled the focus-leave rule in Q3. Closing on focus leaving would close the popup when the seller tabs to "Try again", which sits inside the widget.
- The highlight look joins the popup styles awaiting the owner's approval, with no drawing.
  - Reason: No approved drawing exists for the popup, so there is no departure to record. #1404 takes the styles to the owner before mounting the typeahead.

## Risks

- No CI job runs a real browser, so `scrollIntoView`, `isComposing` and `aria-activedescendant` announcements are checked only in jsdom until #1404 checks them in a browser.
- If Escape on a closed list were prevented by mistake, the parent's single Escape listener (which yields to `defaultPrevented`) would stop closing a level.

## Screens

The screens come from the design stage. This part changes no mounted screen, because the typeahead stays unrouted until #1404.

## Slices

### customer-typeahead-keyboard

#### Acceptance criteria

- The arrows, Enter and Escape work on `CustomerTypeahead.tsx` as described in the Spec's acceptance criteria, and the highlight is never a choice.
- The highlighted option shows the `customer-typeahead__option--active` surface and left bar. `aria-activedescendant` is set only while a highlight resolves, and the option scrolls into view with `{ block: 'nearest' }`.
- The added tests in `CustomerTypeahead.test.tsx` pass, and the arrows and Escape add 0 fetches.
- `docs/product/customer-search.md` describes the keyboard, and the component header carries the open/close trigger table.
- `CustomerSearchSheet.tsx` is unchanged, and the typeahead stays unrouted.

#### Risks

- no-real-browser-check
- escape-on-closed-list-must-reach-parent