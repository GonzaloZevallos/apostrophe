---
status: draft
---
## Goal

A seller whose Customers read a different language from the one used in the app can choose, in Settings → Catalog message, whether the app writes the Catalog in English or Spanish. One choice and one "Save the message" are enough for the Catalog they see, copy, share, test, publish or have pinned to carry the app's own text in that language. The backend already stores and applies the value; this task delivers the missing control and its section in the Settings document.

## Acceptance criteria

- Settings → Catalog message shows a choice labelled `Catalog language`, above the header and footer fields, with `English` and `Spanish`; the visible label and the group's accessible name come from the same copy key.
- With `spanish` stored, the screen opens with `Spanish` selected; with `english` returned by the API, it opens with `English` selected.
- Saving Spanish without touching the texts and reopening shows `Spanish`; switching to `English`, saving and reopening shows `English`.
- "Save the message" sends one request with exactly the header, the footer and the language, shows the existing "Catalog saved" toast, and the form's saved state becomes the answer of that request.
- Changing only the language and leaving asks the form's existing question; going back to the saved option with the texts unchanged leaves without asking.
- Changing the choice clears the previous toast or error.
- A refused or offline save keeps the selected option and both texts.
- While the stored value is loading, or after a failed read, no language option is shown, and a failed read shows the existing error or offline message; the front has no default language of its own.
- The Onboarding catalog step shows no choice, looks unchanged and sends a body with no `catalog_language` key.
- Spanish is not added to the app's own language choice, and no file under `app/` changes.
- Each option is at least `var(--alto-tocable)` tall, and the track and the pressed state are visibly distinct from their background in light and dark.
- Every new CSS rule is scoped to `.campo--segmented`; the base `.selector-pago` rules and the existing pressed groups do not change.
- The screen passes the Visual bar of `DESIGN_STANDARDS.md` at 320, 390, 1024, 1280 and 1440 px, in light and dark, and no Mobile check offender list grows.
- `docs/product/settings.md` describes the choice, its shared save and the unsaved-changes question, and links to `catalog-language.md`.

## Out of scope

- The backend and the Catalog layouts, including what the Spanish layout leaves out, such as Aroma and the Product description.
- Languages other than English and Spanish, and making Spanish a language of the app.
- Translating or rewriting the header, the footer, Product names or anything else the seller typed.
- The glossary and the product documents other than `docs/product/settings.md`, which part 2 of GH-2318 updates.
- The `ConfiguracionMensaje.webp` image, which the workflow on master regenerates.
- The look of Currency and decimals.

## Decisions

- The choice governs only the text the app writes; a header or footer in another language is edited by the seller in the same form and goes in the same save.
  - Reason: those texts are the seller's own data, and the app never translates them.
- `docs/product/catalog-language.md` and the glossary keep saying that no screen offers the choice until part 2 of GH-2318.
  - Reason: the request leaves those documents to a later part, so the temporary mismatch is expected and is not a defect of this task.
- That sellers rewrite the Catalog by hand or send it in mixed languages today is recorded as an assumption.
  - Reason: nobody has observed it, and it does not change the scope.

## Risks

- Until part 2 of GH-2318 is delivered, the glossary and `docs/product/catalog-language.md` contradict the app by saying that no screen offers the choice.
- `ConfiguracionMensaje.webp` shows the screen without the choice until the workflow on master regenerates it.

## Screens

The task touches the UI. The screens come from the design stage; the owner decided that the choice goes on the existing Catalog message screen, with no new drawing.

## Slices

### catalog-language-choice

#### Acceptance criteria

- A seller chooses English or Spanish in Settings → Catalog message, saves it together with the header and footer, finds it selected on reopening and can switch it back.
- Unsaved language changes ask before leaving, a failed save keeps them, and no language is shown before it has been read.
- The Onboarding catalog step shows no choice and sends no language.
- The options meet the touch height and are visible, pressed included, in light and dark, with no Mobile check offender list growing.
- `docs/product/settings.md` describes the choice and links to `catalog-language.md`.

#### Risks

- none