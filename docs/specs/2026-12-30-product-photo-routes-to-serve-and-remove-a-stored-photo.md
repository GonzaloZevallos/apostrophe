---
status: draft
---
## Goal

Serve and remove a Product's stored photo over HTTP, through three routes that act only on the signed-in User's Business. The seller gets a guarantee that is in place before photos arrive: a replaced or removed photo is gone at once, and the current one is reachable only from their Business. This part does not let a seller add a photo, and no screen calls the routes, so nothing visible changes. It is part 1 of 2 of GH-2327 and part of GH-2303.

## Acceptance criteria

- `GET /api/products/{product_id}/photo/{version}` and `GET /api/products/{product_id}/photo/{version}/thumbnail` return the stored bytes of the photo and the thumbnail, as `image/jpeg` and with `no-store`, including for an Archived product.
- `DELETE /api/products/{product_id}/photo` answers 204 and removes the photo and its thumbnail.
- The old address of both images answers 404 on the very next request after a replace made through the repository, after a remove and after the Product is deleted.
- Remove refuses with 404 in this order: `variety.not_found` for an unknown Product or another Business's, `variety.archived` for an Archived product, and `product_photo.not_found` when there is no photo.
- Every refused remove leaves the stored photo unchanged.
- A version that is not the current one (old, removed, never existing or malformed), an unknown Product and another Business's Product all give the same 404 body on both reads, `product_photo.not_found`.
- All three routes refuse a request without a Session.
- Business B cannot read or remove Business A's photo, in a test where Business A's own read of the same address answers 200.
- The `detail` of every refusal the routes raise is fixed text, with no id, version, size, sent data or stored data.
- Nothing logs the photo's bytes or its version.
- The browser protection policy (`_APP_POLICY`) does not change.
- `product_photo.not_found` is in `web/src/api/contract.json` with kind `gone` and in `web/src/copy/refusalKeys.json` as `refusals:goneNotice`, and no new text is added.
- The OpenAPI description declares `image/jpeg` for both reads.
- `docs/product/product-photo.md` says that photos are served and removed over HTTP but not yet saved, the `product_photo` row of `docs/architecture/componentes.md` describes the three routes, and no generated doc is edited by hand.

## Out of scope

- Saving or replacing a photo over HTTP, including the request body limit and the base64 decoding (invariants 1 and 2 of the request).
- Any screen that calls these routes, and any visible change.
- Protecting a photo that another User has just replaced from a remove that was meant for the previous one.

## Decisions

- Remove acts on whatever photo is current, even if another User has just replaced it.
  - Reason: the requested route names the Product and not a version, and no screen can trigger the case yet; the part that adds Remove to the Product page can take it up.
- A second remove of the same photo answers `product_photo.not_found`.
  - Reason: it follows from the requested order of refusals, since the Product no longer has a photo.
- A malformed `product_id` keeps the app's usual validation answer.
  - Reason: the request defines only a malformed version, and these routes need no special case for the Product's id.
- Serving and removing land before saving.
  - Reason: otherwise a saved photo could be neither shown nor taken back.

## Risks

- The version is part of the address, so a server log that writes request paths would record it. The plan must check this and say how the logging criterion is met.
- The isolation check proves nothing unless a real photo is stored for Business A and its own read answers 200.
- The existing `ProductNotFound` message carries the Product's id, so reusing it would break the fixed `detail` rule.

## Screens

none

## Slices

### serve-and-remove-photo

#### Acceptance criteria

- Both reads return the stored bytes as `image/jpeg` with `no-store`, including for an Archived product, and every miss gives the same `product_photo.not_found` body.
- Remove answers 204 and deletes both images, and each refusal answers its code in the set order and leaves the stored photo unchanged.
- The old address of both images answers 404 right after a replace, a remove and a Product deletion.
- No route answers without a Session or acts on another Business's photo, and Business A's own read of the tested address answers 200.
- No refusal `detail` carries an id, version, size, sent data or stored data, and nothing logs the bytes or the version.
- The API contract, the refusal keys, the OpenAPI description and the two documentation files describe the three routes, with no new text for the app.

#### Risks

- version-in-request-log
- isolation-check-without-real-photo
- product-id-in-refusal-detail
