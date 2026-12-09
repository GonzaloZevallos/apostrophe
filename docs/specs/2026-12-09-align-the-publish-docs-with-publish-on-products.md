---
status: draft
---
## Goal

Bring the product docs in line with "Publish catalog" on Products, so that anyone reading `docs/product/` gets the same account of Publish that the glossary and the code give. Readers include the owner, a role or an agent. The seller's job behind it: when the pinned catalog in Telegram is not right yet (first publish, Out of date, or a new bot or channel), publish it from Products without looking for another screen. Docs only, written in Rioplatense Spanish.

## Acceptance criteria

- `docs/product/navigation.md` criterion 1 says Publish is reachable within 2 taps of any Tab root through Products → "Publish catalog". No 2-tap budget to the Catalog screen remains in it.
- `docs/product/navigation.md` Primer uso describes "Publish catalog" as never disabled. When tapped with nothing to offer, it shows "Add a product with a price and its stock" and sends nothing, only when `/first-run` answers `nothing_qualifies` while the first-run side rules apply.
- `docs/product/navigation.md` §Settings (Integrations, computer) no longer says Publish lives only on the Catalog screen.
- `docs/product/pinned-catalog.md` says Publish is also on Products, and that its not-ready line opens Settings → Integrations.
- `docs/product/pinned-catalog.md` tells the two routes apart:
  - The Catalog screen's Publish is shown disabled while not available, and always sends.
  - "Publish catalog" on Products is never disabled. It sends nothing only when `/first-run` answers `nothing_qualifies` while the first-run side rules apply.
- `docs/product/catalog.md` no longer gives the Catalog screen a 2-tap budget. The publish tap budget points to navigation.md criterion 1.
- A case-insensitive search for the retired link's text over navigation.md, pinned-catalog.md and catalog.md finds 0 matches. None of the three gives "Publish catalog" a disabled state.
- "Nothing to offer for now." appears in the three docs only as the Pinned catalog's empty line. It never appears as the line under "Publish catalog".
- The **Publish** entry of `CONTEXT.md` and the three docs give one consistent account of the two routes.
- Edited prose is in Rioplatense Spanish, with glossary terms and on-screen words in English.
- The diff touches only the three docs and `CONTEXT.md`. No code, copy or test file changes, and the docs job passes.

## Out of scope

- Any code, copy, e2e or vitest change.
- Removing the disabled state of the Catalog screen's own Publish.
- Editing other files under `docs/product/` that still carry the retired link's text. They are listed as follow-ups in the PR description.
- Editing ADRs, owner decisions or dated history.

## Decisions

- The nothing-to-offer line under "Publish catalog" is "Add a product with a price and its stock" (`products:publish.nothingToOffer`). "Nothing to offer for now." is only the Pinned catalog's empty line.
  - Reason: that is the single copy source the code uses. The PRD had confused the two strings.
- The "no disabled wording" check covers only "Publish catalog" on Products. The Catalog screen's Publish keeps its documented disabled state.
  - Reason: the interview kept the two routes apart, and the Catalog screen's Publish is still disabled in the code.
- Products "sends nothing" with nothing to offer only while the first-run side rules apply (`nothing_qualifies`). Outside them it publishes whatever the Catalog has. The glossary entry for Publish is updated to say so.
  - Reason: this is what pinned-catalog.md already states for the tap and what the code does, so no doc contradicts it.
- The scope adds the stale tap budget in catalog.md and the stale sentence in navigation.md §Settings, both inside the named files.
  - Reason: both contradict Publish on Products, and the request asks these three docs to agree.

## Risks

Writing the retired link's literal text in a changed line would break the #1285 search rule (D-69509906). The text must be described, never quoted.
navigation.md is very large. A hand edit could accidentally change unrelated lines, so the edit must stay a single sentence.

## Screens

none

## Slices

### publish-docs-align

#### Acceptance criteria

- navigation.md criterion 1 and Primer uso describe "Publish catalog" within 2 taps of any Tab root, never disabled, with its nothing-to-offer line.
- navigation.md §Settings no longer says Publish lives only on the Catalog screen.
- pinned-catalog.md and catalog.md tell the two Publish routes apart, and only Products' "Publish catalog" is never disabled.
- catalog.md gives the Catalog screen no 2-tap budget.
- A search for the retired link's text over the three docs finds 0 matches, and the CONTEXT.md Publish entry agrees with them.
- Only docs change, and the docs job passes.

#### Risks

- retired-text-in-changed-line
- unintended-navigation-edit
