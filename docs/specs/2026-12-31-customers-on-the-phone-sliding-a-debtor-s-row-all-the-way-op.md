---
status: draft
---
## Goal

Let a seller going through debtors on the phone start collecting in one movement. In Customers on the phone, sliding a debtor's row past 60 % of its width and releasing it opens Record payment for that Customer. Today it takes a slide to reveal "Collect" and then a tap. The full slide already exists in the shared Sliding row (#2598); this task turns it on for these rows, proves it with real touch and updates the product pages.

## Acceptance criteria

- From a closed or an open debtor's row on the phone, a slide released past 60 % of the row's width opens Record payment for that Customer, with the same link and the same step in the history as a tap on "Collect".
- The full slide is on in the four list states: "Owed to you", "All", search results, and the flat list shown when the debtors do not load.
- No slide records a Payment; the seller confirms in the form.
- A short slide reveals "Collect" and opens nothing, and a tap on "Collect" opens Record payment, as today.
- Nothing opens on a slide released with the signal off, a slide taken past the point and back until the signal turns off, a fast short flick (also once the row stops), a cancelled touch, a vertical scroll or the Back gesture.
- Before release, the green fills the space the row leaves. Past the point the icon and word sit together beside the content, whole and clear of the figures, and they return to the screen edge when the signal turns off. This is checked in light and dark at 320 and 390 px.
- The signal turns on at 60 % and off below 55 %, so the icon and word do not alternate with the finger resting on the point.
- With reduced motion, nothing animates.
- Closing the form returns to the same place in the list, with the row closed and the focus on the row's link.
- Home, the computer, keyboard and screen reader use, rows of Customers who owe nothing, texts and accessible names do not change, and each debtor has exactly one "Collect from <name>" link.
- `web/e2e/slidingRowFull.spec.ts` exists, is registered in `scripts/e2e_screen_specs.json` and checks the cases above with real touch on a debtor's row. `Clientes.test.tsx` and `TeDeben.test.tsx` cover the four list states.
- The existing specs that use `slideRow.ts`, `slidingRowEdge.spec.ts` and `clientesCobrar.spec.ts` pass, and `ci-ok` is green.
- `docs/product/sliding-row.md` and the Sliding row entry of `CONTEXT.md` describe the full slide as on in Customers. `customers.md` has the four exact replacements from the request, and `payments.md`, `navigation.md` and `reminder.md` carry the same meaning.
- No page in `docs/product`, `DESIGN_STANDARDS.md` or `docs/adr` says that no slide alone opens anything, or that a slide and a tap is the only way. The pull request names any page changed outside the request's list.
- The 14 captures and `e2e-full-slide.md` named in the request exist under `docs/evidence/GH-2499/`, use seeded test data only and show what their names say.
- `e2e-full-slide.md` and the pull request list what only a real iPhone can show: snap, inertia, stretch of the row, and how the change of place feels under the finger.

## Out of scope

- Any hint or explanation that a row can be slid all the way.
- The full slide on Home, on other lists, on the computer or on a row with more than one action.
- A "Remind" action on the debtor's row.
- Recording a Payment from the list without the form.

## Decisions

- "Released short of the point" means released with the signal off, so between 55 % and 60 % a release opens Record payment only while the signal is on.
  - Reason: the shared row already works this way, and what the seller sees must always agree with what a release does.
- While the new Customer form is open over the list, the rows stay inert and the full slide does nothing.
  - Reason: the rows already do not respond there, and this task changes only the result of a full slide.
- Real touch is required on a debtor's row, and screen tests cover the option in the four list states.
  - Reason: all four states use the same row, so repeating the touch in each one adds little.
- The versions of `sliding-row.md` and the Sliding row entry from this approval are the base, and commit `407ea69e3` only adds facts they lack and do not contradict.
  - Reason: two approved texts for the same page need one that governs.

## Risks

The test browser does not reproduce the snap, inertia and stretch of a real iPhone, so how the gesture feels is confirmed only by the owner on a phone.
The full slide adds scrollable width to the row, which can break existing specs that measure it; only what this change breaks is adjusted.
Real touch may show a defect in the shared Sliding row; it is fixed in this task and named in the pull request.

## Screens

The screens come from the design stage.

## Slices

### collect-full-slide

#### Acceptance criteria

- In Customers on the phone, a debtor's row slid past 60 % and released opens Record payment for that Customer and records 0 Payments, in the four list states.
- Every accidental or abandoned slide listed in the Spec opens nothing, and a short slide followed by a tap works as today.
- The icon and word show before release what a release will do, in light and dark at 320 and 390 px, with no animation under reduced motion.
- The new and existing tests pass, `ci-ok` is green, the product pages agree with the behaviour, and the 15 evidence files are committed.

#### Risks

- real-iphone-feel
- existing-specs-scroll-width
- shared-row-defect