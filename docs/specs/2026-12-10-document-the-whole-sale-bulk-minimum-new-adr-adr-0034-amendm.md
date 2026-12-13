---
status: draft
---
## Goal

Document in Spanish the whole-Sale Bulk minimum that GH-1331 shipped on the owner's decision of 2026-12-08. The Bulk basis adds up the lines that can take a Bulk price, and each line takes its own Product's Bulk price when that sum reaches its own Product's Bulk minimum. The audience is anyone reading the product docs and ADRs, so that nobody takes the shipped behaviour for a bug or "fixes" it back to the per-line rule. This serves the seller's job of charging the volume price a customer earned without working it out from memory or splitting the Sale. This change touches only documentation.

## Acceptance criteria

- `docs/adr/20261208-the-bulk-minimum-is-reached-by-the-whole-sale.md` exists with status accepted, written in Spanish. It records:
  - the rule: which lines count, that lines of the same Product and Customer-type lines count, each line against its own Product's minimum, and the unchanged precedence;
  - the owner's decision of 2026-12-08 as context;
  - that recorded Sales are never recalculated and that there is no migration;
  - that it amends ADR-0034's "the line reaches the bulk minimum";
  - the #390 limit, naming `bulk_basis` (domain) and `bulkBasis` (front) as the only places to key by Unit.
- ADR-0034 has a `## Amendment (GH-1327)` section pointing to the new ADR, its status is not superseded, and its summary is unchanged.
- In `docs/product/sales.md`, the `## Jobs` entry for this job carries the settled story text, and there is exactly one entry for that job.
- `docs/product/sales.md` has a one-line note of the #390 limit under the Bulk basis in "Cotización".
- `docs/product/sales.md` no longer attributes the `NuevaVentaProductos` alignment to "parte 2 de GH-1329". Both mentions say that the list keeps the per-line basis, that no route mounts it, and that lining it up is left to a later part.
- In `docs/product/sales.md`, "El ADR de la regla es de #1332" is replaced by a link to the new ADR.
- No line in `sales.md`, `pricing-settings.md` or `CONTEXT.md` states as a current rule that the Bulk minimum is measured per line. The only exceptions are historical "Antes de…" sentences, criterion 73's comparison, the factual sentence about the unmounted `NuevaVentaProductos`, and "la cotización es por línea" in the drawing bullet.
- The precedence order (gift, then Special price, then the lowest of type, bulk and list) is still stated in `sales.md`. So are a type-bulk tie stored as the type and list with the switch off.
- `docs/product/pricing-settings.md` criterion 2 cites the new ADR as amending ADR-0034's minimum clause.
- The diff touches no code, no test, `decisiones.md`, `docs/architecture/generated/**` or `docs/api/**`.

## Out of scope

- Any code, test or screen change, including lining up `NuevaVentaProductos` / `productRows`.
- Recalculating or migrating recorded Sales.
- Supporting a Business that mixes Units (#390).
- Glossary changes: **Bulk minimum**, **Sale line**, **Bulk price** and **Bulk basis** already carry the whole-Sale wording.

## Decisions

- Part 1 already added this job story to `sales.md`. The story's settled text replaces that entry instead of being added a second time.
  - Reason: one job must appear once in a capability file, and the interview settled the wording.
- The "~668 checklist item" is dropped, and the PRD's line references become a check that each spot already reads as the whole-Sale rule.
  - Reason: part 1 already rewrote those spots, and `sales.md` has no checklist, so editing by stale line numbers would duplicate or misplace text.
- The two mentions that give `NuevaVentaProductos` to "parte 2 de GH-1329" are rewritten to leave it to a later part.
  - Reason: this part 2 changes no code, so keeping the attribution would state something false.
- The PM consolidates `pricing-settings.md` in the verdict, and the build writes the `sales.md` edits and the ADRs.
  - Reason: the `sales.md` edits are a few surgical spots in a very large file, and the ADRs are not product definitions.

## Risks

- `sales.md` already carries most of the rule, so careless edits could duplicate paragraphs or contradict part 1's text.

## Screens

none

## Slices

### document-whole-sale-bulk-minimum

#### Acceptance criteria

- The new ADR exists, is accepted and records the rule, the 2026-12-08 decision, no recalculation, no migration, the amendment of ADR-0034 and the #390 limit with `bulk_basis` and `bulkBasis`.
- ADR-0034 has `## Amendment (GH-1327)` pointing to the new ADR, and its status and summary are unchanged.
- `sales.md` has a single entry for this job with the settled text, the #390 note, no "parte 2 de GH-1329" attribution for `NuevaVentaProductos`, and the link to the new ADR in "Fuera de alcance".
- No line in `sales.md`, `pricing-settings.md` or `CONTEXT.md` states as a current rule that the minimum is measured per line, except for the listed exceptions.
- No code, test, `decisiones.md`, `docs/architecture/generated/**` or `docs/api/**` is changed.

#### Risks

- duplicated-rule-text