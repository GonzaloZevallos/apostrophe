---
status: draft
---
## Goal

The Customers list and the New sale Products list use the shared `SearchField` in place of their own search inputs. A seller on the phone can type part of what they are looking for, clear it with one tap and search again without losing their place or the keyboard.

## Acceptance criteria

- Both screens draw the shared `SearchField`, with the labels and placeholders they have today.
- With any text in the field, spaces included, there is exactly one clear button, with the accessible name "Clear" from the Copy module. With no text there is none.
- One tap on the clear button empties the text and keeps focus in the field. It chooses, sends and closes nothing.
- The field shows while the list is loading, failed or ready.
- In Customers, clearing returns at once to the view chosen before typing ("Owed to you" or "All"), or to the flat full list if the debtors read failed. The previous search's matches are never shown as the full list.
- In Customers, returning to the list with a typed query puts focus on the search field with its text intact. The field is found through its ref, and the other places keep their order.
- The box behind the New customer form has the same height as the shared field, and stays inert and without ids.
- In New sale, typing and clearing both cancel the pending focus move that follows adding a Product, and clearing leaves the sale unchanged.
- In New sale, when the list fails offline, the Offline notice appears exactly once, in the search block, and `NewSaleSheetHost.test.tsx` checks it.
- `web/src/styles/app.css` has no `.clientes__buscar` or `.nv-productos__buscar` rule.
- `SearchField.tsx` and the `.search-field*` rules are unchanged, and no new CSS selects them.
- Typed text never goes to the console, storage or a URL.
- `customers.md`, `sale-in-progress.md` and `shared-controls.md` describe the shared field on both screens, and no passage in them still describes the old inputs.
- Web typecheck, lint and tests pass, and `ci-ok` is green.

## Out of scope

- The register's products finder on the computer, which is a `combobox`.
- Customer search with suggestions.
- Any change to what each field searches, its order, its debounce or its requests.
- Dedicated polish for the computer.
- Giving New sale a route, which is the GH-496 flip.

## Decisions

- Clearing in Customers returns to the view chosen before typing, not always to "All".
  - Reason: `customers.md` already defines that the app never jumps to "All" by itself.
- The box behind the New customer form takes the height of the shared field.
  - Reason: it exists so the page does not shift under the sheet, and the shared field's height is 44 px.
- New sale gains a clear button although its drawing shows none.
  - Reason: the request asks for the shared field, which always carries one when there is text.
- The user list in `shared-controls.md` gains both screens.
  - Reason: that file defines the field and names every screen that uses it.
- Passages that describe the old inputs are replaced, not only added to.
  - Reason: they would contradict the delivered behaviour.

## Risks

- Outer spacing that came from the `.campo` label can be lost; it must move to a wrapper the screen owns.
- Tests that locate the search block through the label break, because the input is no longer inside its label.
- The New sale list has no route yet, so only component tests cover it until the GH-496 flip.
- The placeholder's legibility in both themes now depends on the shared field and has to be confirmed.

## Screens

The screens come from the design stage. The New sale Products list has no route yet, so it has no side-by-side capture.

## Slices

### shared-search-field-in-customers-and-new-sale

#### Acceptance criteria

- Customers and the New sale Products list draw the shared `SearchField` with their current labels and placeholders, and one "Clear" button only when there is text.
- Clearing in Customers restores the view chosen before typing, with focus in the field.
- Returning to Customers with a typed query puts focus on the field with its text intact.
- Clearing in New sale cancels the pending focus move, keeps focus in the field and leaves the sale unchanged.
- The Offline notice appears exactly once in the New sale search block.
- The box behind the New customer form has the shared field's height.
- The old search classes are gone from `app.css`, and the shared field's code and styles are unchanged.
- The three product documents describe the delivered behaviour.

#### Risks

- lost-outer-spacing
- tests-bound-to-the-label
- new-sale-without-a-route
- placeholder-legibility