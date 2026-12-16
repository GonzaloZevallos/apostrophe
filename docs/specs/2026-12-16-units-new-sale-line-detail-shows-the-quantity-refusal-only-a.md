---
status: draft
---
## Goal

In the New sale line detail (`LineDetailSheet`), the quantity refusal shows only after the seller leaves the field or taps Done. Seen from the seller:
- A half-written number such as "0," never interrupts them.
- Done is always enabled.
- A quantity the Product's Unit does not admit is never applied.

The task also deletes the unused `SALES_TEXT.lineQuantityInvalid` and replaces guard rule 6, adding `formatQuantityFigure` to rule 7. It serves the seller building a Sale on the phone. No route mounts the Sheet until GH-496.

## Acceptance criteria

- The quantity refusal (`FieldRefusal` under "Quantity", with `aria-invalid` and `aria-describedby`) renders only while a local `quantityTouched` flag is set.
- The flag is set on the field's `onBlur` and by Done, and cleared by every `onChange` of the field.
- After a blur, typing "0," then "5" shows no refusal, and Done applies it.
- Emptying the field and leaving it shows "Enter a quantity above 0.".
- Done is always enabled.
- With any refusal, Done sets the flag, applies nothing, does not call `onDone` and keeps the Sheet open.
- Without a refusal, Done applies the edit, or settles with null when nothing changed.
- A line whose Product is gone (Unit null) refuses 1 after Done, keeps the Sheet open and offers Remove line.
- With a refused Special price, Done keeps the Sheet open and `onDone` is not called. The Special price refusal still shows live.
- Close and Remove line are each wrapped in a span with class `linea-detalle__salida`. The span has `display: contents`, in the sheet's existing CSS, and an `onPointerDownCapture` that sets a `leaving` ref.
- `onBlur` skips the flag while `leaving` is true. `leaving` is reset on the field's `onChange` and `onFocus`, in settle, and in Done.
- A `userEvent.pointer` press on Remove line, a blur, then the release: no refusal renders, and `onRemove` is called once.
- A press on Remove line, a move off it, a refocus of the field and a blur: the refusal shows.
- `SALES_TEXT.lineQuantityInvalid`, its help-list entry in `copy/sales.ts` and its line in `web/src/copy/en.baseline.json` are deleted. No non-docs file refers to it.
- Refusal text comes only from `lineQuantityOf`. No sentence is added or changed.
- Guard rule 6 is replaced. After `withoutComments`, `sales/saleDraft.ts` has no module specifier ending in `/format/quantity`, `/copy/readers`, `/copy/readers/<x>` or `/domain/units`, in an import, an `import type` or an `export … from`.
- Rule 6 has three offender cases, one per form:
  - an import of `formatQuantityFigure` from `'../format/quantity'`;
  - an `import type` of `Unit` from `'../domain/units'`;
  - an export of `quantityRefusal` from `'../copy/readers/quantityRefusal'`.
- Rule 6's clean case is the real `saleDraft` source.
- Guard rule 7 also allows `formatQuantityFigure` only in `sales/saleLines.ts`, with `src/test/` exempt. Its offender case is a `useNewSalePricing.ts` source that names it.
- `Boton.tsx`, `NuevaVenta.tsx`, `pricing.ts` and the `web/src/mobile-standard/offenders` files do not change, and nothing is added to the Navigation.
- The "Quantity" and "Remove line" labels and the Close discard confirmation are unchanged.
- The web and vitest CI jobs pass (`ci-ok`).

## Out of scope

- Mounting the New sale Sheet on a route (GH-496).
- The first reader of `quantityChecked` and calls to `attemptSave` (GH-496).
- The line-detail title in `NewSaleSheetHost.tsx`.
- Bringing `sale-in-progress.md` into line.
- Any Enter-key or focus behaviour in the line detail.
- Changes to the discard flow.
- Making the Special price refusal wait for a blur.

## Decisions

- A line whose Product is gone opens quiet. Its refusal appears only after a blur or Done.
  - Reason: one rule for every refusal is simpler to learn, and Remove line is always on screen, so the seller is never stuck.
- Focus is not moved after a refused Done.
  - Reason: refocusing would reopen the phone keyboard over the Sheet, and `aria-describedby` already announces the refusal.
- The keyboard's Enter or Go key gets no new behaviour.
  - Reason: it is a new visible interaction that no drawing approves. If wanted, it is proposed with GH-496.
- Each opening of the line detail starts with no refusal showing.
  - Reason: the Sale in progress lives only in memory, and `complete` stays null while any line is refused, so an invalid quantity can never be saved.
- The timing of the refusal and the always-enabled Done are recorded as unverified against a drawing, not raised as a departure now.
  - Reason: the line detail has no approved drawing yet. The owner sees this behaviour when approving it before GH-496, and any difference then goes to the owner.

## Risks

- jsdom pointer and blur ordering may differ from real phone browsers. The `leaving` ref could then fail to stop a flash on a real device, and only GH-496's mounting will show it.
- If the `display: contents` wrapper meets a CSS rule that targets direct children of the sheet footer, the layout of Close or Remove line could shift.

## Screens

The line detail's screens come from the design stage. It has no approved drawing yet, and its approval is owed to the owner before GH-496 mounts it.

## Slices

### line-detail-refusal-on-leave

#### Acceptance criteria

- The quantity refusal renders only while `quantityTouched` is set. The flag is set on blur and by Done, and cleared by every field change.
- Done is always enabled. With any refusal it applies nothing, does not call `onDone` and keeps the Sheet open.
- A press on Close or Remove line never flashes the refusal (the `leaving` ref and the `linea-detalle__salida` spans), and `Boton` does not change.
- `SALES_TEXT.lineQuantityInvalid` is gone from every non-docs file.
- Guard rule 6 (the `saleDraft.ts` import ban) and rule 7 (`formatQuantityFigure` only in `saleLines.ts`) pass with their offender and clean cases.
- The six listed `LineDetailSheet.test.tsx` cases pass, and the web and vitest CI jobs are green.

#### Risks

- pointer-blur-ordering
- display-contents-layout
