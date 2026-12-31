---
status: draft
---
## Goal

When a seller presses a row of the Customers list on the phone (below 900 px), the press shows as a soft, rounded grey fill around the whole row, with air around the figures. They can see which customer their finger is on and still read what that customer owes. Today the press paints a square grey block that ends exactly where the figures end. This is a visual fix only: taps, destinations, sliding and figures stay as they are.

## Acceptance criteria

- With a real touch held still on a closed debtor's row and on the row of a Customer who owes nothing, each shows the grey fill (`--superficie`), the radius (`--radio-campo`) and both side shadows of `--espacio-sm`, in light and dark at 320, 390 and 430 px.
- In that state the row keeps today's slight shrink, and the painted edge stays clear of the figures, or of the row's outermost content where it has no figure.
- A row that is focused first and then pressed shows only the pressed fill, with no focus fill behind it or around it.
- The closed row at rest, the closed focused row, the row's size, the avatar's resting fill, every outline and everything at 900 px and wider look as before.
- The side shadows do not enlarge the row's scrollable width.
- The product change is only in `web/src/styles/app.css`. The new rule has specificity (0,4,0) or lower and does not repeat the grey or the shrink of the shared pressed block.
- `web/e2e/customerRowPress.spec.ts` is registered under `clientes` in `scripts/e2e_screen_specs.json` and has six tests from one loop, each named with its theme and width.
- The spec holds a real touch, polls for the pressed state and ends with `touchCancel`, and nothing opens.
- The spec fails on the base and passes with the fix, with the front rebuilt for each run.
- Any browser check that asserts a pressed or focus fill is absent first makes the element pressed or focused.
- `web/src/architecture/touch.test.ts` stays green.
- `docs/evidence/GH-2497/` holds `pressed-390-light.png` and `pressed-390-dark.png`, linked from the PR, and `e2e-pressed.md` with the command, the failing test names on the base, the green run and what the captures show. The spec writes nothing there.
- `docs/product/sliding-row.md` and `docs/product/payment-return.md` describe the behaviour in Spanish and name the spec where they say how it is measured.
- `DESIGN_STANDARDS.md`, "Visual bar", rule 15 names the spec and what it covers in its "Test" line and keeps what was already there.

## Out of scope

- What happens to the fill once the row moves.
- The action's colour past the row's end.
- Pressed states outside the Customers list.
- Any change to taps, destinations, sliding, figures or text.

## Decisions

- The 8 px past each side are measured before the shrink; on the shrunk row the check is that the painted edge is clear of the content.
  - Reason: the shrink scales the whole shape, so an exact 8 px on the pressed row would be wrong, and legible figures are what the seller needs.
- On a row with no figure, the painted edge must stay clear of whatever the row shows at its edges, such as its chevron.
  - Reason: the rule covers every row of the list, and a Customer who owes nothing may show no amount.
- The pressed row with focus is checked inside the six tests or in the running app, without a seventh test.
  - Reason: the request fixes six tests and does not list this check among their assertions, but the behaviour is required.

## Risks

- Chromium delays the pressed state on touch, so a check that does not poll for it can fail at random.
- A rule with specificity above (0,4,0) would stop the shared Sliding row from removing the shape on a moving row.
- The side shadows could be cut by the row's container on a narrow phone, so 320 px is looked at as well as tested.

## Screens

The screens come from the design stage.

## Slices

### customer-row-press-fill

#### Acceptance criteria

- Pressing any closed row of the phone's Customers list without moving it shows the rounded grey fill past both sides, clear of the figures, in light and dark at 320, 390 and 430 px.
- A pressed row with focus shows only the pressed fill, and the row at rest, the focused row, the row's size, the avatar, the outlines and everything at 900 px and wider look as before.
- `web/e2e/customerRowPress.spec.ts` is registered, fails on the base and passes with the fix, and `web/src/architecture/touch.test.ts` stays green.
- The evidence in `docs/evidence/GH-2497/`, both product docs and rule 15 of the Visual bar are updated.

#### Risks

- none