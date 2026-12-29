---
status: draft
---
## Goal

On the Catalog screen, a seller about to send today's Catalog by hand can tap the message, edit it in place for that one send, and copy or share exactly what they see. One tap returns to the app's text. The edit is never saved or published, so prices, Stock, the header and footer and the Pinned catalog stay as they are. It works on the phone, which comes first, and on the computer. This is part 2 of GH-2355 and completes its job.

## Acceptance criteria

- Tapping the message opens it as a text field in the same place, without the paired bold markers.
- With a non-blank edit, Copy and Share send exactly the text in the field, `**` included, and the edit stays on screen afterwards.
- With no edit, Copy and Share send the same text as before this change, with no extra tap.
- With no edit, Copy and Share are disabled until this visit has read the Catalog successfully and while a read is in progress; a paused read after that first success does not disable them.
- A message that is empty or only spaces and line breaks counts as an edit, and Copy and Share are disabled for it.
- Typing the original text back means there is no edit, and the field stays open while it has the focus.
- "Back to the original" shows only while there is an edit; one tap, without confirmation, restores the app's text, closes the field, focuses the message without scrolling the page and reads the Catalog again.
- Text typed during that read is kept, and if the read fails the last text stays with no new message.
- If the first read of the visit fails, the screen shows its error even with cached data; if that read is paused, a cached message is shown with the message, Copy and Share disabled.
- After a successful read, a later failed read keeps the last text on screen.
- A later read never replaces an edit; if it equals the edit, there is no edit any more and the old one does not come back after another read.
- When nothing qualifies, the message and buttons stay if there is an edit; without one the empty state shows, and a later text does not come back already open.
- With an edit, leaving through the app, links on the screen included, asks "Discard the message?"; "No, keep editing" keeps the edit and "Yes, discard" leaves. Reloading does not ask.
- While there is an edit, and only then, the screen shows "Publish sends the app's text, not your edit."; what Publish sends and when it is available do not change.
- Editing makes 0 server writes and 0 browser storage writes, and the edited text appears in no request, query cache, history state, log or console.
- At 390x844 with the field focused, one tap on Copy and on Share works, edited and untouched, and one tap on "Back to the original" works with an edit.
- Copy's position is the same before opening, while open and after closing an untouched field; the field has no inner scroll after Enter at the end or when blank, and is at least 44px high when blank.
- The label line is at least 44px high and reserves the button's width in every state, with no horizontal scroll at 320px or 246px.
- The phone walk includes the edited message and the leave question, with no entry added to the mobile offenders or to `copyImports.json`.
- No test finds the preview by `.catalogo__vista-previa`, and that rule and the `CatalogMessage` entry in `front-exclude.json` are gone.
- `docs/product/edited-message.md` matches what ships, and `docs/product/catalog.md` no longer contradicts it.
- The pull request says plainly that CI did not check a real phone with the keyboard open, and `ci-ok` is green.

## Out of scope

- Saving or publishing an edit, or keeping it after leaving or reloading.
- Changing prices, Stock, Catalog attributes or the header and footer from the edit.
- Placing the cursor where the seller tapped.
- A notice that the app's text changed under an edit.
- Recording any use of the edit.

## Decisions

- The edit is defined only in `docs/product/edited-message.md`, and `catalog.md` links to it.
  - Reason: the section the request names in `catalog.md` does not exist, and two definitions would drift apart.
- The Catalog term in `CONTEXT.md` does not change and no glossary term is added.
  - Reason: the term defines the app's own text, which the edit does not change.
- The job story covers the computer as well as the phone.
  - Reason: the request asks for both, and the computer keeps every capability while the phone wins any trade.
- What the seller does today stays recorded as assumed, not observed.
  - Reason: nothing in the request or the product knowledge shows anyone has watched it happen.

## Risks

- First tap on Copy, Share and "Back to the original" with a real phone keyboard open is not proven by CI.
- On a real phone the keyboard could cover what is typed or hide the last line; CI does not check it either.
- An edit can go out with an old price if the app's text changed underneath it, because no notice is shown.
- The message text is 16px where the drawings have 13px, a departure the request declares.

## Screens

The screens come from the design stage.

## Slices

### edit-catalog-message

#### Acceptance criteria

- The seller edits today's message on the Catalog screen, and Copy and Share send exactly that text.
- "Back to the original" returns to the app's text in one tap, and leaving through the app with an edit asks first.
- An untouched message is sent as before, and one tap on Copy or Share works with the field focused at phone size.
- The edit is never saved or published, and the screen says so next to Publish while there is an edit.
- The old preview style, its test locators and the not-mounted entry are gone, and the phone walk covers the two new states with no new offender.

#### Risks

- none
