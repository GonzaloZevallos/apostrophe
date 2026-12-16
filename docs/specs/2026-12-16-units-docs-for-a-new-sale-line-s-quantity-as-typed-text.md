---
status: draft
---
## Goal
Bring the Spanish functional docs in line with how a New sale line takes its quantity today:
- the line keeps its text as typed;
- − and + step through the Unit;
- the reason for an unknown-Unit line shows at once;
- the line detail refuses only after blur or Done.

The readers are the agentic roles that build, test or review New sale, and the owner. They need to trust the docs over the code and never bring back a removed rule. This is documentation only.

## Acceptance criteria
- `docs/product/sale-lines.md` describes:
  - the quantity text kept as typed;
  - − / + stepping in the line's Unit, with − never removing a line;
  - an unknown-Unit line showing its reason in the row at once, with no default Unit;
  - the line detail showing a refusal only after blur or Done.
- `sale-lines.md` states that parsing, refusal and stepping happen only in `saleLines.ts`, and that the refusal text comes only from `lineQuantityOf`.
- `docs/product/sale-in-progress.md`, "Reglas → Líneas", no longer states any of these:
  - a repeated add raising the quantity;
  - whole-unit steps;
  - − removing the line from 1;
  - `typedQuantity`;
  - a 13-digit limit in the draft;
  - `lineEdited` taking `quantityHundredths`.
- `sale-in-progress.md`, "Reglas → Líneas", says that `lineEditOf` and `lineEditChanged` live in `saleLines.ts`, and that the actions are `quantityWritten`, `saveAttempted` and `lineEdited` with `quantityText`.
- No mention of `typedQuantity`, `quantityTyped`, `stepUp`, `stepDown` or `lineQuantityInvalid` remains anywhere in `sale-in-progress.md` as a current rule.
- `docs/product/quantity.md`: the New sale lines of "Planificado: QuantityField" match the code.
- `quantity.md`, "Helpers de un campo de cantidad (front)", documents:
  - the parser's `too_large` kind: more than 13 whole digits, leading zeros stripped;
  - `stepQuantity` giving no step up past it;
  - the order of `quantityRefusal`: decimals, then "Enter a smaller quantity.", then above 0.
- Each of these rules appears once, in its owning doc. `sale-lines.md`, "Tope de 13 dígitos enteros" and the glossary point to it instead of repeating it.
- All the edited prose is in Rioplatense Spanish, with identifiers, glossary terms and screen words in English.
- `docs/architecture/generated/**`, `docs/api/**` and `docs/architecture/decisiones.md` are unchanged.
- The `web` and `vitest` CI jobs pass.

## Out of scope
- Any code, screen or copy change.
- Invariants 2–6 and 8 of the request. They are code checks and are not written into the docs.
- Any new rule or behaviour, and any glossary change.

## Decisions
- The request names `docs/product/sale-line.md`; the edit targets the existing `docs/product/sale-lines.md`.
  - Reason: that is the file of the capability "Líneas de New sale". There is no `sale-line.md`, and creating one would split the capability in two.
- "Helpers de un campo de cantidad (front)" in `quantity.md` is the single place that states `too_large`, the step past it and the order of `quantityRefusal`. "Tope de 13 dígitos enteros" keeps its history and points there.
  - Reason: the interview requires each rule once, in its owning doc, and the request places these rules in "Helpers".
- Invariants 1 and 7 are written as rules of the line in `sale-lines.md`. The other invariants are left out.
  - Reason: the owner chose them as the rules a reader must see. The rest are code checks.

## Risks
`sale-in-progress.md` is long and mentions the old rules outside "Reglas → Líneas". If one is missed, a removed rule survives. Search the whole file for each old identifier.

## Screens
none

## Slices
### docs-new-sale-line-quantity
#### Acceptance criteria
- `sale-lines.md`, `sale-in-progress.md` and `quantity.md` state no dropped rule, and state each current rule once, in its owning doc.
- `sale-in-progress.md` names `lineEditOf` and `lineEditChanged` in `saleLines.ts`, and the actions `quantityWritten`, `saveAttempted` and `lineEdited` with `quantityText`.
- `quantity.md` documents `too_large`, no step up past it, and the order of `quantityRefusal` in "Helpers de un campo de cantidad (front)".
- The generated docs are unchanged, and `web` and `vitest` pass.
#### Risks
- missed-old-rule-mention