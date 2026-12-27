---
status: draft
---
## Goal

Give the server a read-only answer to "which Customers of my Business already have this name". It serves the seller who is registering or editing a Customer, often in the middle of a Sale, and should use the existing record so that one person's Sales, Payments and Balance stay together. This is part 1 of 3 of GH-1790: no screen calls the read yet, so nothing visible changes and the job is completed only by the later notice.

## Acceptance criteria

- `POST /customers/same-name` with `{name, customer_id}` answers 200 with 0 to 3 items of exactly `{id, name, phone_display, customer_type_id, last_sale_on}`, where the last three may be null.
- Two names match only when `fold` gives equal whole strings: "Peña" matches "Pena", case and extra spaces do not count, and a partial name does not match.
- A name that is blank, folds to empty, or is over the Customer name limit answers an empty list, not an error.
- Matches are ordered by most recent `last_sale_on`, then Customers with no Sale, with ties by lowest id, and only the first 3 are answered.
- `phone_display` is the Customer's existing display form, or null when there is no Phone number.
- `last_sale_on` is the latest `sold_on` of the Customer's recorded Sales, paid or not, or null when there is none.
- With `customer_id`, the edited Customer is never listed, and a name that folds the same as its saved name answers an empty list even if someone else has that name.
- A `customer_id` that is unknown or belongs to another Business answers the same 404.
- Another Business's Customer with the same name is never listed, and the route's example is in `BODIES` of `tests/test_business_isolation.py`.
- No URL, error or log repeats the typed name or a Phone number, including the refusal of a malformed request.
- The read writes and commits nothing, and uses one read of the Business's Customers and one Sales read limited to the matched ids.
- `app/customers` does not import `app.sales`, and `docs/architecture/componentes.md` records the new port and adapter in Spanish.
- The checks in `.agentic/stack.yaml` are green.

## Out of scope

- The notice on the Customer form, its texts, and using or opening a match (parts 2 and 3 of GH-1790).
- Rejecting or blocking a repeated name.
- Merging Customers that are already duplicated.
- Schema changes, migrations and committing generated docs.

## Decisions

- An unknown or foreign `customer_id` answers 404 even when the name is blank or over-long.
  - Reason: the existing edit route already checks the Customer first, and one order keeps the answer predictable.
- The name limit is measured on the name trimmed and with inner spaces collapsed.
  - Reason: that is how the name would be saved, so extra spaces never hide a real match.
- `last_sale_on` counts unpaid Sales too.
  - Reason: a Sale counts on its own date whether or not it is paid, and the date is there to recognise the person.
- `customer_type_id` is answered as stored, even while Customer types is switched off.
  - Reason: the API already answers a Customer's type that way, and hiding it belongs to the screen.
- The privacy rule also covers the refusal of a malformed request.
  - Reason: a validation error can echo the submitted body, which would repeat the typed name.

## Risks

- The contract is being built against by another part at the same time, so any change to its fields breaks that part.
- A default validation error may repeat the typed name if the app does not already remove the input from it.

## Screens

none

## Slices

### same-name-read

#### Acceptance criteria

- The domain function is tested for spaces, case and accents, partial name, blank name, order, ties and the limit of 3.
- The HTTP route is tested with and without a Phone number, with and without a last Sale, for every editing rule including both 404 cases, and for another Business's Customer with the same name never being listed.
- The business isolation sweep passes with the route's example in `BODIES`.
- The last Sale date reaches Customers through a port wired in `app/main.py`, with no import of `app.sales` in `app/customers`.
- `docs/architecture/componentes.md` lists the new port and adapter in Spanish.
- The checks in `.agentic/stack.yaml` are green.

#### Risks

- contract-drift
- name-echo-in-validation-error
