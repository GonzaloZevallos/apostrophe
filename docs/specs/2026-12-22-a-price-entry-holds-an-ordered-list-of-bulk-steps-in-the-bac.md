---
status: draft
---
## Goal

A Price entry holds an ordered list of 0 to 5 Bulk steps in the backend, and every API answer with a price lists them. A Bulk step is a Bulk price with its Bulk minimum. This prepares the ground for sellers who charge less the more a Customer takes: later parts of GH-1762 will let them record several steps and apply them to a Sale. In this part nobody can record a second step, and nothing changes for the seller.

## Acceptance criteria

- A Price entry with 0, 1 or 5 valid Bulk steps is accepted, with minimums in hundredths included.
- A Price entry is refused with code `variety.price_entry_invalid` and a fixed message that holds no value when it has 6 steps, equal or falling minimums, equal or rising prices, a price equal to or above the List price, or a zero price or minimum.
- Every refusal message that exists today is unchanged byte for byte.
- A Unit change is refused with field `bulk_minimum` when only the third step's minimum of a past Price entry does not fit the new Unit.
- `GET /api/products`, `GET /api/products/{id}` (`current_price` included), and `GET` and `POST /api/products/{id}/prices` answer the right `steps` for an entry with one step and `[]` for one with none, with `bulk_price` and `bulk_minimum` unchanged.
- Cost and margins for an entry built with several steps reports only the first.
- Adding a Product with a two-step entry fails and leaves no product row and no `price_entry` row.
- Saving an existing Product with a new two-step entry and a new name fails and leaves its name and its Price entries unchanged.
- Sale pricing, the Spreadsheet import and the Catalog text of a one-step Product give the same results as before.
- `PriceEntry` has no `bulk` member, property or alias, and code under `app/` builds a `PriceEntry` only through `PriceEntry.of`.
- The OpenAPI snapshot diff holds only `BulkStepOut` and `steps` on `PriceEntryOut` and `CurrentPriceOut`.
- `CONTEXT.md` defines **Bulk step** once, right after **Bulk minimum**, and that term, **Price entry** and `docs/product/bulk-steps.md` match the text of commit `a2aa7fd9b`.
- The diff has no file under `web/`, no migration, no `type: ignore` and no `noqa`.
- The CI check `ci-ok` is green on the pull request.

## Out of scope

- Recording a second Bulk step, in the API requests or on screen.
- Storing more than one Bulk step.
- Applying any step after the first to a Sale, to cost and margins or to the Catalog.
- Front types and screens.
- How a Special price line affects the Bulk basis of other lines.

## Decisions

- The text of commit `a2aa7fd9b` wins over the `docs/product/bulk-steps.md` written from this approval.
  - Reason: that text was already approved, and it could not be read during this validation, so the version written here only restates the PRD.
- The failed save of two or more steps is an internal safeguard with no API code and no text for the seller.
  - Reason: no request can reach it, and it disappears when the later part of GH-1762 adds step storage.
- The existing message that names grams in the Bulk minimum refusal stays as it is.
  - Reason: this part promises that existing refusals do not change, and the message is never shown on screen.

## Risks

- Commit `a2aa7fd9b` may not be reachable from the task's worktree; then the approved text cannot be brought in and the task must stop and report it.
- A place that still reads the old single Bulk price could change a Sale price or a margin; the one-step tests cover it.
- The temporary safeguard could outlive its purpose if the storage part of GH-1762 does not remove it.

## Screens

none

## Slices

### bulk-steps-in-price-entry

#### Acceptance criteria

- The domain accepts 0 to 5 ordered Bulk steps and refuses every broken rule with `variety.price_entry_invalid` and a fixed message.
- A Unit change checks every step of every Price entry, past ones included.
- Every API answer with a price lists `steps` in the order held, and `bulk_price` and `bulk_minimum` keep their values.
- Saving two or more steps fails whole and changes nothing stored.
- Sale pricing, cost and margins, the Spreadsheet import and the Catalog text of a one-step Product are unchanged.
- The glossary and `docs/product/bulk-steps.md` carry the text of commit `a2aa7fd9b`.
- `ci-ok` is green with no file under `web/` and no migration in the diff.

#### Risks

- approved-text-commit-unreachable
- one-step-pricing-regression
- temporary-safeguard-left-behind