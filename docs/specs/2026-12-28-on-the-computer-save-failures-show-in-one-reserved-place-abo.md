---
status: draft
---
## Goal

For a seller collecting on the computer, a failed save is explained in one reserved place directly above Collect, and the button stays exactly where it was. The seller can read what happened and decide whether to retry without looking for the button again. This is part 1 of 3 of GH-2252 and covers the computer only, for three save failures: offline, not saved and already saved.

## Acceptance criteria

- At 1280x900, Collect has the same position and size while the total loads, with the total shown, while saving, after each of the three failures, when a message clears and while each retry saves.
- At 1280x900, after an aborted `POST /sales`, a 500 and a 409 `sale.key_already_used`, exactly one message shows, the matching one, with only the row's normal gap between it and Collect.
- On the computer, a message clears on Collect, on a change of how they pay and on a successful save, as it does today.
- With no failure, the reserved place shows no text and announces nothing; a real message is announced as it is today.
- On the phone, each message keeps today's position, words and behaviour.
- "No longer available" stays under How they pay, and the reserved place stays empty for it.
- No user-facing text is added or changed.
- With the reservation removed by hand once, `web/e2e/collectTotalLayout.spec.ts` fails; the reservation is restored and the output reported.
- Every e2e step that relied on the messages' old place on the computer is migrated, and no element is put back to satisfy a locator (D-69509906).
- No viewport, tolerance or check is loosened, and no fixed pixel height or fixed sleep is added.
- `Sheet.tsx`, `keepFocusVisible.ts`, `keyboard.ts` and `--sheet-actions-height` do not change, and no generated doc is committed.
- `docs/product/collect-button.md` states the reserved place, in Spanish, for the computer only.
- Captures at computer width after an offline save failure, light and dark, are attached to the PR and not committed.
- `ci-ok` is green.

## Out of scope

- Anything on the phone; the next parts of GH-2252 move its messages.
- The global offline banner.
- The Collect button's label and when it is available.
- Retrying a failed read.
- Stock entry.
- Preventing duplicate sales, which is the Save key's job.

## Decisions

- The blank space above Collect when there is no message is accepted.
  - Reason: the request asks for a place that is always reserved, and that is what keeps the button still.
- A retry in progress may show no message.
  - Reason: Collect clears the message today, and the clearing rules do not change.
- The reserved place stays empty when the Payment method is no longer available or the Session has expired.
  - Reason: the first is about the chosen method and is explained at its field; the second shows nothing in this Sheet today.
- The product doc says the phone's messages have no reserved place yet, instead of saying they move the button.
  - Reason: the Sheet's footer is fixed on the phone, so the old wording was not precise there.

## Risks

- The computer always shows some blank space above Collect, sized for the tallest message.
- That losing one's place is the main harm to the seller is an assumption, not verified with sellers; another answer would not change this part.
- The offline notice becomes the last `status` region in the Sheet, so a test that finds the Change row by that position would read the wrong element unless it is migrated.

## Screens

The screens come from the design stage.

## Slices

### save-failure-slot-computer

#### Acceptance criteria

- At 1280x900, Collect keeps the same position and size through loading, total shown, saving, each of the three failures, clearing and each retry.
- After each of the three failures, exactly one matching message shows in the reserved place, one normal gap above Collect.
- The empty reserved place shows no text and announces nothing.
- On the phone, the three messages stay where they are today.
- `web/e2e/collectTotalLayout.spec.ts` covers the three failures and their retries, and fails when the reservation is removed.
- `docs/product/collect-button.md` states the rule for the computer only.

#### Risks

- always-blank-space-above-collect
- status-region-locator-reads-offline-notice