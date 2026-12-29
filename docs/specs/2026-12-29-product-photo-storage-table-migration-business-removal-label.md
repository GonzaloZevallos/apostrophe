---
status: draft
---
## Goal

Give the installation a place to hold one Product photo, with its thumbnail, per Product and per Business. Each photo belongs only to its Business, goes out whole in the Business export and disappears with the Business removal. Sellers are the ones who benefit later; the Operator runs the upgrade, the downgrade and the removal for them.

This is groundwork: it gives the seller nothing to use yet. It is part 1 of 2 of GH-2325, within GH-2303, which must not be referenced with a closing keyword.

## Acceptance criteria

- `ProductPhotoRow` in `app/product_photo/adapters/tables.py` defines the table `product_photo` with these columns in order, all not null: `id` (integer primary key), `business_id` (foreign key to `business.id`), `variety_id` (foreign key to `variety.id`), `version` (`String(64)`), `checksum` (`String(64)`), `thumbnail` (`LargeBinary`), `photo` (`LargeBinary`). It is unique on `(business_id, variety_id)`, passes no `name=`, and its module is registered in `TABLE_MODULES`.
- Migration `0041_product_photo` (or the next free number), on top of 0040, creates the table empty, with constraint names through `op.f(...)`.
- With the table empty, a downgrade followed by an upgrade gives the same table back.
- With a held photo, the downgrade raises `ProductPhotosHeld`, nothing changes, and the message names only the table and holds no stored value.
- The downgrade counts the rows first, then runs `PRAGMA foreign_keys=OFF` before any write, then has a transaction open before it drops the table.
- From head with a stored `catalog_attribute.description`, a single downgrade to 0039 is refused by 0040, and `product_photo` and the version stay in place, on `sqlite` and `sqlite+libsql`.
- The existing downgrade from head to 0022 in `tests/migrations/test_0039_catalog_language.py` stays green, with no copy of it added.
- `PRAGMA secure_delete` reads 1 on a file engine and on an in-memory engine from `make_engine` with the `pysqlite` driver, and the `make_engine` docstring says so. If it already read 1 before the change, the report says so.
- `LABEL_VIA` maps `product_photo` to `variety_id`, and a Business removal still works when there are no photos.
- With a photo in each of two Businesses, exporting and removing one writes `photo_base64` and `thumbnail_base64` that decode to the stored bytes, with `variety_id` equal to that Product's reference, and deletes that Business's photo.
- In that same run, the other Business's photo stays intact and its base64 is not in the export file.
- The `seeded` fixture of `test_sql_schema_rows.py` holds a photo for both Businesses, and `EXPORTED_KINDS` in `test_cli.py` lists `product_photo`. `_seed_everything` and the shared `seed()` are unchanged, and no new export test file is added.
- The `product_photo` row in `docs/architecture/componentes.md` says, in Spanish, that it has its table and still has no ports, repository or route.
- No app code writes to the table, and no route or screen changes.
- Migrations 0038 to 0040, `app/business_removal/adapters/cli.py` and the files under `docs/architecture/generated/` are not edited.
- The naming, business-ownership and unlabelled-table tests, `mypy --strict` and `ruff` pass, and no test is skipped or weakened for either driver.

## Out of scope

- Adding, showing, sharing, replacing or removing a photo, and any port, repository, route or screen.
- The 65-photo limit per Business.
- What happens to a photo when its Product is archived or deleted.
- The Restore drill check for a damaged photo.
- Changes to the Business removal command itself.

## Decisions

- Erasing freed space is promised only for `pysqlite` engines, and it covers every deletion there, not only photos.
  - Reason: the setting belongs to the whole database connection, and the storage ADR accepts that libSQL is not verified.
- Erasure promises nothing about copies made earlier, such as a Sealed copy or a Business export.
  - Reason: those are separate files that a deletion in the database cannot reach.
- The request's invariants about ports, writes and reads are kept for the later part that adds the repository, and lead to no code here.
  - Reason: this part adds no repository, so building for them now would add unused code.
- The downgrade's refusal message is a fixed diagnostic for the Operator and does not count as user-facing copy.
  - Reason: it appears only in the terminal, never in the app.

## Risks

- libSQL may not undo the table drop when an older step refuses. In that case the empty `DELETE` is replaced by an explicit `BEGIN` on the DBAPI connection, only when no transaction is open and after the pragma; the two are never kept together. If that also fails, the task escalates.
- A table that the Business removal cannot label makes every removal refuse, even with no photos.
- Another migration may take 0041 first; the next free number is used then.
- Erasure on libSQL remains unverified, an accepted gap recorded in the storage ADR.

## Screens

none

## Slices

### product-photo-table

#### Acceptance criteria

- The upgrade creates the empty `product_photo` table with the requested columns and its unique rule, and a downgrade and upgrade with it empty give the same table back.
- The downgrade is refused while a photo is held, with no stored value in the message.
- A downgrade refused by an older step leaves the table and the version in place on `sqlite` and `sqlite+libsql`.
- `pysqlite` engines from `make_engine` have `secure_delete` on, for file and in-memory databases.
- The Business export carries the photo and thumbnail byte for byte as base64, and the Business removal deletes them, leaves the other Business's photo intact and keeps it out of the file.
- A Business removal still works with no photos.
- `docs/architecture/componentes.md` describes the new state in Spanish.
- The naming, business-ownership and unlabelled-table tests, `mypy --strict` and `ruff` pass, with no test skipped or weakened for either driver.

#### Risks

- libsql-drop-not-rolled-back
- unlabelled-table-blocks-every-removal
- cross-business-photo-in-export
- migration-number-collision