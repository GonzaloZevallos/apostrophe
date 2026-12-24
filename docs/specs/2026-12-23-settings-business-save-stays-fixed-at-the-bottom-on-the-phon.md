---
status: draft
---
## Goal

On the phone (below 900 px), a seller who changes something in Settings → Business finds Save always fixed at the bottom, within reach of the thumb, whether the form is short or long. Today Save sits under the last field, so its place changes with the form and differs from forms in a Sheet.

This is part 1 of 3 of GH-1830. It also builds the shared control and the reveal of a refused field that the later Settings forms will reuse, and writes the rule down. On the computer nothing changes.

## Acceptance criteria

- On the phone with the keyboard closed and one selectable language, Save is inside the viewport at load and at the end of the scroll, and the last content ends above it.
- The same holds with two selectable languages in a short viewport, with the Language control seen whole at the end of the scroll.
- The "Saved" toast does not overlap the Save area.
- Save respects the bottom safe area and keeps at least 8 px from any edge or other control.
- With the keyboard open on the name field, Save is not fixed, the field is visible, a toast shows at the top, and one tap on Save saves exactly once.
- On the phone, the generic error and the Offline notice appear above Save, each drawn exactly once.
- On the phone, the name refusal stays beside its field and is scrolled into view without moving focus, also when a new refusal replaces the previous one; the typed name is kept.
- Typing in the name or submitting again clears the previous refusal or generic error.
- On the computer, the order of field, errors, Save and Offline notice is as today, and nothing is scrolled automatically.
- The space reserved for Save equals its rendered height rounded up, with the bottom safe area counted once, and is zero with the keyboard open, after leaving the screen and after crossing to 900 px; crossing keeps the typed name.
- The behaviour lives in the shared `PinnedActions`, `useRevealRefusal` and shared styles, with no override specific to Business.
- Only the `ConfiguracionNegocio` / `button:Save` entry leaves the Mobile check's `touch-action` offenders; its `button:Close` entry stays and no entry is added.
- Roles and accessible names are unchanged, and any e2e landmark that moves is migrated in the same change (D-69509906).
- `docs/product/shared-controls.md` holds the third job and the section "Botón principal de un formulario" word for word as requested, with "Encabezado de una Sheet" unchanged.
- Item 4 of "En el celular" in `docs/product/design-system/README.md` and of "Phone" in `CODING_STANDARDS.md` section 10 state the same rule, keep the existing lines about reaching the button by scrolling, and the README records why the row outside a `Sheet` is fixed and measured, not sticky.
- The tests named in the request exist and pass: `PinnedActions.test.tsx`, `BusinessGroup.test.tsx` and the short, long and keyboard cases in `web/e2e/settings.spec.ts`.
- The delivery lists what was looked at in Business at 320, 390, 1024, 1280 and 1440 in light and dark, and says whether a real phone keyboard was tried.

## Out of scope

- Prices, Currency and decimals, Catalog message and Integrations, which follow in their own parts.
- Change password, the Expense categories editor and New sale's old new-Customer overlay.
- Onboarding steps.
- Forms in a Sheet, which look and behave as today.
- Screens that save on each tap, and a button for the Language control.
- Any change on the computer.
- New or changed text in the app, and a new ADR.

## Decisions

- The written rule names every Settings form saved with a main button, although after this part only Business follows it in the app.
  - Reason: The rule is one for all of them, and the other parts of GH-1830 bring the rest into line.
- The Language control's own messages stay after the form, and nothing new scrolls them into view.
  - Reason: That control saves by itself and does not depend on Save, so its messages belong beside it.
- Crossing 900 px keeps the typed name.
  - Reason: `navigation.md` criterion 20 already requires that a resize never loses what was typed.
- `shared-controls.md` also gains a metrics section, separate from the requested text.
  - Reason: Each capability file records how its success is measured, and the requested section must stay word for word.

## Risks

- A simulated keyboard in e2e shrinks the viewport and may not match a real iOS or Android keyboard, so the delivery must say whether a real one was tried.
- The change touches the shared bottom-space value and the look shared with the Sheet's actions, so a mistake could move toasts or buttons on other phone screens.
- Until the other parts ship, Settings forms are inconsistent with each other on the phone, and the written rule is ahead of the app.

## Screens

The screens come from the design stage.

## Slices

### pinned-save-business

#### Acceptance criteria

- On the phone with the keyboard closed, Save in Settings → Business is fixed at the bottom on short and long forms, hides no content and is not overlapped by a toast.
- With the keyboard open, the focused field is visible, Save is reached by scrolling and one tap saves exactly once.
- On the phone, the generic error and the Offline notice show once above Save, and the name refusal is brought into view beside its field without moving focus.
- On the computer, Business is exactly as today.
- The behaviour is built in the shared `PinnedActions`, `useRevealRefusal` and shared styles, and only the Save entry of `ConfiguracionNegocio` leaves the `touch-action` offenders.
- The rule is written in `docs/product/shared-controls.md`, `docs/product/design-system/README.md` and `CODING_STANDARDS.md` section 10, and the three say the same.

#### Risks

- none