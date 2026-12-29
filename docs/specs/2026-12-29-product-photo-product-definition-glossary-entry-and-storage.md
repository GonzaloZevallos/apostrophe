---
status: draft
---
## Goal

Put the approved definition of the Product photo, its glossary entry and its storage decision into the product's own docs. Whoever builds, reviews or operates a later part of GH-2303 can then work from one source and never rebuild or contradict a decision from branches or task history. This is documentation only: nothing changes in the app.

## Acceptance criteria

- `docs/product/product-photo.md` matches the file in commit `deefb9a84` apart from `## Estado actual`, the two literal paragraphs in `## Compartir` and the 250 KB correction, and no provisional text survives.
- The two paragraphs given in the request are at the end of `## Compartir`, word for word, in the given order and without quote marks (`>`).
- The last bullet of `## Almacenamiento y copias` says that the maximum weight of each photo drops to 250 KB and that the limit of 65 photos per Business does not drop; nothing else in that section changes.
- `## Estado actual` sits after the success criteria and before `## La foto`, says nothing of this is visible in the app yet and links the ADR.
- The Product photo entry in `CONTEXT.md` is identical to the one in `deefb9a84`, appears exactly once and is the last entry; no other entry is lost or changed.
- `docs/adr/20261229-product-photos-live-in-the-database-file-within-a-fixed-budget.md` has `status: accepted`, `date: 2026-12-29`, a Spanish `summary:`, a Spanish title and `##` sections.
- The ADR says photos live in the same database file, so the daily copy, Business export and Business removal cover them.
- The ADR gives the budget: 4 Businesses x 65 photos x 307,200 bytes = 79,872,000 bytes, under the limit of 94,371,840 (`_MAX_BYTES` in `scripts/backup_repository.py`), leaving 14,499,840, or 10,305,536 after four 1 MiB logos; if the later proof fails, a photo drops to 250 KB and the 65 never drops.
- The ADR says the budget is arithmetic still to be proven, that pages freed by replaced or removed photos may count because the copy is a page-level SQLite backup (`scripts/backup_copy.py`), and that the later proof should include replacing photos at the limit.
- The ADR says 30 copies are about 2.4 GB and that uploading 80 MB in 600 s needs about 1.1 Mbit/s, which the Operator measures.
- The ADR lists the five accepted gaps: `secure_delete` unverified on libSQL; a well-formed JPEG with corrupt image data is accepted; bytes hidden inside valid entropy data or table values are not detected without decoding; the photo can change between the version check and the share sheet; Remove carries no version and removes whichever photo is current.
- `docs/README.md` links the page under `## Qué hace el producto`.
- `tests/docs/test_docs_repo.py` and `tests/test_adr_numbers.py` pass, and `ci-ok` is green on the pull request.
- `docs/architecture/generated/**`, `docs/api/**` and `docs/architecture/decisiones.md` are not touched.
- The pull request description says which committed sentence changed and why, and uses no closing keyword for GH-2303.

## Out of scope

- Code, routes, screens and new tests.
- The JPEG rewriter and the stored-photo rules, which are parts 2 and 3 of GH-2324.
- Generated docs.
- Any change to the seller's job in the page's `## Jobs`.
- The proof of the size budget and the upload speed measurement.
- Closing GH-2303.

## Decisions

- The page written when this task was approved is provisional and is overwritten completely from `deefb9a84`.
  - Reason: The committed text could not be read at approval, and the approved text must never be rebuilt from memory.
- The Product photo glossary entry comes only from the commit, and any provisional one is replaced.
  - Reason: The entry has to be identical to the approved one and appear only once.
- This task's job story is not added to the final page's `## Jobs`.
  - Reason: That section holds the seller's job, which is already approved and is not reopened here.
- The ADR presents the size budget as arithmetic still to be proven.
  - Reason: Pages freed by replaced or removed photos may also count towards the size of a copy.

## Risks

If `deefb9a84` is not reachable, the work stops and reports; the text is never rewritten from memory or from the provisional page.
If the provisional page is written again after the committed text goes in, the approved definition is lost; the final file is checked against the commit.
A reader could take the photo for a shipped feature; `## Estado actual` prevents it.

## Screens

none

## Slices

### product-photo-docs

#### Acceptance criteria

- The product page and the glossary entry match `deefb9a84` apart from the approved differences.
- The ADR holds the location, every budget figure and every accepted gap, and the product page links it.
- `docs/README.md` links the page, the two documentation tests pass and no generated doc is touched.

#### Risks

- none