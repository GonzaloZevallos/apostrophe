---
status: draft
---
## Goal

Give the seller who is collecting a sale, mainly on the phone, a Collect Sheet that stays still. While the total loads, arrives, goes or fails, the fields in use and the Collect button keep their place, so the sale is finished without losing one's place or tapping the wrong thing. The computer gets the same stability and nothing more. This is part 1 of 2 of GH-2178.

The rule: at every width, anything above Collect that appears or disappears only because the total arrives, goes or fails keeps its height reserved. Its full definition is `docs/product/collect-button.md`.

## Acceptance criteria

- At 320 and 390 px wide, with the total loading, shown and failed to load, Collect has the same x, y, width and height.
- At 320 and 390 px wide, in the same three states and with the Sheet's body scrolled to the top, the Received field's box, the Change row's bottom edge and the top of the Sheet's foot are the same.
- At 1280x900, in the same three states, Collect has the same x, y, width and height, and the dialog's scroll position does not change.
- With something the seller must fix (a line with no price, an invalid quantity, an invalid Shipping charged), Collect keeps its full box on the phone and its width and height at 1280x900.
- With Received filled in and a choice other than "Owes it", the Change row keeps one line even with no Change figure, and while empty it holds no text and announces nothing.
- With Received blank or "Owes it" chosen, the Change row takes no space.
- With the Change figure shown, "Change" starts at the row's left edge and the figure ends at its right edge, within 1 px.
- Collect's date row shows no loading mark, and the New sale register still shows its own.
- The space of "Prices updated for {dd/mm}", wrapped lines included, is held while the date row is open or the date differs from the one Collect opened with. Its sizer has no text node, role or id.
- Without the `noteHold` prop, `DateShippingNoteRow` renders the same DOM as before.
- The Total row has one height with the loading mark, with the figure and with neither, and the PR says whether a reservation was needed.
- No user-facing text changes, `Sheet.tsx` does not change and no fixed pixel height is added.
- `web/e2e/collectTotalLayout.spec.ts` exists, is listed under `ventas` in `scripts/e2e_screen_specs.json`, uses no fixed sleeps, and its steps let part 2 add save failures.
- The component tests listed in the request exist and pass.
- The PR reports that removing each reservation by hand made the spec fail, and no mutation code is committed.
- `docs/product/collect-button.md` is present, and `docs/product/sale-in-progress.md` points to it from the four places the request names without copying its rule or still saying that Collect shows the loading mark in the notice's place.
- The PR has captures of the Sheet while loading at 320, 390 and computer width, light and dark, and says that a save failure still moves Collect until part 2.
- `ci-ok` is green.

## Out of scope

- The place of the save-failure messages, which part 2 of GH-2178 handles.
- Collect's label and availability.
- Retrying a failed price read, or any new text for it.
- Stock entry.
- Any computer polish beyond the same stability.

## Decisions

- Layout changes the seller causes directly (opening the date row, starting to type Received, changing how the Customer pays) are allowed.
  - Reason: they are not caused by the total, so they do not make the seller lose their place unexpectedly.
- A failed price read keeps today's compact loading mark in the Total row.
  - Reason: this part is about position only, and failure text or a retry is out of scope.
- The held space for the date price notice may be an empty line, for example with the row open on the opening date.
  - Reason: holding it by the row's state keeps the fields still when the notice comes or goes.
- The text of `docs/product/collect-button.md` at commit e124abdac replaces the version returned with this approval.
  - Reason: the request names that file as the full definition, and it could not be read during validation.
- `docs/product/sale-in-progress.md` is edited in place and not rewritten whole.
  - Reason: only four places change, and rewriting a file of 891 lines risks losing current rules.

## Risks

- On a phone the foot is sticky, so a test that checks only the button would pass without proving anything; the fields above it must be measured too.
- The date price notice appears only when the product's price differs between the two dates, so a wrong fixture would make the spec pass without exercising it.
- The version of `collect-button.md` returned with this approval may differ from the one at commit e124abdac.

## Screens

The screens come from the design stage.

## Slices

### collect-total-layout

#### Acceptance criteria

- With the total loading, shown or failed, Collect and the fields above it keep their place at 320 and 390 px, and Collect keeps its position and size at 1280x900.
- The Change row, the date price notice and the Total row hold their height as the rule says, and a space held empty shows and announces nothing.
- The New sale register renders as before.
- The new e2e spec and the component tests pass, and the spec fails when any one reservation is removed by hand.
- `docs/product/collect-button.md` is present and `docs/product/sale-in-progress.md` points to it.

#### Risks

- none