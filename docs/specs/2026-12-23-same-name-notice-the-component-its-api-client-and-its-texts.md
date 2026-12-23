---
status: draft
---
## Goal

Build the notice that tells a seller, while they type a Customer's name, that their Business already has a Customer with that name and who it is. The seller can then go to that person or knowingly keep a separate Customer, so every Sale and debt lands on the right person.

This is part 2 of 3 of GH-1790. It delivers the `SameNameNotice` component, its API call, its texts and its row styles. No screen mounts it yet, so nothing visible changes in the app.

## Acceptance criteria

- A name already in the field on mount is read at once through `POST /customers/same-name`, without waiting for the typing pause.
- While typing, the read follows a pause of about 250 ms, and its body carries `name` and `customer_id` (null when creating).
- A blank name, spaces only included, sends no request and shows no notice.
- A late answer for an old name is never shown, and the previous notice is gone from the first keystroke, during the pause and the request.
- A failed read shows no notice and no error.
- An empty answer shows no notice.
- One to three matches appear in `AvisoAmbar` in its attention form, titled "A customer with this name already exists.", one row per match in the order received.
- A match with a phone shows `phone_display` unchanged, and one without shows "no phone".
- A match with a last Sale shows "last sale dd/mm", and one without shows "no sales yet".
- With an action, the whole row is one button that shows "Use" or "Open" and has the accessible name "Use {name}, {phone}, {lastSale}" or "Open {name}, {phone}, {lastSale}".
- Tapping a row calls the callback once with that row's match, including its `id`, `name` and `customer_type_id`.
- Without an action, no row is a button.
- The status region is polite and present before there are matches, and focus does not move when they appear.
- The name appears in the request body and never in the request URL, the console or storage, and the front never folds or compares two Customers' names.
- Rows are at least 44 px high, truncate a long name and have a pressed style, and the icon is hidden from assistive technology.
- The query key is outside the `customers` prefix.
- The texts live in the new `customers` namespace with the exact strings of the request, and the title is registered in `LIMITED_COPY` as a `notice`.
- No screen mounts the component, and `web/scripts/docs/front-exclude.json` records it.
- The tests and the checks in `.agentic/stack.yaml` pass, including the copy checks.

## Out of scope

- Mounting the notice on any screen, and removing its `front-exclude.json` entry.
- The server side of the same-name read.
- Hiding the notice from a Save's submit until the form closes.
- The host's exit and leave guard; the notice adds none.
- Any change to the app's Offline notice.

## Decisions

- The part that mounts the notice hides it from a Save's submit until the form closes, and tests it; this component gains no Save input.
  - Reason: the inputs the request lists carry no Save signal, and only the host form knows when a Save starts and ends.
- The previous notice disappears on the first keystroke, not when the pause ends.
  - Reason: a notice about the wrong person is worse than none, because the seller would act on it.
- A name made only of spaces counts as blank.
  - Reason: it names nobody, so a read could not help the seller.
- An answer is shown only for the Customer id it was asked with, as well as for the name.
  - Reason: an answer asked for another record could show the Customer being edited as their own match.
- The glossary gains the term Same-name notice.
  - Reason: the capability file is named after a glossary concept, and the later parts need one shared name for it.

## Risks

The server side is built separately, so a difference from the fixed contract would show only when the notice is mounted.
The branch `agentic/GH-1790` may hold its own `docs/product/same-name-notice.md`; if it reaches master first, the two files must be reconciled.
The last Sale date shows no year, so an old Sale can look recent.

## Screens

none

## Slices

### same-name-notice-component

#### Acceptance criteria

- `SameNameNotice` reads, shows, announces and hides matches as the acceptance criteria of this Spec say, proven by component tests with a faked `fetch`.
- The API call, its types, the query key, the `customers` texts, the placeholders, the generated outputs and the row styles are in place.
- No screen mounts the component, `front-exclude.json` records it, and the checks in `.agentic/stack.yaml` pass.

#### Risks

- none
