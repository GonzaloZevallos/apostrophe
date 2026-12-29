---
status: draft
---
## Goal

Give the app a way to rebuild a JPEG so that only the picture remains, for sellers who will later add a photo of a Product taken with their phone. The job is: "When I add a photo of a Product taken with my phone, I want the app to keep only the picture, so that nobody who ever sees or receives that photo can learn where I took it."

This part adds the `app/product_photo` hexagon with `rewrite_jpeg`, using only the standard library. No user sees any change: a later part of GH-2303 will call it when it stores photos. The "Public contract" and "Rules" sections of the request are binding as written.

## Acceptance criteria

- A JPEG with EXIF location, a comment and trailing bytes comes out with none of them, and its image data is byte for byte the same.
- A second JPEG appended after the end of image is dropped.
- A progressive file with a comment and an APP1 between scans loses both and keeps every scan.
- Baseline and progressive files pass, and width and height match the SOF; at least one baseline fixture comes from a real encoder, embedded as a base64 literal.
- PNG, truncated, CMYK and disallowed-marker inputs are refused with `product_photo.not_an_image`, and so is each structural case in the request.
- The message of a refusal names the rule and never the data.
- Rewriting twice gives the same bytes as rewriting once.
- `jpeg.py` parses every marker up to the first end of image, copies no byte range it has not parsed, and its work is linear in the size of the input.
- The architecture tests pass with `app/product_photo` in `HEXAGON_ROOTS`, and its `domain/` imports only the standard library and its own package.
- The hexagon has the files the request lists, including an `application/` package that holds only its docstring.
- Nothing under `app/` outside `app/product_photo` imports the module, as checked in review and not by a permanent test.
- `docs/architecture/componentes.md` has the new row in Rioplatense Spanish, linking `jpeg.py` and not `docs/product/product-photo.md`.
- `docs/README.md` links `docs/product/product-photo.md`.
- Tests live in `tests/product_photo/` and exercise only `rewrite_jpeg`.
- No dependency is added, and `ruff` and `mypy --strict` pass with no `noqa` or `type: ignore`.
- Generated docs are not committed, and `ci-ok` is green on the pull request.

## Out of scope

- Size limits, the pair of photo and thumbnail, and the checksum.
- Storage, routes and screens.
- Correcting orientation or colour after EXIF, ICC profiles and Adobe's APP14 are dropped; the part that prepares the photo on the device handles that.
- The Product photo glossary entry, the full product page and the storage ADR.
- Closing GH-2303: no closing keyword is used for it.

## Decisions

- When keeping a photo and hiding its location conflict, the photo is refused.
  - Reason: the seller's own criterion is that nobody learns where the photo was taken.
- Repeated fill bytes do not count as image data when comparing the output with the input.
  - Reason: the request drops them, even before an RSTn, so including them would contradict its rule.
- A short `docs/product/product-photo.md` that covers only the rewriter lands with this part, and the GH-2303 part that owns the full page replaces it.
  - Reason: an approved capability needs a written definition, and none exists yet.
- The seller gets no setting, step or notice about the removed data.
  - Reason: the protection has to hold for every photo without the seller doing anything.

## Risks

- The image is not decoded, so a well-formed JPEG with corrupt image data passes, and bytes hidden inside valid entropy data or table values are not detected.
- A strict parser may refuse an unusual JPEG that other programs open; the fixture from a real encoder reduces this but does not rule it out.
- The short product page may conflict with the full page that another part of GH-2303 brings; that part's text wins.

## Screens

none

## Slices

### jpeg-rewriter

#### Acceptance criteria

- `rewrite_jpeg` returns only the allowed parts of a valid JPEG, with its image data unchanged and the width and height from its SOF.
- Metadata, comments and bytes after the first end of image are dropped, including metadata between scans.
- Every input that breaks a rule in the request is refused with `product_photo.not_an_image`.
- Rewriting an already rewritten file returns the same bytes.
- The new hexagon passes the architecture tests, and nothing under `app/` outside `app/product_photo` imports it.
- `docs/architecture/componentes.md` has the new row, and `docs/README.md` links the product page.

#### Risks

- none