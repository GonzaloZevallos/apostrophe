---
status: draft
---
## Goal

In Customers on the phone, a debtor's row becomes shorter and slides left to reveal "Collect". Sellers see more of the people who owe them on one screen, each with the amount and since when, and can still collect from any of them right there. This is part 2 of 3 of GH-2345. The computer and Home do not change.

## Acceptance criteria

- At 390 px with the same data, the debtor row in Customers is shorter than before and at least one more whole row fits; the PR states the row height and the whole-row count before and after.
- On the phone, one slide and one tap on "Collect" open Record payment with that Customer chosen, in "Owed to you", "All", search results and the flat list shown when the debtors read fails.
- Sliding a row, on its own, opens no screen and records nothing.
- A closed debtor row shows who, how much and "owes you since dd/mm", with no button, chevron or slide cue and nothing of the action showing, at 320 and 390 px.
- With a row open, tapping another debtor row, a row that does not owe, or the open row's own content only closes the open row.
- Rows that do not owe keep their chevron and do not slide.
- Each debtor has exactly one "Collect from <name>" link, reachable with a keyboard or a screen reader without sliding.
- On return from Record payment on the phone, the list is at the same place, every row is closed, focus is on the Customer's row link and its soft fill shows whole, also when "Close" is activated from the keyboard.
- On the computer, the Customers debtor row keeps its visible "Collect"; Home's debtor rows do not change at any width.
- No browser test clicks or taps "Collect from <name>" in Customers at phone width without sliding first, except the DOM click in `scrollOnNavigate`, which carries a one-line comment; no element is put back for a test.
- The Mobile check passes with no offender added, and `ci-ok` is green.
- `customers.md`, `payments.md`, `navigation.md`, `sliding-row.md`, `payment-return.md` and the Sliding row entry of `CONTEXT.md` describe the new behaviour.

## Out of scope

- A "Remind" action in the row (#1374).
- Sliding rows in Home, in other lists or on the computer.
- A cue, hint or tutorial that the row slides.
- New or changed on-screen text.
- Any change to what Record payment does, to the Customers views or to search.
- The full set of touch tests, which is a later part.

## Decisions

- Collecting from Customers on the phone takes one slide and one tap instead of one tap.
  - Reason: shorter rows let the seller see more debtors at once, which is the job; Home keeps its visible "Collect".
- A closed row gives no hint that it slides.
  - Reason: a cue would take back the space and attention the change frees, and sellers already know the gesture from WhatsApp and Telegram.
- Tapping the open row's own content only closes it.
  - Reason: it is the existing Sliding row rule, so a tap meant to close never opens a screen nobody asked for.
- Nothing about the rows is stored on the device.
  - Reason: every row is closed on return, so there is nothing to remember, and the browser stores only what ADR-0026 allows.
- Browser tests that used the visible button are migrated in this same change.
  - Reason: owner decision D-69509906 forbids putting an element back for a test.
- This part deletes the docs exclusion entry of the Sliding row module.
  - Reason: owner decision D-62e6dc23 gives that to the part that wires the module.

## Risks

- Sellers may not find "Collect" at first, because a closed row does not show that it slides. The Customer card still offers "Record payment".
- The simulated touch slide may not work in a browser context without touch support; it is proved first, and the specs move to the phone context if it fails.
- The sliding container may clip the soft fill of the focused row; it is checked by eye at 320 and 390 px in both themes.

## Screens

The screens come from the design stage.

## Slices

### customers-row-slides-to-collect

#### Acceptance criteria

- On the phone, every debtor row in Customers slides to reveal "Collect", which opens Record payment with that Customer chosen, in the four list states.
- At 390 px with the same data, the debtor row is shorter and at least one more whole row fits.
- On return from Record payment, the list is at the same place, every row is closed and focus is on the Customer's row link.
- The computer and Home look and behave as before.
- The affected browser tests slide with real touch, and the product documents describe the new behaviour.

#### Risks

- slide-not-discovered
- touch-simulation-without-touch-context
- focus-fill-clipped