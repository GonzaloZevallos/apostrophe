---
status: draft
---
## Goal

Fill the Sales group of `GET /api/search`. A seller can find a past Sale by typing its Sale number or part of its Customer's name, and open the right one without scrolling the Sales list or going through the Customer's account. It is API-only, for the computer's global search box that a later part draws.

## Acceptance criteria

- A query that sets a Sale number matches `number` exactly: `12` returns Sale #12 and never #112.
- Any other query matches Sales whose Customer's name matches through `name_matches`. It never matches the Customer's Phone number and never the Note.
- A Sale without a customer is returned only by its number.
- The ids of matching Customers are bound in chunks of at most 500. Each chunk filters on the session business_id with `ORDER BY sold_on DESC, number DESC LIMIT 5`.
- The use case merges the chunks, sorts by (sold_on desc, number desc) whatever order the adapter returned, and keeps 5. With 501 matching Customers whose newest Sale belongs to the 501st, that Sale comes first.
- Each result is `{id, number, date, customer: {id, name} | null, total}`. `total` is `Decimal(view.sale.total)`, read through `SaleViews.views_of(ids)` with the same statements and money factor as the Sales list. It is never summed again and is correct at Money scale 0 and 2.
- `SaleViews.views_of(ids)` is added to the port in `app/sales/application/ports.py` and to `SqlSales`, over the existing `_views(sale_ids=...)`. It is called only for the 5 winners.
- A 10-digit query returns 200 with an empty `sales` list and no error.
- A short query (trimmed length 0 or 1, "#" alone, folded to empty, or over 200 characters) returns three empty lists before any search port is called.
- The isolation sweep is extended: the other Business has a Sale with the same number and a lookalike customer with a Sale. Searching by name and by number returns only the session Business's Sales.
- Names are matched only through `name_matches`, and groups are ordered only through `search_order_key`. No second folding rule exists.
- The adapter `app/search/adapters/sql_sale_search.py` is wired in the router, and the result schema is in `adapters/schemas.py`.
- No generated doc (`docs/api/**`, `docs/architecture/generated/**`, `decisiones.md`) and no `web/src/api/contract.json` is edited.
- Tests in `tests/search/test_search_api.py` cover every case above. Full pytest, mypy --strict and ruff are green.

## Out of scope

- Any screen, the visible search box and Ctrl K.
- The front client `search(q)`.
- Searching Sales by the Customer's Phone number or by Note.
- Payment state or Balance in a Sale result.
- A phone version of the search.

## Decisions

- The Sales group matches the Customer's name only, never the phone digits, unlike the Customers group.
  - Reason: in the interview the Phone number was left out of this job on purpose, because a seller recognises a Customer by name. The previous capability text said "with the Customers rule", which would have brought the phone in.
- A digits-only query too long to be a Sale number returns no Sales and does not fall back to name matching.
  - Reason: a query that reads as a number is matched by number only, and an impossible number must not turn into an error or into noise.
- The total travels in currency units as a decimal, and formatting it with the Business's Money format is left to the screen part.
  - Reason: ADR-0058 fixes how money crosses the wire, and this part draws no screen.

## Risks

Binding a 10-digit number against the `number` column could overflow or raise. The query parsing must reject it before SQL.
If the Sales group reused `Customer.matches` instead of `name_matches`, phone digits would leak into Sale results.
If `views_of` drifted from the Sales list's money factor, the total would disagree with the list at Money scale 2.

## Screens

none

## Slices

### search-sales-group

#### Acceptance criteria

- `GET /api/search` returns the Sales group: exact match by Sale number, match by Customer name through `name_matches` only, Sales without a customer found by number only.
- Results are ordered by (sold_on desc, number desc), capped at 5 across chunks of at most 500 customer ids, and read through `SaleViews.views_of` with `total` equal to the Sales list's figure at Money scale 0 and 2.
- A 10-digit query gives no Sales and no error. Short queries call no search port.
- The isolation sweep shows no Sale from another Business, by name or by number.
- Full pytest, mypy --strict and ruff are green. No generated doc or `contract.json` is edited.

#### Risks

- sale-number-overflow
- phone-match-leak
- money-factor-drift
