"""Nullability for every fixture `tests/contract_shapes.py::assert_matches_fixture`
checks (plan, "Nullability"). Kept out of `web/src/api/fixtures/` on purpose: a
fixture is plain JSON the front's `fetch` fakes also import, so its own type contract
lives here instead, hand-written, never guessed from one example.

Path notation: `a.b` for a nested key, `lines[]` for a plain list's representative
item, `rows[payment]` for the item of a kind-discriminated list carrying that `kind`.

A nullable object or array field is declared with `ShapeOf`, pointing at a fixture
path that shows that object (or array) non-null — never a bare `"object"`/`"array"`,
which would accept any value of that JSON type, `null` included once stripped of its
own shape.

`tests/test_contract_shapes.py::test_every_fixture_routes_nullable_fields_match_openapi`
keeps this mapping equal to each fixture's routes' nullable fields in `app.openapi()`,
so it cannot rot.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Literal

JsonType = Literal["object", "array", "string", "integer", "number", "boolean"]


@dataclass(frozen=True)
class ShapeOf:
    """A nullable field declared as: `null`, or exactly the shape at `path` in the
    fixture named `fixture` (which must show that path non-null)."""

    fixture: str
    path: str


NULLABLE: Mapping[str, Mapping[str, JsonType | ShapeOf]] = {
    "account": {
        "owing_since": "string",
        "age_days": "integer",
        "average_sale": "integer",
        "rows[sale].sale.payment_method": ShapeOf("sale-detail-gift", "payment_method"),
    },
    "analysis": {
        "first_record": "string",
        "month.previous": "string",
        "month.next": "string",
        "month.average_sale": "integer",
        "month.average_margin.percent": "integer",
        "month.shortfall": ShapeOf("analysis", "month.shortfall"),
        "month.withdrawals[].amount": "integer",
        "month.products[].share_percent": "integer",
        "month.products[].margin.percent": "integer",
        "month.gift_cost.amount": "integer",
        "weeks[].gift_cost.amount": "integer",
        "months[].gift_cost.amount": "integer",
        "since_first_record": ShapeOf("analysis", "since_first_record"),
        "since_first_record.shortfall": ShapeOf("analysis", "since_first_record.shortfall"),
        "since_first_record.withdrawals[].amount": "integer",
        "weeks[].average_sale": "integer",
        "weeks[].shortfall": ShapeOf("analysis", "weeks[].shortfall"),
        "weeks[].withdrawals[].amount": "integer",
        "months[].average_sale": "integer",
        "months[].shortfall": ShapeOf("analysis", "months[].shortfall"),
        "months[].withdrawals[].amount": "integer",
        "stock[].sold_out_since": "string",
        "stock[].threshold": "number",
        "stock[].days_left": "integer",
        "month_expenses.categories[].share": "integer",
        "since_first_record_expenses.categories[].share": "integer",
    },
    "analysis-empty": {
        # `analysis-empty.json` is a business with no record at all: every nullable
        # object is `null` there, so the sibling fixture `analysis` shows each non-null.
        "first_record": "string",
        "month.previous": "string",
        "month.next": "string",
        "month.average_sale": "integer",
        "month.average_margin.percent": "integer",
        "month.shortfall": ShapeOf("analysis", "month.shortfall"),
        "month.withdrawals[].amount": "integer",
        "month.products[].share_percent": "integer",
        "month.products[].margin.percent": "integer",
        "month.gift_cost.amount": "integer",
        "weeks[].gift_cost.amount": "integer",
        "months[].gift_cost.amount": "integer",
        "since_first_record": ShapeOf("analysis", "since_first_record"),
        "since_first_record.shortfall": ShapeOf("analysis", "since_first_record.shortfall"),
        "since_first_record.withdrawals[].amount": "integer",
        "weeks[].average_sale": "integer",
        "weeks[].shortfall": ShapeOf("analysis", "weeks[].shortfall"),
        "weeks[].withdrawals[].amount": "integer",
        "months[].average_sale": "integer",
        "months[].shortfall": ShapeOf("analysis", "months[].shortfall"),
        "months[].withdrawals[].amount": "integer",
        "stock[].sold_out_since": "string",
        "stock[].threshold": "number",
        "stock[].days_left": "integer",
        "month_expenses.categories[].share": "integer",
        "since_first_record_expenses.categories[].share": "integer",
    },
    "customer": {
        "phone": "string",
        "phone_display": "string",
        "phone_local": ShapeOf("customer", "phone_local"),
        "customer_type_id": "integer",
        "owing_since": "string",
    },
    "customer-no-phone": {
        # A customer with no phone (ADR-0021): every nullable field is `null` here.
        "phone": "string",
        "phone_display": "string",
        "phone_local": ShapeOf("customer", "phone_local"),
        "customer_type_id": "integer",
        "owing_since": "string",
    },
    "debtors": {
        "debtors[].customer.phone": "string",
        "debtors[].owing_since": "string",
        "debtors[].customer_type_id": "integer",
        "debtors[].still_owing": ShapeOf("debtors", "debtors[].still_owing"),
    },
    "movements": {
        # The fixture is a bare list of `kind`-discriminated items.
        "[entry].total_cost": "integer",
        "[entry].cost_per_gram": "integer",
        "[entry].note": "string",
    },
    "panel": {
        "periods.today.average_sale": "integer",
        "periods.week.average_sale": "integer",
        "periods.month.average_sale": "integer",
        "periods.today.shortfall": ShapeOf("panel", "periods.week.shortfall"),
        "periods.week.shortfall": ShapeOf("panel", "periods.week.shortfall"),
        "periods.month.shortfall": ShapeOf("panel", "periods.week.shortfall"),
        "periods.today.withdrawals[].amount": "integer",
        "periods.week.withdrawals[].amount": "integer",
        "periods.month.withdrawals[].amount": "integer",
        "periods.week.gift_cost.amount": "integer",
        "periods.month.gift_cost.amount": "integer",
        "today.change_percent": "integer",
        "today.last_7_days": ShapeOf("panel", "today.last_7_days"),
        "today.last_7_days[].sales": "integer",
        "today.owed.debtors[].phone": "string",
        "debts.oldest": "string",
        "stock[].sold_out_since": "string",
        "stock[].threshold": "number",
        "stock[].days_left": "integer",
    },
    "payment": {
        "after.owing_since": "string",
    },
    "payment-preview": {
        "after.owing_since": "string",
    },
    "pinnedCatalog": {
        "token_saved_on": "string",
        "publish_blocked_by": "string",
        "own_chat": "string",
        "channel_chat": "string",
        "status": ShapeOf("pinnedCatalog", "status"),
        "status.reason": "string",
        "status.last_published_on": "string",
    },
    "pinnedCatalogStatus": {
        "status": ShapeOf("pinnedCatalogStatus", "status"),
        "status.reason": "string",
        "status.last_published_on": "string",
    },
    "pinnedCatalogTest": {
        "token_saved_on": "string",
        "publish_blocked_by": "string",
        "own_chat": "string",
        "channel_chat": "string",
        # `pinnedCatalogTest.json`'s own `status` is `null`: the sibling fixture
        # `pinnedCatalog` is the one that shows the object non-null.
        "status": ShapeOf("pinnedCatalog", "status"),
        "status.reason": "string",
        "status.last_published_on": "string",
    },
    "sale": {
        "customer": ShapeOf("sale", "customer"),
        "customer.type_name": "string",
        "payment_method": ShapeOf("sale-detail-gift", "payment_method"),
        "payment_state": "string",
        "still_owed": "integer",
        "paid": "integer",
        "note": "string",
        "lines[].customer_type_name": "string",
    },
    "sale-detail": {
        "customer": ShapeOf("sale-detail", "customer"),
        "payment_method": ShapeOf("sale-detail-gift", "payment_method"),
        "payment_state": "string",
        "still_owed": "integer",
        "paid": "integer",
        "note": "string",
        "lines[].cost.costed": "integer",
        "lines[].customer_type_name": "string",
        "bill": ShapeOf("sale-detail", "bill"),
        "bill.lines[].rule": "string",
        "bill.lines[].unit_price": "integer",
        "bill.payment.still_owed": "integer",
        "bill.payment.paid": "integer",
        "bill.balance": "integer",
        "void_effect.on_the_spot": ShapeOf("sale-detail-gift", "void_effect.on_the_spot"),
        "void_effect.balance_after": ShapeOf("sale-detail", "void_effect.balance_after"),
    },
    "sale-detail-gift": {
        "payment_method": ShapeOf("sale-detail-gift", "payment_method"),
        # `sale-detail-gift.json`'s own `customer` is `null`: the sibling fixture
        # `sale-detail` is the one that shows the object non-null.
        "customer": ShapeOf("sale-detail", "customer"),
        "payment_state": "string",
        "still_owed": "integer",
        "paid": "integer",
        "note": "string",
        "lines[].cost.costed": "integer",
        "lines[].customer_type_name": "string",
        "bill": ShapeOf("sale-detail", "bill"),
        "bill.lines[].rule": "string",
        "bill.lines[].unit_price": "integer",
        "bill.payment.still_owed": "integer",
        "bill.payment.paid": "integer",
        "bill.balance": "integer",
        "void_effect.on_the_spot": ShapeOf("sale-detail-gift", "void_effect.on_the_spot"),
        "void_effect.balance_after": ShapeOf("sale-detail", "void_effect.balance_after"),
    },
    "withdrawal": {
        "note": "string",
    },
}
