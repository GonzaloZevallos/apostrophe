---
status: draft
---
## Goal

Give the app the ability to save, replace, remove and read one Product photo per Product for one Business, and make a Product's photo leave with it when the Product is deleted. It is for sellers who will later add photos: the old photo is really gone and the current one is reachable only from their Business. This is groundwork for GH-2303 (part 2 of 2 of GH-2325): no route, screen or use case calls it, so nothing visible changes and no photo can be stored in the running app.

## Acceptance criteria

- Saving a photo adds it or replaces the existing one, and every save returns a new version, even for identical bytes.
- After a replace, a remove or a Product deletion, the old photo and thumbnail can no longer be read, on `sqlite` and `sqlite+libsql`.
- On a `pysqlite` file, markers from the old photo and thumbnail are present before a replace or a remove and absent afterwards; a marker from the photo is present before a Product deletion and absent afterwards.
- A Product of another Business answers exactly like an unknown one on save and remove, its photo is untouched, and reading it returns nothing.
- The 65th photo of a Business is stored and the 66th is refused with `PhotoLimitReached`, counting Archived products' photos; replacing at 65 works.
- With 64 photos stored and two simultaneous saves on different Products, one is stored, the other raises `PhotoLimitReached` and 65 remain.
- An Archived product refuses add, replace and remove with `ArchivedProduct` and its data unchanged, and its photo can still be read.
- Removing from a Product with no photo raises `PhotoNotFound`.
- Refusals are decided in this order: unknown or foreign Product, Archived product, then the limit (save) or the missing photo (remove).
- A successful save or remove runs exactly one statement, no counting statement selects a bytes column, and each read selects only its own bytes column.
- The stored checksum equals the lowercase hex SHA-256 of the stored thumbnail followed by the stored photo.
- Deleting through the API a Product that has a photo and no Product history deletes both and does not archive it; photos of other Products and other Businesses stay.
- No error message carries an id, a version, a checksum, bytes or any stored value.
- No repository or adapter commits, and no route, screen or use case reaches the repository.
- The comment in `photo.py`, the docstring in `application/__init__.py` and the `product_photo` row of `docs/architecture/componentes.md` describe the state after this change.
- The invariants of the request hold, and the existing Product deletion, architecture and refusal-code tests, `mypy --strict` and `ruff` pass.

## Out of scope

- Any route, screen, use case or message to the seller, including adding, showing or sharing a photo.
- Enforcing the request body limit.
- Changes to Business export, Business removal, migrations 0038 to 0040 or the generated docs.
- Erasing bytes from copies made earlier, such as a Sealed copy or a Business export, and verifying erasure on libSQL.

## Decisions

- An Archived product's photo stays readable although it cannot be changed.
  - Reason: an Archived product keeps everything exactly as it was until it is restored.
- A photo never counts as Product history.
  - Reason: having a photo must never block a deletion or turn it into an archive.
- The limits of erasure are stated in the product definition: earlier copies keep what they had, and libSQL is not verified.
  - Reason: the seller's trust depends on not promising more than what is tested.
- The part is presented as groundwork with no visible benefit.
  - Reason: no photo can be added until later parts of GH-2303.

## Risks

- The erasure test can pass without `secure_delete` if the replacement overwrites the same pages; the replacement must be much smaller than the old photo.
- The race test can hang or be flaky without timeouts on the wait and the join.
- Without the leaving adapter in `CompositeLeaving`, deleting a Product with a photo fails on the foreign key.

## Screens

none

## Slices

### product-photo-repository

#### Acceptance criteria

- The repository saves, replaces, removes and reads a Product's photo for one Business, with the ownership, archived and 65-photo rules inside the write statement.
- Deleting a Product with no Product history deletes its photo with it, and no other photo.
- The repository, race, erasure, leaving and API tests listed in the request pass, together with the existing tests, `mypy --strict` and `ruff`.
- No route, screen or use case reaches the repository.

#### Risks

- none