---
status: draft
---
## Goal

Deliver the rules and refusal texts that read a price form's Bulk step rows, check them and name the wrong step, as a pure front module. They serve a seller who charges less per unit the more someone takes and wants to know which quantity step is wrong and why, so they can fix it right away. The seller sees no change in this part: a later issue wires the module into the price form.

## Acceptance criteria

- Adding a row does nothing past 5, removing a row moves the next ones up, and removing the only row leaves one blank row.
- "Changed" is true only when the list differs from a single blank row.
- Each wrong row gives one refusal with its row number on screen, the first match in this order: incomplete, minimumInvalid, priceInvalid, minimumDecimals, priceDecimals, minimumNotHigher, priceNotBelowList, priceNotLower.
- With a blank row between two filled rows, a local and a server refusal both name the screen row, and the previous step named is the previous filled row's screen number.
- A valid list gives `{ price, minimum }` for each filled row, in screen order and never sorted; a list with any refusal gives no steps.
- A list with every row blank gives no steps and no refusal.
- A minimum in hundredths is accepted for gram, and any decimals are refused for unit.
- With a Money format of 0 decimals and with one of 2, a price above zero with too many decimals reads "Step N: the price has too many decimals".
- A zero with too many decimals reads "check the minimum" or "check the price", never "too many decimals".
- A comparison is skipped only when a value it needs fails its own checks, and the row's other checks still run; with no readable List price, only the list price check is skipped.
- Each server code named in the request gives its screen row and the same text as the local refusal, and `variety.bulk_steps_too_many` gives the form error "A price can have up to 5 steps" with no row.
- `quantity.too_many_decimals` or `money.too_many_decimals` without `step`, an unknown code and an unknown step give no row and no message.
- No message contains the typed value.
- The nine `bulkStep` texts are in `en/refusals.json` exactly as requested, with the `en-XA` twin and the resource types regenerated, and `bulkStep` and `previousBulkStep` registered with sample `count`.
- No screen imports `bulkStepRules.ts`, and it is listed in `web/scripts/docs/front-exclude.json`.

## Out of scope

- Any screen, form field or visible change; a later issue wires the module.
- Today's single-price fields, their messages and the behaviour of the shared amount readers elsewhere.
- Choosing a price for a Sale line, the Catalog, the API and stored data.
- A message about a missing or wrong List price.
- Any change to `LONG_REFUSALS`.

## Decisions

- A minimum above zero with more decimals than the Unit allows reads "the minimum has too many decimals", however many decimals it has.
  - Reason: It names the actual mistake and matches the server's refusal.
- A price above zero with decimals reads "the price has too many decimals" also when the Money format has 0 decimals.
  - Reason: It tells the seller what to change, and the server refuses the same mistake with those words.
- The previous step is always the nearest earlier row that is not completely blank, even if that row is wrong.
  - Reason: "Than in step N" must always point to the same row, so the app never looks further back.
- A comparison is skipped when either value fails its own checks.
  - Reason: The seller first fixes the unreadable value, and nothing can be saved meanwhile.
- An unknown code or step, or a code that needs a previous step sent for the first one, gives no row and no message.
  - Reason: Guessing a row would send the seller to fix the wrong step.
- Decimals are counted as typed, so "1,0" is refused for unit.
  - Reason: A Unit without decimals takes whole quantities only, and one simple rule is easier to explain.
- In a minimum a dot is a decimal mark, and in a price it means what it means in today's money fields.
  - Reason: Both follow the shared readers, so the same text means the same in every field of its kind.
- A price too large to keep exact reads "check the price".
  - Reason: It cannot be saved as typed, and the requested texts have no other sentence for it.
- The module is added to `front-exclude.json` without asking.
  - Reason: The owner's rule D-62e6dc23 allows it for a module not yet wired into a screen.

## Risks

- The server codes are not in `contract.json` yet, so a code renamed in another part of GH-1762 would give no message until the module is updated.
- No approved drawing of the step rows was compared, so the wiring issue has to check how these texts fit on the phone.
- `docs/product/bulk-steps.md` was not in this worktree; if another part lands its own version, the two have to be merged.

## Screens

none

## Slices

### bulk-step-rules

#### Acceptance criteria

- `bulkStepRules.test.ts` covers every row operation, every refusal with its step, a blank row between two filled ones for a local and a server refusal, gram and unit minimums, and a Money format of 0 and of 2 decimals.
- Local and server refusals of the same mistake give the same screen row and the same text, and no message contains the typed value.
- The `bulkStep` texts, their `en-XA` twin, the resource types and the two placeholders are in place.
- No screen imports the module, and it is listed in `web/scripts/docs/front-exclude.json`.

#### Risks

- none