---
status: draft
---
## Goal

A seller who opens a Product that has a stored photo sees the whole photo on its page, along with today's prices and Stock, so they can check it is the right Product and the right picture and answer a Customer without searching their gallery. It works on active and Archived products. This is part 1 of 4 of GH-2329 and is view only. No screen can store a photo yet, so in normal use the section does not appear until the part that adds photos ships.

## Acceptance criteria

- A Product whose `photo_version` is a string shows a section titled "Photo" between Today's prices and Prices, on active and Archived products alike.
- A Product without a photo shows no "Photo" section and no reserved place for one.
- The photo is shown whole and centred on a plain background, never cropped, and its accessible name is "Photo of {product}".
- The photo area is as wide as the card and 240 px tall while loading, loaded and failed.
- While the photo loads, the area shows no text.
- When the photo fails to load, the area says "The photo did not load.", on active and Archived products.
- Prices and Stock are visible whether the photo is missing, slow, loaded or failed, and are never covered or replaced by it.
- After moving from one Product to another, neither the previous Product's photo nor its failure message is shown.
- Nothing overlaps or is cut at 320 px wide or with text at 130 %.
- The image address is always `/api/products/{id}/photo/{version}`, and the Content Security Policy is unchanged.
- The page has no control or text for adding, replacing, removing, retrying, sharing, saving or copying a photo.
- `VarietyPage.structure.test.tsx` passes unedited, and no entry is added to `web/src/mobile-standard/offenders/`.
- `docs/product/varieties.md` and `docs/product/product-photo.md` describe, in Spanish, what the page now shows.
- `ci-ok` is green.

## Out of scope

- Adding, replacing, removing, sharing, saving, copying or retrying a photo, and any text announcing these.
- The "how to add one" state for an active Product without a photo.
- The thumbnail in the Products list.
- An enlarged view of the photo.
- Dedicated polish for the computer.

## Decisions

- Prices and Stock "always in view" means they are always shown and readable on the page, not fixed on screen while scrolling.
  - Reason: The request explains the phrase through its Behaviour section, which asks only that the photo never delays, covers or replaces them.
- The computer shows the same section with the same area size.
  - Reason: The computer keeps every capability but gets no dedicated polish (Phone first).
- A photo failure belongs to one version of one Product's photo.
  - Reason: A new version or another Product is a different photo, so an old failure would say something false about it.
- The part is judged by tests with a stored photo, never by usage numbers.
  - Reason: No screen can store a photo yet, and the product records no usage data.

## Risks

- The section does not appear in normal use until photos can be added, so a visual fault could go unnoticed unless the page is reviewed with a stored photo.
- Until "Try again" ships, a photo that fails to load can only be asked for again by reloading the page.

## Screens

The screens come from the design stage.

## Slices

### product-page-photo

#### Acceptance criteria

- A Product with a stored photo, active or archived, shows it whole in a "Photo" section between Today's prices and Prices; without one there is no section.
- The area keeps one size, as wide as the card and 240 px tall, while loading, loaded and failed; loading shows no text and a failure says "The photo did not load."
- Prices and Stock stay visible in every photo state, and no photo or failure carries over to another Product.
- Nothing overlaps or is cut at 320 px wide or with text at 130 %.
- The two product documents match what the page shows.

#### Risks

- none