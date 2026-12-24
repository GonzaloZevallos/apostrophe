---
status: draft
---
## Goal

On the phone (below 900 px), a seller who sets up or changes the Catalog message or the Telegram Integrations in Settings always has the finishing button ("Save the message" or "Test it") fixed at the bottom, with the form's errors and notices above it. They can finish on the first visit and know whether it worked. Onboarding steps 3 and 4, which show the same forms, and the computer layout stay exactly as they are today.

## Acceptance criteria

- On the phone with the keyboard closed, "Save the message" and "Test it" are on screen from opening to the end of the scroll, on short and long forms.
- With the keyboard open on a Catalog message text area, the row is unpinned, the field is visible, and one tap on the button saves exactly once.
- The pinned Integrations row holds, in order, the error, the Offline notice, the previous-pinned-message notice and "Test it".
- The pinned Catalog message row holds, in order, the generic error, the Offline notice and "Save the message".
- The token field's `aria-describedby` still points at the Integrations error.
- "Test it" stays a non-submit button, and Enter from a field runs the test exactly once.
- A header or footer refusal stays beside its field and is scrolled into view on the phone only, without moving focus, including a footer refusal that follows a header one.
- At 320 px, "Go to the catalog" and the header and footer refusals end above the row.
- At 320 px, after a successful test, the previous-message notice and "Test it" are fully visible and the success toast does not overlap the row.
- The visible button keeps at least 8 px from any edge or neighbour and respects the bottom safe area.
- On the phone, Onboarding steps 3 and 4 render no `.pinned-actions`, scroll nothing into view, and keep today's order of fields, notices and button.
- At 900 px or more, both Settings screens keep today's order of fields, errors, notices, button and toast.
- `touch-action.json` loses only `ConfiguracionMensaje` / `button:Save the message` and `ConfiguracionIntegraciones` / `button:Test it`, and no offender entry is added.
- No screen-specific pinning CSS is added, and roles, accessible names and texts are unchanged.
- The delivery lists the screens, widths and themes looked at, reports the landscape and Enter-with-keyboard cases of Integrations, and says whether a real phone keyboard was tried.

## Out of scope

- Pinning the button in any Onboarding step.
- Any change on the computer.
- Settings → Prices and Settings → Currency and decimals, which belong to #1853.
- Changing `PinnedActions`, `useRevealRefusal` or `app.css`, except to fix a defect found in them.
- New or changed texts.

## Decisions

- A failed "Find my chat" shows its reason or the Offline notice in the pinned row on the phone.
  - Reason: it shares both messages with "Test it", and the definition puts form errors above the button.
- An Integrations failure after Enter with the keyboard open gets no added scrolling, and whether its reason is visible is reported.
  - Reason: the row returns to the flow while the keyboard is open, and the request asks for no extra behaviour there.
- Integrations on a landscape phone with the notice and an error showing is reported if the fields cannot be used, and it does not decide acceptance.
  - Reason: the request asks for a report, and a remedy would be a separate decision.

## Risks

- The two forms are shared with Onboarding, so a change meant for Settings can alter steps 3 and 4.
- On a landscape phone, a row with the notice and an error can leave little room for the fields.
- With the keyboard open, a failure after Enter can show its reason below the visible area.
- #1853 may edit the same definition file, so its text on Prices and Currency and decimals must be kept when joining.

## Screens

The screens come from the design stage.

## Slices

### pin-catalog-message-and-integrations

#### Acceptance criteria

- On the phone, the main buttons of Settings → Integrations and Settings → Catalog message are in the pinned row, with the form's errors and notices above them.
- Header and footer refusals are scrolled into view on the phone only.
- "Go to the catalog", the previous-message notice and the success toast are neither covered by the row nor overlap it at 320 px.
- Enter runs "Test it" once, and one tap with the keyboard open saves the Catalog message once.
- Onboarding steps 3 and 4 and the computer layout keep today's order and behaviour.
- Only the two named `touch-action` offender entries are removed, and none is added.

#### Risks

- onboarding-regression
- landscape-row-height
- keyboard-open-failure-visibility
- definition-overlap-with-1853
