---
status: draft
---
## Goal

When a seller with a Session hits a bug while creating a Product, editing its name or Unit, restoring it, deleting it or archiving it, the installation keeps one Error record of it, without personal data. The Operator can then find where it broke and get it fixed without depending on the seller noticing, remembering or describing it. The seller sees exactly what they see today.

## Acceptance criteria

- With a Session, a bug caught while creating a Product in New product, editing its name or Unit, restoring it, or deleting or archiving it shows today's generic error and sends exactly one Front report.
- With a Session, a bug after the server has accepted a new Product shows the generic error and sends exactly one Front report.
- A lost connection on one of these writes sends no report.
- Deleting a Product that has Product history is refused as today and sends no report, checked after the dialog has closed.
- Each expected report is covered by a test that fails when that action's `reportUnexpected` line is removed.
- The architecture test passes with `VarietyNameForm.tsx`, `RenameForm.tsx`, `useRestore.tsx` and `VarietyRemoval.tsx` neither pending nor exempt, and every other pending entry unchanged.
- In those four files the only change is the named `reportUnexpected` import and `reportUnexpected(caught)` as the first statement of the catch.
- `docs/product/error-records.md`, the Front report entry of `CONTEXT.md` and the Error records bullet of `docs/architecture/contenedores.md` name these actions, keep the ones already listed, and do not claim that creating a Product during Onboarding is covered.
- The existing tests of these screens pass unchanged, and the web tests, typecheck and lint pass with nothing silenced.

## Out of scope

- Prices, the Low-stock threshold, the Catalog attributes and Publish catalog.
- Creating a Product during Onboarding, which has its own screen code and is still pending.
- Any change to the reporter, the API client or on-screen text.
- A new glossary term or an ADR.

## Decisions

- Creating a Product during Onboarding stays uncovered, and the documentation says so.
  - Reason: it runs through its own screen code, which the request does not include and the architecture test still lists as pending.
- Deleting and archiving are covered by one test row.
  - Reason: they share one confirmation and one catch, and the request asks for one row per catch.
- Cancellations and failures the API already recorded get no new test here.
  - Reason: the reporter decides them, it does not change, and its behaviour is already defined and tested.

## Risks

- A test could pass without proving the change if the injected failure is one the API client already reports, so each expected report uses a `TypeError` that only the screen's catch can report.
- A test that expects no report could pass falsely without a Session in the app's own query client, or if it asserts before the screen has settled.

## Screens

none

## Slices

### product-catch-reports

#### Acceptance criteria

- With a Session, a bug caught while creating, editing the name or Unit of, restoring, or deleting or archiving a Product sends exactly one Front report and shows today's generic error, also when it happens after the server accepted a new Product.
- A lost connection and a delete refused for Product history send no report.
- Each expected report has a test that fails when that catch's `reportUnexpected` line is removed.
- The architecture test passes with none of the four files pending or exempt.
- The three documents name these actions and agree with each other, without claiming that Onboarding is covered.
- The existing tests pass unchanged, and the web tests, typecheck and lint pass with nothing silenced.

#### Risks

- none