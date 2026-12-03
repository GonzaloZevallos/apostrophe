---
status: draft
---
## Goal

Each row of the Sales list API (`SaleOut`, returned by `GET /api/sales`, `POST /api/sales` and `PUT /api/sales/{id}/customer`) gets `customer.type_name`: the current name of the Customer's Customer type, shown only while the Customer types switch is on. This is the data behind the seller's job of seeing each buyer's type while scanning recent Sales, without opening each Sale. No screen changes; a later part draws it.

## Acceptance criteria

- `SaleView` gains `customer_type_name: str | None` (never `SaleViewCustomer`). `SqlSales._views` adds one outer join to `CustomerTypeRow` on `customer_type_id` and the session's `business_id`, and never reads `PricingSettings`.
- `customer_type_name_shown(view, settings)` in `app/sales/application/view_sales.py` returns the name only when `settings.is_vip_customers` is on and the sale has a customer. It is the only place the switch is applied.
- `ListedSale` has a required `customer_type_name: str | None` with no default, set by `listed_sale(view, owed, settings)` through that function. `list_sales` and `read_sale` each call `pricing_settings.current()` once, unconditionally.
- `get_sale_detail` no longer calls `listed_sale`. It shares a private `_payment_facts(view, owed)` with `listed_sale` and needs no settings.
- The router adds `PricingSettingsDep` using the existing `get_pricing_settings` and passes it to GET /api/sales, POST /api/sales and PUT /api/sales/{id}/customer through `_sale_out`. `_out` stays the only builder of a `SaleOut`.
- `SaleListCustomerOut(SaleCustomerOut)` adds `type_name: str | None` and is used only by `SaleOut.customer`. `SaleDetailOut` keeps `SaleCustomerOut` with no `type_name` key. `vip` is unchanged.
- `type_name` is null with Customer types off, and in the same test `vip` is unchanged for a customer of the VIP type.
- `type_name` is null for a sale with no customer and for a customer with no type.
- With the switch on, `type_name` shows the type's name. A type renamed through its route shows its new name. `PUT /customer` shows the newly assigned customer's type.
- `GET /api/sales/{id}` has no `type_name` key.
- The `POST /api/sales` and `PUT /api/sales/{id}/customer` bodies equal the matching list row field by field.
- Isolation: with a customer of the first business pointed through the engine at a type of the second business, `type_name` is null.
- `tests/sales/test_list_cost.py` pins `PINNED_STATEMENTS` at 10 and `PINNED_STATEMENTS_NO_CUSTOMER` at 7, its comment adds "the pricing settings (1)", and the 30-versus-300 equality and the plan check stay.
- `web/src/api/fixtures/sale.json` carries `customer.type_name`, the detail fixtures do not, `tests/contract_nullable.py` declares it nullable, and `web/src/api/sales.ts` requires `type_name: string | null` on the list customer type only. `saleWith.ts`, `statesSales.ts` and the inline fakes the type-check flags are updated.
- No WalkState, offender entry, front-exclude change or edit to `docs/api/**`.
- pytest, mypy --strict, ruff, the web type-check, oxlint and vitest pass with nothing silenced.

## Out of scope

- Showing the type on any screen, with its wording and placement.
- `type_name` in the Sale detail, the Sale bill, Home or a customer's account.
- Changing `vip` or the Pricing rule's frozen copy of the type name on a Sale line.
- Filtering or sorting Sales by type, or storing the name on the sale.

## Decisions

- With the switch off, `type_name` is sent as null, not left out of the response.
  - Reason: the glossary keeps membership stored but neither shown nor applied while Customer types is off. A key that is always there, nullable, keeps the contract stable for the part that draws it.
- `POST /api/sales` and `PUT /api/sales/{id}/customer` carry `type_name` too.
  - Reason: their responses are list rows. They must equal the `GET /api/sales` row field by field so the list never disagrees with what saving returned.
- The Sale detail gets no `type_name`.
  - Reason: the job is about scanning the list, and the detail already shows the frozen type name a line was priced with. That frozen name answers a different question.

## Risks

The pinned statement counts change (9 to 10, and 6 to 7 with no customers). The join must not change the query plan or add a statement per row.
If the join to the type table is not scoped to the business, another business's type name could leak. The engine-built isolation test guards this.
Front fixtures and inline fakes can drift from the contract when the required field is added. The web type-check and the contract-shape checks catch it.

## Screens

none

## Slices

### sales-list-row-customer-type-name

#### Acceptance criteria

- The Sales list row, and the responses of `POST /api/sales` and `PUT /api/sales/{id}/customer`, carry `customer.type_name`: the current name, shown only with Customer types on. It is null with no customer or no type, never from another business, and not present in the Sale detail.
- The switch is applied only in `customer_type_name_shown`, and the SQL adapter never reads Pricing settings.
- `tests/sales/test_sale_list_type_name.py` passes. `tests/sales/test_list_cost.py` pins 10 and 7 statements with the 30-versus-300 equality and the plan check kept.
- The contract fixtures, `tests/contract_nullable.py` and `web/src/api/sales.ts` declare `type_name` as nullable on the list customer only. pytest, mypy --strict, ruff, the web type-check, oxlint and vitest pass with nothing silenced.

#### Risks

- statement-count-pin
- cross-business-join-leak
- front-fixture-drift