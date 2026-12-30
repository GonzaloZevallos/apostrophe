---
status: draft
---
## Goal

On the Catalog screen (`/varieties/catalog`), a seller who taps the message under "How it looks in Telegram" can type at the tapped spot at once, and the tapped line stays in view when the phone's keyboard opens. It is for the seller who is about to send today's Catalog from the phone and wants to fix a line, often halfway down a long message, without hunting for their place. It is a narrower step inside the edited-message job (GH-2355).

## Acceptance criteria

- A tap or click on the message opens the field with the caret at the tapped spot in the plain text when the browser reports that spot; removed bold markers do not shift it.
- The caret goes to the start when the browser reports nothing, when it reports a spot outside the message, and when the field is opened from a keyboard.
- The field takes focus within the same tap, and opening it does not itself move the page.
- The first time the visible area shrinks after a tap opens the field, and before the seller types, the tapped line is brought to the middle of the visible area, at most once per opening.
- The page does not move when nothing shrinks the visible area, when the seller has already typed, when the field has lost focus, when it was opened from a keyboard, or where the browser cannot report changes to the visible area.
- At 390x844, clicking a line in the lower half of the screen leaves `selectionStart` within that line, and after the viewport height is reduced that line is inside the viewport and not under the bottom bar.
- The text, Copy, Share, "Back to the original", the Publish line and the leave question behave as before, and the existing Catalog tests keep passing.
- Opening or closing an untouched message does not move Copy, Share or "Back to the original", and the field never scrolls inside itself.
- The message text goes into no request, query cache, browser storage, history state, log or console.
- The Mobile check passes with no new offender, and its result is attached to the pull request.
- `docs/product/edited-message.md` describes the caret at the tapped spot and the line kept in view, and no longer lists the tapped spot as out of scope.
- The pull request says that CI proves the line stays in view only where the layout shrinks, as on Android, and lists the checks by eye on a real iPhone and a real Android phone as pending.

## Out of scope

- Moving the caret or the page after the first typed character.
- Keeping the line in view on later keyboard openings or screen changes.
- Matching the wrapping of bold and plain text.
- Changing how other fields are kept visible above the keyboard.
- Any change to Settings → Catalog message, Publish or the Pinned catalog.

## Decisions

- A change that does not shrink the visible area moves nothing and does not use up the one time.
  - Reason: the request says the page does not move if nothing shrinks the screen, and the keyboard may still open afterwards.
- A tap whose spot the browser does not report still keeps the tapped line in view, with the caret at the start.
  - Reason: the seller tapped that line to change it, and the tap's position is known even without a caret spot.
- The behaviour is documented in `docs/product/edited-message.md`, and `docs/product/catalog.md` does not change.
  - Reason: `catalog.md` has no "Editar antes de mandar" section and already points to `edited-message.md`, which would otherwise contradict the app.
- The computer gets the caret at the clicked spot and no further work.
  - Reason: Phone first; the phone is the case that decides.

## Risks

- On an iPhone the keyboard shrinks only the visible area, not the layout, and CI cannot prove that case; it needs a check by eye on a real phone.
- The browser may report no spot over text that cannot be selected, which would leave the caret at the start.
- The centred line may be a few lines off when bold and plain text wrap differently; this is an accepted limit.
- A screen reader's double tap may put the caret at the centre of the message; this is an accepted limit.

## Screens

The screens come from the design stage.

## Slices

### caret-at-tapped-line

#### Acceptance criteria

- One tap on the message leaves the caret at the spot the browser reports, or at the start when it reports none or the field is opened from a keyboard.
- When the visible area first shrinks before any typing, the tapped line is brought to the middle of it, once; in every other case the page does not move.
- Everything else on the Catalog screen behaves as before, and opening or closing an untouched message moves nothing.
- `docs/product/edited-message.md` matches the new behaviour, and the pull request declares the real-phone checks as pending.

#### Risks

- ios-keyboard-not-proved-by-ci
- no-spot-reported-over-unselectable-text
- bold-and-plain-wrap-differently