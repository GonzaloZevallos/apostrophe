---
status: draft
---
## Goal

Every Product answer of the API says whether the Product has a Product photo and which version is current, in a new field `photo_version` (`null` when there is none). It serves the seller who wants to send a Product's photo straight from the app: later screens can rely on it to never present a replaced or removed photo as the current one.

This part does not complete that job on its own. No route writes a photo yet and no screen reads the field, so the seller sees nothing new. It is part 1 of 2 of GH-2328 and belongs to GH-2303, with no closing keyword for GH-2303.

## Acceptance criteria

- In the list, the archived list and the single answer, a Product with a photo answers its version and one without answers `null`.
- Create answers `null` and reads no photo version.
- Edit, archive and restore, each on a Product with a photo, answer the same version as before the action.
- Replacing a photo, including with an identical image, changes the version answered, and removing it gives `null`.
- With two Businesses that both have photos, no answer to one carries the other's version, and `versions_of` returns nothing for another Business's Product id.
- A failed version read fails the answer and leaves an Error record; it is never turned into `null`, and a test in `tests/products/test_photo_version_api.py` proves it.
- A list answer with at least one Product runs exactly one query on `product_photo`, and the total query count is the same for one Product and for three of the same shape.
- No query behind any of the seven answers selects `product_photo.thumbnail` or `product_photo.photo`.
- The version query selects only `variety_id` and `version` and filters by `business_id` and by the ids; with no ids it runs no query.
- `ProductOut.photo_version` has no default, and `ProductOut.of` takes it as a required keyword.
- No module under `app/products/` imports `app.product_photo`, and an architecture test with a bad fixture proves that the check can fail.
- `tests/fixtures/openapi_snapshot.json` is regenerated from the `create_app(...)` call of `tests/test_static_spa.py`, and its diff holds only `photo_version` and its `required` entry in `ProductOut` and `ProductDetailOut`.
- `docs/architecture/componentes.md` describes `PhotoVersions`, its adapter and its `app.state` name in the `products` row and names the adapter in the `product_photo` row, in Rioplatense Spanish.
- `uv run --no-project pytest tests/test_static_spa.py tests/products tests/product_photo tests/architecture tests/error_records/test_api_failures.py tests/test_business_isolation.py` passes, with no edit to `tests/products/test_archive_api.py` or `tests/error_records/test_api_failures.py`.

## Out of scope

- Any change under `web/`, including the front-end type `Variety.photo_version`.
- Any route that writes or serves a photo, and any screen that shows one.
- Migrations, ADRs, new routes and use case changes.
- Edits to `docs/api/**`, `docs/architecture/generated/**` or `docs/architecture/decisiones.md`.
- New glossary terms.
- Criteria the seller can feel, such as the time it takes to send a photo, which stay with GH-2303.

## Decisions

- The failed version read gets its own test in `tests/products/test_photo_version_api.py`.
  - Reason: the request states the rule but lists no test for it, and `tests/error_records/test_api_failures.py` is not to be edited.
- A list with no Products runs no version query; the "exactly one query" rule applies to a list with at least one Product.
  - Reason: the request also says that empty input returns `{}` with no query, so both rules hold only if read this way.
- Invariant 5, about `Variety.photo_version` in the front end, is not required of this part.
  - Reason: the request allows nothing under `web/`, and the front ignores fields it does not declare.
- This part keeps the approved Product photo job and opens no new one.
  - Reason: it is a step towards sending the photo, and nothing changes for the seller yet.

## Risks

- A hardcoded `None` in edit, archive or restore would say that a photo is gone, and `mypy` cannot catch it; the tests on a Product that has a photo are the only guard.
- Loading the whole photo row would read image bytes on every list; the checks on the selected columns guard against it.

## Screens

none

## Slices

### product-answers-photo-version

#### Acceptance criteria

- All seven Product answers carry `photo_version`: the current version, or `null` only when there is no photo, and create runs no version query.
- Edit, archive and restore keep the version, a replacement changes it and a removal gives `null`.
- A failed version read fails the answer and leaves an Error record.
- No answer carries the version of another Business's photo.
- A list with at least one Product runs exactly one query on `product_photo`, whatever the number of Products, and no answer selects `thumbnail` or `photo`.
- No module under `app/products/` imports `app.product_photo`, proved by an architecture test with a bad fixture.
- The regenerated OpenAPI snapshot differs only in `photo_version` and its `required` entry in `ProductOut` and `ProductDetailOut`, and `docs/architecture/componentes.md` describes the port, adapter and wiring.

#### Risks

- none