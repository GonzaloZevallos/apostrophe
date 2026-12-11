---
status: draft
---
## Goal

Edit customer shows the phone the way the seller reads and types it: the national grouped number that the API serves in `phone_local` (e.g. "11 5555-0101"), with its country in Phone country and the Selector unlocked. The number is only sent when the seller touches it, by text or by the shown country, so opening and saving never changes a stored number. It is for the owner of a small business, working from the phone, who fixes a Customer's details without reading "+5491155550101".

## Acceptance criteria

- Edit customer with `phone_local` shows `phone_local.text` in the Phone field, and Phone country shows `phone_local.country`, unlocked, even when the device detects another country.
- With a stored number and `phone_local` null, the field shows the stored '+' number and the country stays locked by the '+'. An absent `phone_local` reads as null.
- A Customer with no phone opens with an empty field and the Detected country.
- `countryReducer` captures `seededRequest` once, when detection finishes:
  - "AR" for a national seed with AR and Uruguay detected (the choice stays AR);
  - "AR" for a '+' AR number without the mobile nine;
  - null for a '+' number with an unlisted code.
- A later `typed` with the same text does not change `seededRequest`, and `seeded` puts it back to `undefined`.
- Before the country list resolves, the phone never counts as touched.
- Saving untouched, for the three stored shapes and for a Customer with no phone, sends a PATCH without `phone` or `phone_country`, and back leaves without the discard confirmation.
- Changing a digit sends the new text with "AR". Picking Uruguay alone sends `{phone: "11 5555-0101", phone_country: "UY"}`, and a `customer.phone_invalid` answer shows on the Phone field.
- Emptying the field sends a blank phone. Restoring the original text and country leaves the form not dirty.
- New customer is unchanged, and the existing tests that asserted the raw edit value are rewritten.
- tsc, oxlint and vitest pass, and the mobile check shows no new offender.
- The PR attaches light and dark Design captures of the edit sheet at 320, 375 and 430 px and at the computer width, compared against `ClienteEditar`.

## Out of scope

- Any API change (`phone_local` already ships).
- The New customer form and the "Pick a customer" creator.
- The Phone country detection rules.
- Any new lock state, warning or user-facing text.
- Wiring `reset`/`reseed` to a screen, or deciding how `reset` seeds a `phone_local` (a later part of GH-866).

## Decisions

- Changing only the country of a number with a national form counts as a deliberate edit and sends the same text with the new country, with no warning.
  - Reason: it is the only way to correct a number read with the wrong country, and `customer.phone_invalid` on the field is the safety net.
- The touched rule compares against what was shown, not against whether the field was ever touched: restoring the original text and country makes the form untouched again.
  - Reason: the job promises that the number never changes unless the seller touches it, and an unchanged form must not ask to discard.
- With a Customer with no phone, the country compared is the Detected country the Selector showed when detection finished, and changing only the country with an empty field counts as touched.
  - Reason: it matches New customer, and saving a blank phone for a Customer who already had none is harmless.
- `seeded` resets `seededRequest` to `undefined`.
  - Reason: otherwise a re-seeded form would compare against the previous number's country.
- The edit drawing is unverified. Any difference in the Phone field or the Selector that the owner would read or act on differently goes to the owner before merge.
  - Reason: under Drawing as guide, a departure from a drawing is never accepted by a role or the implementer.

## Risks

- An untouched national number reread with another country would rewrite the stored number. The touched rule and its tests on the three stored shapes cover this.
- If `useCustomerFormState.phoneChanged` and `ClienteForm` each keep their own rule, `dirty` and the request body could drift apart.
- The e2e spec `phoneCountry.spec.ts` may use the '+' value or the locked Selector in edit as a landmark, and must be migrated without putting them back (D-69509906).

## Screens

The edit sheet's screens come from the design stage.

## Slices

### edit-customer-national-phone

#### Acceptance criteria

- Edit customer shows `phone_local` with its country unlocked, falls back to the locked '+' number when `phone_local` is null, and shows the Detected country with an empty field for a Customer with no phone.
- `seededRequest` is captured once when detection finishes ("AR", "AR", null for the three shapes), is not recomputed by `typed`, and is cleared by `seeded`.
- Saving untouched sends neither `phone` nor `phone_country`, and back asks nothing.
- A digit change or a country-only change sends the text with the shown country, clearing sends a blank phone, and `customer.phone_invalid` shows on the field.
- tsc, oxlint, vitest and the mobile check pass, and the PR carries light and dark Design captures at 320, 375 and 430 px and at the computer width.

#### Risks

- untouched-number-rewritten
- duplicate-touched-rule
- e2e-landmark-migration