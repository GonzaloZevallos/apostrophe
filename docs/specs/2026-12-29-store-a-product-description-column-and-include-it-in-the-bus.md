---
status: draft
---
## Goal

Give each Product a place to store an optional **Product description**, a free text of up to 500 characters over several lines, and carry it in the Business export exactly as stored. It is for the seller who wants to write once, on the Product, what Customers should know before they ask.

This part does not complete that job. Nobody can enter a description yet and the Catalog does not print it; nothing a person sees changes.

## Acceptance criteria

- On plain SQLite and on libSQL, migration `0040_catalog_attribute_description.py` adds the nullable `description` column to `catalog_attribute`, changes no value in seeded rows and leaves `description` null in all of them.
- On both, the downgrade to 0039 with no description stored restores the previous columns and values, with a native column drop and no table rebuild.
- On both, the downgrade with a stored description refuses before any write, its message does not repeat the text, and the row, the column and version 0040 stay intact.
- With a description written directly to the column, saving the other Catalog attributes through `SqlCatalogAttributes.put` changes them and leaves the description as it was.
- Archiving and restoring a Product keep the stored description, and deleting the Product removes it.
- The Business export carries the description exactly as stored, line breaks included.
- Every Catalog text stays byte-identical.
- No route, screen, read schema or use case accepts or returns a description.
- No error message or log line contains the text of a description.
- `CONTEXT.md` has the Product description entry, and its Catalog, Catalog attributes, Aroma and Note entries are unchanged.
- `docs/product/product-description.md`, in Spanish, says that nobody can enter a description yet and that the Catalog does not print it yet, and `docs/README.md` links to it right after "Products search".
- The diff has no file under `web/` and no generated doc, and `ci-ok` is green on the pull request head.

## Out of scope

- Printing the description in the Catalog, which is part 2.
- Text normalisation and the rule that refuses more than 500 characters, which are part 2.
- Any route, screen or read field that accepts or returns it, and its word on screen.
- Any change to the domain, `sql_attributes.py`, a route, a schema or a use case.
- Any change under `web/` and any generated doc.

## Decisions

- The definition says that the 500 characters are a declared size and that nothing refuses longer text yet.
  - Reason: SQLite does not enforce a declared text length, and the check belongs to part 2, so claiming a limit now would be false.
- The job story of the whole feature is kept for this part, with a plain statement that this part does not complete it.
  - Reason: storage alone serves no job of its own, and the reader must not think the seller can already use it.
- What the seller does today is recorded as assumed, not observed.
  - Reason: nobody has watched it, and a different answer would not change what this part builds.

## Risks

- A single refused downgrade command that spans several revisions can leave version 0040 recorded with the column missing, and `upgrade_to_head` does not repair it. The migration docstring warns to downgrade one revision at a time past a revision that can refuse.
- The native column drop could fail on libSQL. If it does, it is reported and not replaced with a table rebuild.
- Another migration could take number 0040 first. The file name, `revision`, `down_revision`, the test file name and the downgrade target then change together.

## Screens

none

## Slices

### product-description-storage

#### Acceptance criteria

- On plain SQLite and on libSQL, the upgrade to 0040 adds a null `description` to every seeded row and changes no other value.
- On both, the downgrade restores the previous columns and values when no description is stored, and refuses before any write, without repeating the text, when one is.
- Saving the other Catalog attributes, archiving and restoring keep a stored description, and deleting the Product removes it.
- The Business export carries the description exactly as stored, and every Catalog text stays byte-identical.
- No route, screen or read accepts or returns a description, and its text appears in no error message or log line.
- `CONTEXT.md`, `docs/product/product-description.md` and `docs/README.md` describe and link the Product description as it is after this part.

#### Risks

- data-migration