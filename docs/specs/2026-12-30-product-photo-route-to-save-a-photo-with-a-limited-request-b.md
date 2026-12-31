---
status: draft
---
## Goal

Add the API route that saves a Product photo, adding it or replacing the current one, with a limit on the request body. It serves the seller's job of keeping one safe photo per Product, with the replaced one really gone. No screen calls the route yet, so nothing visible changes: the value is that the later screen parts of GH-2303 can rely on a save that is already safe and complete. This is part 2 of 2 of GH-2327.

## Acceptance criteria

- `PUT /api/products/{product_id}/photo` with JSON `{"photo": base64, "thumbnail": base64}` answers 200 `{"version": "..."}`, and both images can be read back through the GET routes at that version.
- A JPEG sent with metadata, location included, is stored and served without it, and so is its thumbnail.
- Every save gives a new version, even for an identical image.
- Right after a replacing save, the old address of the photo and of its thumbnail answers 404.
- The route requires a Session and acts only on the signed-in User's Business; nothing is stored without a Session or from another Business.
- The first failure answers, in this order: body over 460,800 bytes, 413 `product_photo.too_big`; not JSON, or a field missing or not text, the app's existing malformed-request answer; invalid base64, not a usable JPEG or a thumbnail that is not square, 422 `product_photo.not_an_image`, and an image over its limits, 413 `product_photo.too_big`; unknown Product or another Business's, 404 `variety.not_found`; Archived product, 404 `variety.archived`; 66th photo of the Business, 409 `product_photo.limit_reached`.
- Junk characters, bad padding and non-ASCII text in either base64 field answer 422 `product_photo.not_an_image`.
- An unusable image sent to an unknown Product answers for the image, not for the Product.
- Every refusal leaves the stored photos unchanged.
- The `detail` of every refusal the photo routes raise is fixed text, and no refusal or log carries an id, bytes, base64, the version, a size or what was sent; the malformed-request answer does not echo what was sent.
- With 65 photos in the Business, a replacement succeeds and a new photo answers 409.
- A body of exactly 460,800 bytes is not refused by the body limit and one of 460,801 bytes is, also with a false small `Content-Length` and when it arrives in chunks with no `Content-Length`.
- An ASGI-level test shows that no more of the body is requested after the chunk that crosses the limit.
- The Business isolation sweep covers the route with a valid body, so another Business's 404 comes from isolation, and the gated-routes test covers it without a Session.
- `web/src/api/contract.json` lists the three new codes as `refusal`, and `web/src/copy/refusalKeys.json` maps them to `refusals:generic`.
- `docs/product/product-photo.md` says the route exists and that no screen calls it yet, `docs/architecture/componentes.md` shows the route and the body limit, and the comment in `app/product_photo/domain/photo.py` no longer says that nothing enforces the body limit.

## Out of scope

- Any screen, control or new user-facing text.
- Shrinking, converting, cropping or turning images upright, which stay on the device.
- Changes to serving or removing a photo.
- Sharing, and the thumbnail in the Products list.
- A new test of the race from 64 to 65 photos, which is already covered.
- Editing `docs/api/**` or `docs/architecture/generated/**`.
- Closing GH-2303.

## Decisions

- This part claims only the save step, not the promise that any image on the device works as it is.
  - Reason: The route takes only a usable JPEG with a square thumbnail within their limits; preparing the image belongs to the device and the later screen parts.
- Success is judged only by tests at the HTTP endpoint and one at the ASGI level, and the time targets stay with the later screen parts.
  - Reason: No screen calls the route, so there is no seller use to measure yet.
- If two Users save a photo for the same Product, the last save wins.
  - Reason: The current definition of Product photo already says so for replacing.
- A size is also left out of every refusal and log.
  - Reason: The request's third invariant already bars it from the `detail`, and one rule for both is simpler to keep.

## Risks

- An error raised while the body is read that is not a `Refused` would become a 400 with no code instead of the 413.
- The malformed-request answer could echo sent data if the schema were stricter than two plain text fields.
- An oversized request without a Session may hear 413 instead of the missing-Session answer; this is accepted, and nothing is stored.
- The isolation sweep could change the seeded photo's version and break the owner's reads in that same test.
- The task depends on #2462 being merged first.

## Screens

none

## Slices

### save-product-photo-route

#### Acceptance criteria

- A valid photo and thumbnail are saved or replaced through `PUT /api/products/{product_id}/photo`, come back without metadata at the new version, and the old addresses answer 404.
- Every refusal answers with its code, in the agreed order, with fixed text, and leaves the stored photos unchanged.
- The body limit counts the bytes received, lets 460,800 through, refuses 460,801 and stops reading at the chunk that crosses it.
- Nothing is saved without a Session or from another Business, and a Business never exceeds 65 photos.
- The API contract, the product definition, the architecture document and the code comment match what was built.

#### Risks

- body-limit-error-becomes-400
- malformed-answer-echoes-input
- isolation-sweep-changes-version