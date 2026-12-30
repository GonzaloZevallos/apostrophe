---
status: draft
---
## Goal

The Operator can trust the Restore drill about Product photos before any seller can add one. The drill fails on a Sealed copy with a missing or damaged photo, and a test through the real seal and drill code proves that the daily copy still fits with four Businesses at their photo limit. No app screen changes.

## Acceptance criteria

- Changing one byte of a stored photo makes the drill fail through the existing `check failed` line, naming `product_photo`.
- Changing one byte of a stored thumbnail makes the drill fail with the same line.
- Changing one character of a stored checksum makes the drill fail with the same line.
- A photo, thumbnail or checksum that is empty or of the wrong type makes the drill fail and is never skipped.
- A copy missing a `product_photo` row fails through the row-count check.
- `product_photo` is named once when both its row count and a checksum fail, and other differing tables are still named.
- The drill's output has no new line, photo count or success message, and no Business or Product data, id, checksum or photo bytes.
- A healthy copy with photos passes, and so does a copy with an empty `product_photo` table.
- A copy made before the `product_photo` table existed passes.
- The checksum rule is tested against a fixed literal digest.
- The drill reads photos row by row, uses only the standard library for this check and does not import `app`.
- A machine problem while photos are being checked is not reported as a damaged copy, and an interruption there still removes the temporary directory and gives no verdict.
- The daily copy of a database with a damaged photo ends as it does with a healthy one.
- A Sealed copy of 4 Businesses with 65 incompressible photos of 307,200 bytes each (thumbnail plus photo), plus 4 fillers of 1,048,576 bytes, is under 94,371,840 bytes and passes the drill; if it does not fit, the same proof passes at 256,000 bytes per photo with the limits, ADR and docs corrected.
- `docs/product/restore-drill.md` says what is checked, that `product_photo` can mean a lost row or changed bytes, that such a copy does not pass, and what the Operator does next.
- `docs/product/sealed-copy.md` says what is checked about photos and what a damaged photo does.
- `docs/product/daily-copy.md` says that photos are in the copy, how long a removed photo survives in copies inside and outside the repository, the sealed weight measured by the test and the room left under the limit, and that the proof covers only photos and logos.
- The statements this change makes false are corrected in `docs/product/daily-copy.md`, `docs/product/sealed-copy.md`, `docs/product/product-photo.md`, `CONTEXT.md` and, if it calls the budget unproven, the photo storage ADR.

## Out of scope

- Repairing a damaged photo, or identifying which one is damaged.
- Changing when copies expire.
- A warning before the size limit, or filler for records other than photos and logos.
- Any app screen, route or control for photos.
- Closing GH-2303: the delivery uses no closing keyword for it.

## Decisions

- A damaged photo uses the existing failure line unchanged, and nothing new is printed.
  - Reason: The request asks for the existing path, and the Operator's first move is the same for a lost row and for changed bytes: try another copy.
- A photo, thumbnail or checksum that cannot be verified counts as damaged.
  - Reason: A drill that skipped what it cannot check would give a false pass.
- When the row counts cannot be read, the failure line keeps coming out without table names.
  - Reason: It is the current rule, and the copy already fails.
- A copy with a damaged photo never passes, but the docs advise keeping it while an earlier one is tried, when integrity is `ok`, the report shows its latest change and only `product_photo` is named.
  - Reason: The drill found no difference in the row counts of the other tables, so the copy may still be the best one for everything else.
- Damage in the live database is handled by documentation only.
  - Reason: No real photo exists yet, and the request asks only for detection.
- The docs give the sealed weight measured by the test and the room left from that figure, not from the raw sum.
  - Reason: The size limit applies to the sealed file.
- In the fallback, 250 KB means 256,000 bytes for thumbnail plus photo.
  - Reason: The current 300 KB limit is 307,200 bytes, so the same convention applies.
- Statements made false by this change are corrected even where the request does not list them.
  - Reason: The Operator decides from these docs, and a false pass condition or metric would mislead them.

## Risks

- The proof may not fit under the size limit; the agreed fallback then changes the photo limit, the ADR and the docs in this same task.
- The size proof may be too slow for the fast suite; it then goes with the repository's other slow tests and the delivery says so.
- Damage in the live database would make every later copy fail the drill while older good copies expire; the docs tell the Operator to keep a good one outside the repository.
- The proof does not count other records, so a large installation could still exceed the limit, and there is no early warning.

## Screens

none

## Slices

### photo-drill-and-size-proof

#### Acceptance criteria

- One changed byte in a photo, a thumbnail or a checksum, or a missing photo row, makes the drill fail through the existing line naming `product_photo` and no Business or Product data.
- A healthy copy with photos passes, and so does a copy made before the table existed.
- The checksum rule is tested against a fixed literal digest.
- The daily copy of a database with a damaged photo ends as it does with a healthy one.
- The size proof passes through the real seal and drill code, at 307,200 bytes per photo or at the agreed fallback.
- The four capability files, the glossary and, where needed, the photo storage ADR say what the delivered change does, with the measured sealed weight in place.

#### Risks

- none