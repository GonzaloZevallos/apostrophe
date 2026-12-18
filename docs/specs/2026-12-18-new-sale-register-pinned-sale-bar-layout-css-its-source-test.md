---
status: draft
---
## Goal

In the New sale register, the computer layout of New sale, the total and Collect stay pinned at the bottom of the right panel. They are always in view however long the sale gets, as the owner decided on 2026-12-16 from the drawing NuevaVentaCompu.dc.html. The Products search stays in view while the table scrolls, and the page itself never scrolls. This serves the seller who, at the computer, records an order that arrived by chat in under a minute without pricing from memory. The task also aligns the glossary entries Sale in progress and New sale register, and docs/product/new-sale-register.md. The register stays unrouted.

## Acceptance criteria

- NewSaleRegister.css uses design tokens only and never 100vh.
- .pantalla.nv-register declares box-sizing: border-box, height: 100dvh and overflow: clip.
- .disposicion .pantalla.nv-register declares box-sizing: border-box, height: calc(100dvh - var(--inset-arriba)), min-height: 0, padding: 0 and overflow: clip.
- .pantalla.nv-register > .cuerpo resets gap and padding and is a two-column grid with min-height: 0 and overflow: clip.
- .nv-register__panel is a flex column with min-height: 0, and its head and .nv-register__bar do not shrink.
- Only .nv-register__scroll and .nv-register__products declare overflow-y: auto, min-height: 0 and overscroll-behavior: contain.
- .nv-register .prt__label is sticky at top 0, on the surface token, with min-height: var(--nv-register-search-block).
- .nv-register__products declares scroll-padding-top: var(--nv-register-search-block).
- --nv-register-search-block is defined only from existing tokens.
- NewSaleRegister.css.test.ts reads the raw CSS and asserts both frame selectors exactly as written, each with box-sizing.
- NewSaleRegister.css.test.ts asserts 100dvh is present and 100vh is absent.
- NewSaleRegister.css.test.ts asserts overflow: clip on the frame and on .cuerpo.
- NewSaleRegister.css.test.ts asserts overflow-y: auto only on the two scrollers.
- NewSaleRegister.css.test.ts asserts min-height: 0 on .cuerpo, the panel and the scrollers.
- NewSaleRegister.css.test.ts asserts --nv-register-search-block is declared and used by both scroll-padding-top and the label's min-height.
- CONTEXT.md entries Sale in progress and New sale register both carry the same sentence on Add and Enter raising a line in the register, with only what differs edited.
- docs/product/new-sale-register.md is edited in place, never recreated.
- That doc says that after Enter or Add the table clears its search text and focus stays in the field.
- That doc has no date-repricing sentence.
- That doc says Collect is offered only through saleBarState.
- That doc carries the layout and height contract.
- That doc records the panel-shape departure the owner accepted.
- That doc states the requirements on the routing task.
- NewSaleRegister stays in web/scripts/docs/front-exclude.json and newSaleRegisterUnrouted.test.ts passes.
- vitest, tsc and oxlint pass with nothing silenced, and ci-ok is green.
- No generated doc is touched.

## Out of scope

- Mounting or routing the register, and its e2e check.
- Any change to prices, totals, notices, refusals or copy.
- The phone flow.
- Changing the panel's shape.
- Scrolling to a line just added.
- Generated docs.

## Decisions

- The panel keeps its built shape, a 24rem box with a full border and --radio-campo, and only pins its bar.
  - Reason: The human accepted Departure #1 from the drawing on 2026-12-18 (flagged). The register has no route, so the shape is decided when it is mounted.
- Short windows get no special case: the page never scrolls at any height and the lines area gives way first.
  - Reason: The computer gets no dedicated polish (Phone first), and 1280x600 is the smallest height the routing task's e2e check covers.
- Adding a line to a long sale does not scroll the lines area to it.
  - Reason: The pinned total already shows the sale changed, and the register is a stateless component. The doc leaves the scroll as an open point for the routing task.
- The doc says Collect comes only from saleBarState and does not list the hidden cases.
  - Reason: saleBarState is the single source, and a second list would drift from it.

## Risks

The frame selectors could lose to the shell's own rules if their specificity is not higher, which would let the page scroll.
Without a route, nothing renders the layout in this task. The source test checks the declarations, and only the routing task's e2e check proves them in a browser.

## Screens

The screens come from the design stage.

## Slices

### pinned-sale-bar-layout

#### Acceptance criteria

- NewSaleRegister.css styles the frame, .cuerpo, the panel, the two scrollers, the sticky search label and --nv-register-search-block as the request writes, with design tokens only and never 100vh.
- NewSaleRegister.css.test.ts asserts the frame selectors with box-sizing, 100dvh without 100vh, overflow: clip on the frame and .cuerpo, overflow-y: auto only on the scrollers, min-height: 0 where required, and the search-block variable used by scroll-padding-top and the label's min-height.
- CONTEXT.md entries Sale in progress and New sale register, and docs/product/new-sale-register.md, carry the requested wording.
- The Not-routed guard passes, and vitest, tsc, oxlint and ci-ok are green with nothing silenced.

#### Risks

- selector-specificity-vs-shell
- layout-unverified-until-routed
