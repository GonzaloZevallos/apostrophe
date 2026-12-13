---
status: draft
---
## Goal

Every confirmation answers the keyboard safely, for the seller working on the computer or using a screen reader on the phone. Escape with no modifier answers only the topmost confirmation, as its own "No". Focus starts on "No" and returns to what the seller was using. The New sale leave confirmation on the phone loses its own wrapper and takes the shared look. This delivers the part of ADR-20261126-on-the-phone-every-confirmation-is-drawn-in-one-layer-above-the-bar-and-sheets left pending for GH-1158.

## Acceptance criteria

- With two stacked confirmations open, Escape calls only the top one's onCancel, exactly once.
- Escape with focus on "No", and with focus on body, calls onCancel once. The host's own window and document Escape listeners are not called.
- With a useLeaveQuestion host and its LeaveConfirm open, Escape resets the leave blocker exactly once, and the Sale in progress is unchanged.
- On the computer, inside a host with its own window Escape listener, Escape calls only the dialog's onCancel.
- Escape with a modifier key does not call onCancel.
- On mount, focus is on "No". On unmount, focus returns to the element that had it if that element is still connected, and only after ConfirmLayer's release has cleared inert and aria-hidden.
- If the opener is no longer connected on unmount, no fallback focus target is set.
- NuevaVenta.tsx renders the leave confirmation without the .nueva-venta__aviso wrapper. app.css has no phone rule for .nueva-venta__aviso, and .precio-modal/.cobro-modal > .confirmacion are unchanged.
- No e2e helper or spec uses .nueva-venta__aviso.
- No Copy module key is added or changed.
- The PR includes the Design capture of New sale's leave confirmation on the phone, and states the known risk for the computer in its description.

## Out of scope

- Tab trapping and Enter behaviour in the confirmation.
- Per-screen focus fallbacks.
- Phone-only or computer-only polish.
- Any change to the wording of a confirmation.
- Any new glossary term or ADR.

## Decisions

- Escape means the confirmation's own cancel on every confirmation, destructive ones included. It never confirms and is never ignored.
  - Reason: "No" is the safe answer that keeps the seller's work, so it must be the same everywhere.
- If the opener is gone on close, focus goes nowhere in particular.
  - Reason: one rule for every confirmation is worth more than a target chosen screen by screen.
- The focus ring on "No" shows only for keyboard use, via the browser's focus-visible behaviour.
  - Reason: a ring after a tap would look like a pre-selected answer.
- The New sale leave confirmation takes the shared look on the phone, with no position or spacing of its own.
  - Reason: one component and one look is what makes every confirmation behave the same.
- No glossary term is added, and the definition lives in docs/product/confirmation.md.
  - Reason: a confirmation is a component, not a business concept.

## Risks

On the computer, inside ADR-0044's modals, Escape now answers the confirmation first instead of reaching the modal behind it.
The phone look of "Leave this sale?" and the absence of a focus ring after a tap have not been compared against an approved drawing. The owner decides any difference from the Design capture.
Removing .nueva-venta__aviso may break e2e locators that use it. They must be migrated in the same task (D-69509906).

## Screens

The screens come from the design stage.

## Slices

### confirm-escape-and-focus

#### Acceptance criteria

- Escape with no modifier answers only the topmost confirmation, once, and no host Escape listener on window or document is called, on both viewports.
- Focus lands on "No" on mount and returns to a still-connected opener on unmount, after ConfirmLayer's release.
- With a useLeaveQuestion host, Escape on its LeaveConfirm resets the blocker exactly once.
- The .nueva-venta__aviso wrapper, its phone CSS rules and every e2e use of the class are gone. The computer .precio-modal/.cobro-modal > .confirmacion rules are unchanged.

#### Risks

- escape-precedence-in-computer-modals
- unverified-phone-look-against-drawing
- e2e-locator-on-removed-class