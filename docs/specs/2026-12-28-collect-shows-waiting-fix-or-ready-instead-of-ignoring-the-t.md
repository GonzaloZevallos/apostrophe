---
status: draft
---
## Goal

In New sale's Collect Sheet, on phone and computer, the seller sees at once whether they only have to wait for the total, have to fix something and what, or can collect. Today Collect looks available without a total and ignores the tap in silence. Collect now shows one of three states: waiting, fix or ready.

## Acceptance criteria

- With no total and nothing to fix, Collect is `aria-disabled` and `aria-busy`, its visible label and accessible name are both "Getting total…", and the Total row shows its loading mark.
- With something to fix, Collect is `aria-disabled`, not busy, and reads "Collect"; neither the Total row nor the re-price note's place shows a loading mark.
- With a total, Collect looks and works as it does today.
- An invalid Shipping charged shows fix even while a read is pending or has failed, and its refusal is visible with the Date, shipping and note row closed.
- A pending Customer type alone shows waiting; with a line that has no price on the date, it shows fix.
- With two known causes at once, both explanations are visible.
- A failed read with nothing to fix shows waiting and re-reads as today.
- A line is never judged by the previous date's list, and a total that no longer holds is never shown as current.
- A tap or Enter without a total sends 0 `POST /sales`, then or when the total arrives; the next tap with a total and a valid payment sends exactly 1.
- A tap without a total moves no focus, scrolls nothing, adds no message and keeps everything typed.
- The missing-method message appears only on a tap made with a total, and the "Owes it" line without a Customer stays as it is.
- While saving, the button reads "Saving…" and is not `aria-disabled`.
- The unavailable look comes only from the shared button rules, with no style of Collect's own, and no new native `disabled` is added.
- The button's width, height and offset inside the Sheet's actions are equal in the three states; on the phone its screen position is also equal through ready, waiting and ready.
- In waiting, the button's effective contrast is at least 4.5 in light and dark.
- "Getting total…" uses the single character U+2026 and is in the Copy module and its English baseline.
- `docs/product/collect-total.md` holds the job, states, rules, metrics and the two **Pendiente** rules; `owes-it.md`, `sale-in-progress.md`, `new-sale-register.md` and `collect-button.md` have no sentence that contradicts it.
- No e2e, mobile-standard or vitest use of the old label without a total is left.
- Vitest, type check and lint pass with nothing silenced, and `ci-ok` is green on the pull request.
- The pull request text marks waiting and fix as `unverified` and gives the steps to see each one in light and dark.
- A separate issue is open for the Shipping charged sentence that says "Shipping cannot be negative" for text that is not negative.

## Out of scope

- A sentence of its own for a refused quantity (decided, pending).
- Showing fix before every read is in, beyond an invalid Shipping charged (decided, pending).
- A message for a failed read, and "Try again".
- Sending the Sale by itself when the total arrives.
- Changing the wording of the Shipping charged refusal.
- The Collect button in New sale's bar and the New sale register's own loading mark.
- Screenshots.

## Decisions

- "All causes show" covers the causes known at that moment; a line's missing price joins once the date's reads are in.
  - Reason: showing it earlier is the rule the request leaves pending.
- `docs/product/collect-button.md` is corrected too, where it names the owner of Collect's label and availability and where it says when the Total row's loading mark shows.
  - Reason: the request does not list that file, and those sentences would become false.
- The existing rule that Collect keeps its phone position when there is something to fix stays in force.
  - Reason: the new phone check covers only ready, waiting and ready, and must not weaken what is already promised.
- Waiting, fix and ready are defined in `docs/product/collect-total.md` and add no glossary term.
  - Reason: they name one button's behaviour and are not concepts of the business.

## Risks

- The phone position check may fail. It is then reported, not loosened, and no row heights are reserved.
- A failed read with nothing to fix keeps showing "Getting total…", so the seller may wait without knowing it failed.
- Waiting and fix have no approved drawing, so the owner may ask for changes on seeing them.
- An old test that relies on the silent tap could be missed and break in CI, where e2e runs.

## Screens

The screens come from the design stage.

## Slices

### collect-states

#### Acceptance criteria

- Collect shows waiting, fix or ready as defined above, on phone and computer, and fix wins over waiting.
- Every fix state shows at least one explanation, also with the Date, shipping and note row closed.
- A tap or Enter without a total sends no `POST /sales`, then or later, and a tap with a total and a valid payment sends exactly one.
- The copy, product docs, migrated tests, new vitest cases and new e2e spec ship in the same pull request, with `ci-ok` green.

#### Risks

- phone-position-shift
- failed-read-looks-like-waiting
- undrawn-states
- missed-old-label-use