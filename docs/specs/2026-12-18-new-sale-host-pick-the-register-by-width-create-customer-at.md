---
status: draft
---
## Goal

Wire the New sale register into `NewSaleSheetHost` so that, once GH-496 routes it, a seller at a computer can add Products, choose or create the Customer and collect without leaving the sale or losing what they typed. The result must be as complete, as safe and at the same prices as on the phone. The host picks the register at computer width and the phone Sheet below it, and opens Create customer at level 1 over the register. The register is inert while anything covers it. The phone flow does not change, and no seller sees anything until the flip.

## Acceptance criteria

- At computer width the host renders `NewSaleRegister`, and at phone width `NuevaVentaSheet`.
- Both get the same `draft`, `customer`, `reads`, `pricing`, `repricingNote`, `lineRead`, `nameOf`, `onOpenLine`, `onCollect` and `onClose`.
- The register also gets `recentCustomerIds`, `onChosen` and `onCreate` with a prefill.
- No effect reads `useViewport()` to rewrite `over`, the draft or the sheet stack.
- A multi-Product sale (Add, Add, choose a Customer, Collect) shows no `role=dialog` until Collect, then exactly one.
- Collect sends exactly one `POST /api/sales`, whose body equals `saleBodyOf`; Received and Change are never in it.
- A failed save keeps the lines and the chosen method.
- A network failure shows the Offline notice.
- "Owes it" without a Customer sends 0 requests.
- With the Customer types switch on, choosing a Customer who has a Customer type makes the row price, line total and bar total agree in one act, and the Re-pricing note shows.
- With the switch off, nothing re-prices.
- A Gift and a Special price are kept.
- The line detail opens on click; closing it keeps every line and asks nothing.
- Escape with the typeahead list open closes only the list.
- Escape with the list closed and lines present asks "Discard the sale?".
- Close with no lines leaves at once.
- The register's `main` has `inert` while Collect, the line detail, Create customer or the leave question is open, and the dialog is outside it.
- Once that is closed, `inert` is gone and Add works.
- Create customer opens at `SheetLevel` 1 over the register.
- Its guard floor, stale-save token and close step come only from `createEntryOf(over)`, which gives floor 1 for `create`, floor 2 for the phone's `customer` with `creating`, and null otherwise.
- An untouched Create form closes at once on Close, Escape and back.
- A typed Create form asks "Discard the customer?" once and never "Discard the sale?"; either answer keeps the lines.
- A Create save chooses the new Customer, re-prices with the switch on, closes one entry and leaves the register on screen with focus on its Products search field.
- A save after the Create entry closed is ignored and nothing is shown.
- After a plain Close of Create, the Customer typeahead keeps its text and has focus.
- After `flipViewport` with the customer search, search with a typed form, Create untouched or Create typed open: the lines and Customer are unchanged, the same entry is open, one Escape gives that entry's own result, no request is sent and the expected layout is drawn.
- The phone's `onCreate(query: string)` keeps its signature, and its level-2 Create customer and `closeAll()` on save are unchanged.
- The tests that need a width use only `renderWithViewport`/`stubViewport`/`flipViewport` from `web/src/test-viewport.ts`; none stubs `matchMedia` or mocks `useViewport`.
- `NewSaleSheetHost.test/.create/.leave/.note/.refused/.undo` are unedited and green.
- `newSaleRegisterUnrouted.test.ts` is green, and NewSaleRegister stays in `front-exclude.json`.
- `docs/product/new-sale-register.md` records, in Rioplatense Spanish: the register is a page with Close in the "Sale" title row; the pointer line is `linesEmpty`; `SaleBar` and `SaleLineRow` are shared with the phone; the register is inert while covered; open entries survive a resize; and Create's guard floor comes from its entry.
- `docs/product/sale-in-progress.md` has one out-of-scope exception: the register mounts the Products results table, still without a route.
- `ci-ok` is green.

## Out of scope

- Routing the register or removing its front-exclude entries and unrouted guard (the GH-496 flip).
- New drawings or polish for the computer.
- Any change to the phone New sale flow.
- Any notice for a late Create customer save.
- Any new Copy module key or change of wording.

## Decisions

- The job covers a single sale entered at the computer, not only several in a row.
  - Reason: the PM settled in the interview that one sale at a desk is the same job; several in a row is just the common case.
- The goal is parity with the phone, not speed.
  - Reason: BRIEF gives the computer no dedicated polish, and a speed gain from the side-by-side layout is a side effect, not a criterion.
- After a resize with an entry open, that entry takes the form of the new width: the full-screen Sheet below 900 px, the computer's own frame at 900 px or more.
  - Reason: this follows the Sheet definition in the glossary and Phone first, with the content kept.
- After a saved Customer, focus goes to the register's Products search field. After a plain Close of Create, it goes to the Customer typeahead with its text kept.
  - Reason: after a save the next step is adding a line; after a Close the seller is still choosing a Customer.
- A late Create customer save shows nothing.
  - Reason: the sale stays as the seller left it, the Customer can be found in Customer search, and a notice would add text with no value.
- On the computer, Create customer at level 1 reuses the existing Customer form frame, with no new design.
  - Reason: BRIEF keeps the computer's existing designs as they are and gives the computer no dedicated polish.

## Risks

- The visible answers (an entry's form after a resize, focus after a save, the computer frame for Create customer) were not checked against a drawing. If an approved drawing differs, it goes to the owner as a departure.
- Opening Create customer at level 1 must not change the phone's level-2 guard. A shared code path between the two levels could regress the existing `.create` and `.leave` tests.
- The guard on the leave question and on `inert` depends on reading the history depth. A wrong floor could exit New sale, or ask the wrong question.

## Screens

The screens come from the design stage.

## Slices

### new-sale-host-register

#### Acceptance criteria

- At computer width the host renders `NewSaleRegister`, and below it `NuevaVentaSheet`, with the shared props. No effect reads the viewport to rewrite `over`, the draft or the sheet stack.
- Create customer opens at level 1 over the register. Its guard floor, token and close step come only from `createEntryOf(over)`.
- An untouched Create form closes at once. A typed one asks "Discard the customer?" once, never "Discard the sale?", and the lines are always kept.
- A Create save chooses the Customer, re-prices with the switch on, closes one entry, keeps the register on screen and focuses its Products search. A late save is ignored and nothing is shown.
- The register's `main` is `inert` while Collect, the line detail, Create customer or the leave question is open. No `role=dialog` exists until Collect, then exactly one.
- Collect sends exactly one `POST /api/sales`, whose body equals `saleBodyOf`, without Received or Change.
- After `flipViewport` with any of the four entries open, the lines, Customer, typed text and open entry are kept, and no request is sent.
- The phone flow and the six existing host tests are unchanged and green. The unrouted guard stays green.
- The two product docs record the decisions listed in the request.

#### Risks

- phone-level-2-regression
- visible-answers-unchecked-against-drawing
- guard-floor-misread