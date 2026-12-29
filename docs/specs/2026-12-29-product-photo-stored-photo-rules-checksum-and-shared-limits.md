---
status: draft
---
## Goal

Add the value that represents a stored Product photo (a photo plus its thumbnail), so that one carrying metadata or exceeding a side or byte limit cannot be represented, and share its limits with the front.

It serves the seller who adds a photo taken with their phone and wants the app to keep only the image, and a light one, so that nobody who sees or receives it can tell where it was taken. Nothing is visible to the seller yet: there is no route, screen or caller. This is part 3 of 3 of GH-2324 and belongs to GH-2303, which it does not close.

## Acceptance criteria

- For both the photo and the thumbnail, EXIF location, a comment and trailing bytes are gone from the stored value, and the image data is byte for byte the same.
- The long side of the photo (1600 px), the side of the thumbnail (256 px), the thumbnail (15,360 bytes) and the photo and thumbnail together (307,200 bytes) are each tested at the limit (accepted) and one over (`product_photo.too_big`).
- An input that exceeds a byte limit only before rewriting is accepted.
- A thumbnail that is not square is refused with `product_photo.not_an_image`, one test fixes the order of the checks with a 300x200 thumbnail, and a square thumbnail smaller than 256 px is accepted.
- Building `ProductPhoto` directly from bytes with metadata, or from a `bytearray`, is refused with `product_photo.not_an_image`.
- `checksum` is a derived property, the lowercase hex SHA-256 of the thumbnail bytes followed by the photo bytes, tested against a fixed literal digest.
- The constants for 65 photos per Business and 460,800 bytes per request body, and the codes `product_photo.limit_reached` and `product_photo.not_found`, exist, and nothing enforces or raises them.
- Every error message is fixed, names the rule and never includes sizes or data.
- `web/src/photo/photoLimits.json` is one flat object with the six limits in descriptive camelCase keys, and a Python test that builds its path from `Path(__file__).resolve().parents[2]` compares the whole object with the constants.
- Nothing under `app/` outside `app/product_photo` imports it, checked in review with no permanent test.
- `web/src/api/contract.json` and the front's texts do not change, and no dependency is added.
- `docs/product/product-photo.md` states the stored-photo rules and limits, and still says that no photo can be added and nothing is visible.
- The architecture tests, `ruff` and `mypy --strict` pass with no `noqa` or `type: ignore`, and `ci-ok` is green on the pull request.

## Out of scope

- Tables, routes and screens.
- Enforcing the 65-photo and request body limits.
- The front test of the shared limits, which comes with the part that uses them.
- Preparing the photo on the device, including its orientation and colour.
- Sending, saving or showing a photo.
- The full Product photo page, its glossary entry and the storage ADR, which belong to GH-2324's definition part.

## Decisions

- Update the short `docs/product/product-photo.md` page in this part, or only its `## Estado actual` if the full page is already at the base.
  - Reason: The short page says the rewriter is the only piece, which stops being true, and the full page must keep matching its committed definition.
- Add no glossary entry and no ADR.
  - Reason: GH-2324's definition part owns both, and a second version would compete with it.
- Judge success only by tests.
  - Reason: The seller cannot reach or observe this part yet.
- Treat the error messages as diagnostics, not as text of the app.
  - Reason: No screen shows them, and the front's texts do not change.

## Risks

- A well-formed JPEG with damaged image data is accepted, and bytes hidden inside valid image data or tables are not detected, because the image is not decoded.
- The 65-photo and request body limits are declared but not enforced, so a later part that adds a route must enforce them.
- Sharing the limits does not prove that a screen prepares photos within them. That is judged in the part that builds the screen.

## Screens

none

## Slices

### stored-photo-rules

#### Acceptance criteria

- `ProductPhoto` and `ProductPhoto.from_upload` accept only rewritten files within the side and byte limits, with the checks in the stated order and the stated error codes.
- `checksum` is derived from the thumbnail bytes followed by the photo bytes and matches a fixed literal digest.
- `photoLimits.json` holds the same six limits as the domain, and the Python test fails on any different value or any extra or missing key.
- `docs/product/product-photo.md` describes the stored-photo rules and limits and still says that no photo can be added.
- Nothing under `app/` outside `app/product_photo` imports it, and `web/src/api/contract.json` and the front's texts do not change.

#### Risks

- none