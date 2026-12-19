---
status: draft
---
## Goal

Remove the summed sold and gifted quantities from the `/panel` and `/analysis` responses. After this change, any client (a screen, a script, the agentic system) can only read quantities per Unit, so no client can show or compute a figure that adds grams to units or liters. This is the contract step of GH-1581, part 3 of GH-1670. Home and Analysis already read the per-Unit lists, so the seller sees no change.

## Acceptance criteria

- `/panel` responses carry neither `quantity_sold` nor `quantity_gifted` in `periods.today`, `periods.week` or `periods.month`. Today no longer has its own `quantity_gifted`.
- `/analysis` responses carry neither `quantity_sold` nor `quantity_gifted` in the month header, `weeks[*]` or `months[*]`, and no `quantity` in `weeks[*]` or `months[*]`.
- Every `month.products[*]` row still carries `quantity_sold`, `quantity_gifted` and `unit`.
- Stock rows keep their `quantity`.
- `quantity_sold_by_unit` and `product_units` are still served.
- The domain scalars stay in place, unread.
- `tests/results/removed_figure_keys.py` is one helper that names each container (`periods.today`, `periods.week`, `periods.month`, the analysis month header, `weeks[*]`, `months[*]`). For each container it asserts the absence of the removed keys, and it asserts that `month.products[*]` keeps its keys. It uses no recursive scan.
- `test_panel_router.py` and `test_analysis_api.py` call the helper on a response that has data in every container.
- Their remaining reads of the removed keys move to `quantity_sold_by_unit` or are dropped.
- `tests/test_business_isolation.py` compares per-Unit lists instead of the removed keys.
- `PanelPeriodBase` no longer declares `quantity_sold`.
- `PanelTodayPeriod` is deleted, and the Today view is `WithView<PanelPeriodBase>`.
- `periodView` builds the view with an explicit pick of the fields it needs, without `...rest`.
- No file under `web/` keeps a removed key alive with a cast, an optional field, an underscore binding or a lint-disable.
- `web/src/api/panelShape.test.ts` asserts that the fixture's `periods.today` has no `quantity_gifted`.
- The OpenAPI snapshot, `tests/results/pins/panel.json` and `analysis.json` are regenerated.
- `web/src/api/fixtures/panel.json`, `analysis.json` and `analysis-empty.json` lose only the removed keys, with no other value change, and `fixtureContract.test.ts` passes.
- A final grep of `app/`, `web/src`, `web/e2e`, `scripts/` and `tests/` finds no wire read of a removed key.
- Any reader the grep finds is migrated to the per-Unit lists, never restored. The PR lists what the grep found.
- `docs/product/design-system/muestra.md` is unchanged.
- Home and Analysis render the same text as before on phone and computer, and their existing tests pass without literal changes.
- The PR body carries the `Breaking-API:` line.
- The change does not commit `docs/api/**`, `docs/architecture/generated/**`, `docs/architecture/decisiones.md` or `docs/product/sold-quantity.md`.
- CI is ci-ok.

## Out of scope

- Removing the domain scalars behind the removed keys (GH-1581).
- Any change to what Home or Analysis show, including labels, figures and empty states.
- Changes to Product rows, stock rows, `quantity_sold_by_unit` or `product_units`.
- A deprecation period or a versioned endpoint.
- Rewriting the stale paragraphs of `docs/product/results.md`. That belongs to the GH-1670 / GH-1581 docs pass.

## Decisions

- The removed keys get no deprecation period; they are removed in one step.
  - Reason: the only motive is making the wrong read impossible, and the only client is the web app, which this part migrates.
- Only this part of GH-1670 carries the `Breaking-API:` line.
  - Reason: ADR-0066 declares a deliberate break in the PR body, and this is the only part that changes the OpenAPI spec.
- The PRD assumes there are no consumers outside the repository.
  - Reason: the app runs locally over the home network with no public API, and the Telegram Catalog does not read these keys.
- The muestra capture script stays in the final grep, and `muestra.md` must not change in this part.
  - Reason: part 1 already moved the script to the per-Unit lists, so any diff would show a regression.
- Any e2e reader found by the grep is migrated, never satisfied by restoring a key.
  - Reason: owner rule D-69509906.

## Risks

- `docs/product/results.md` still says Today keeps `quantity_gifted` and that the summed fields stay the same. `sold-quantity.md` now overrides those statements, and the docs pass of GH-1670 / GH-1581 rewrites `results.md`.
- A helper run on a response with empty week, month or Product lists would pass without checking anything. The tests must seed data in every container.
- Server, snapshot, pins and web fixtures must change together, or the Gate goes red.

## Screens

none

## Slices

### stop-serving-summed-quantities

#### Acceptance criteria

- `/panel` and `/analysis` no longer serve `quantity_sold` or `quantity_gifted` in any period, the month header, week rows or month rows, and serve no `quantity` in week or month rows. This is checked by the named-container helper, without a recursive scan.
- `month.products[*]` keeps `quantity_sold`, `quantity_gifted` and `unit`. Stock rows keep `quantity`.
- `web/src/api/panel.ts` builds the Panel view with an explicit pick, deletes `PanelTodayPeriod`, and keeps no removed key alive by any means.
- The OpenAPI snapshot, the pins and the web fixtures are updated with only the removed keys dropped, and ci-ok is green.
- The final grep finds no remaining wire read, `muestra.md` is unchanged, and the PR carries the `Breaking-API:` line.

#### Risks

- empty-containers-hide-absence
- stale-results-doc
