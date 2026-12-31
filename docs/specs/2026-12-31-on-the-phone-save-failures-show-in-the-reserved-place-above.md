---
status: draft
---
## Goal

A seller who presses Collect on the phone and gets a save failure (offline, not saved or already saved) reads it at once, even in a long sale or with the keyboard open. The message shows in a reserved place directly above Collect, or at the top of the sheet while the keyboard is open. Collect and the field being typed in stay usable, so the seller can decide whether to try again, correct something or stop, and neither loses the sale nor records it twice.

This is part 2 of 3 of GH-2252 and depends on #2259, which created the reserved place for the computer.

## Acceptance criteria

- At 320 and 390 px, after an aborted `POST /sales`, a 500 and a 409 `sale.key_already_used`, and while each retry saves, Collect's box and the other positions measured by `web/e2e/collectTotalLayout.spec.ts` equal those while loading and with the total.
- With the keyboard closed, exactly one message, the current failure's, shows in the reserved place after each failure, one normal gap above Collect and readable in full without scrolling.
- The old in-flow messages are gone from the phone, and the message words and clearing rules are unchanged.
- An empty reserved place shows and announces nothing.
- A Payment method that is no longer available, or an expired Session, puts nothing in the reserved place.
- With the keyboard open at 320x300, Received, Shipping charged and Note are each fully visible when focused, below the title row and the message's area and above Collect.
- With the keyboard open, the space above Collect goes away, Collect sits at its normal padding above the visible bottom, and it does not move when Change or a message appears.
- With the keyboard open, a message shows at the top of the sheet, painted over the content and the title row. It moves nothing, does not cover the focused field, and Close works under it.
- With the keyboard open, "not saved" and "already saved" keep today's icon and colour on a solid sheet-coloured backing with a thin line under it, and the offline notice keeps its amber box.
- With the keyboard open, toasts go to the top, except the global offline banner, and not while the How they pay list or a confirmation is open. That list still paints over the foot.
- Back at 320x568 and blurred, the reserved place and the current message are above Collect.
- The title bottom, message bottom, field box and button top at 320x300 are attached to the test result.
- Removing the reservation by hand makes the layout spec fail. It is then restored and the output is reported.
- Every e2e step that relied on the old place of the messages is migrated (D-69509906).
- `docs/product/collect-button.md` and `docs/product/sale-in-progress.md` describe the reserved place on the phone in Spanish, and ADR-0062 has a short dated amendment to point 3.
- The PR shows uncommitted captures of a failed offline save at 320 and 390, light and dark, and of the keyboard state with a refusal.
- The e2e `mobile` project runs with no offender added, and `ci-ok` is green.
- No user-facing text changes, no fixed pixel heights are added, the foot is never `position: static`, and no viewport, tolerance or check is loosened.
- `Sheet.tsx`, `keepFocusVisible.ts`, `keyboard.ts` and `--sheet-actions-height` are unchanged, and no generated doc is committed.

## Out of scope

- Hiding the global offline banner, which is the next part. Until then it may appear with the message, over a refusal or over the focused field.
- The button's label and availability.
- The "no longer available" message.
- Retrying a failed read.
- The Stock entry form.
- Any change to the computer's behaviour from part 1.

## Decisions

- With the keyboard open, the message may cover Close, which keeps working under it.
  - Reason: The owner chose a message over the content at the top of the sheet that pushes nothing, and the title row is there.
- Collect changing place because the keyboard itself opens or closes is expected.
  - Reason: The reserved space goes away and returns with the keyboard, so only movement caused by a message or by typing is a failure.
- If a whole field and Collect do not fit at 320x300 even with the compact bar, the work stops and reports the numbers.
  - Reason: The owner asked for the field to be always fully in view, so the criterion is not relaxed.
- The harms behind this change are recorded as assumptions.
  - Reason: There are no reported cases of mistaken taps or duplicate sales.

## Risks

Unless checked on a real phone, three risks stay open:

- Where the message lands on iOS with the keyboard open.
- Whether the space returns after submitting from the keyboard's own key.
- How the sheet behaves with a slow keyboard.

## Screens

This task touches the UI. The screens come from the design stage.

## Slices

### phone-save-failure-place

#### Acceptance criteria

- With the keyboard closed, at 320 and 390 px, each of the three failures shows exactly one message directly above Collect, and nothing the layout spec measures moves.
- With the keyboard open at 320x300, a message shows at the top of the sheet, the focused field is fully visible, Collect does not move and Close works.
- When the keyboard closes, the reserved place and the current message return above Collect.
- The tests, product docs, ADR-0062 amendment and PR captures are delivered with the change, and `ci-ok` is green.

#### Risks

- ios-message-place
- space-after-keyboard-submit
- slow-keyboard
