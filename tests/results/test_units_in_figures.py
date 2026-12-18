"""`GET /panel` and `GET /analysis` carry `quantity_sold_by_unit` in every period figure,
`product_units` at the top and `unit` on every Product row (GH-1590 part 1, additive).
Seams: `GET /panel` and `GET /analysis` over `TestClient`, through `client` and `clock`,
so each case runs at both money scales.

The Unit of a Product is set with `PATCH /api/products/{id}` while it has no history.
The clock stands on Wednesday 2026-10-21, so the current Week is 2026-10-19..25 and the
current Month is 2026-10.

`product_units` ids: `/panel` covers the listed (not archived) stock rows plus the Products
drawn on or after the earliest window start; `/analysis` covers the Products drawn at any
time (a Sale line Gifts included, a negative Adjustment or a Stock withdrawal line; a Stock
entry alone is not a draw).
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from fastapi.testclient import TestClient

from app.shared.unit import Unit
from tests.conftest import MovableClock

TODAY = "2026-10-21"
EARLIER_THIS_WEEK = "2026-10-19"
EARLIER_THIS_MONTH = "2026-10-07"
LAST_MONTH = "2026-09-10"
MONTH = "2026-10"


def _product(client: TestClient, name: str, unit: Unit = Unit.GRAM) -> int:
    created = client.post("/api/products", json={"name": name})
    assert created.status_code == 201, created.text
    product_id: int = created.json()["id"]
    if unit is not Unit.GRAM:
        patched = client.patch(
            f"/api/products/{product_id}", json={"name": name, "unit": unit.value}
        )
        assert patched.status_code == 200, patched.text
        assert patched.json()["unit"] == unit.value
    priced = client.post(
        f"/api/products/{product_id}/prices",
        json={"effective_from": "2020-01-01", "list_price": 1_000},
    )
    assert priced.status_code == 201, priced.text
    return product_id


def _stock_entry(client: TestClient, product_id: int, quantity: str, day: str) -> None:
    response = client.post(
        "/stock/entries",
        json={
            "product_id": product_id,
            "origin": "opening_stock",
            "quantity": quantity,
            "date": day,
        },
    )
    assert response.status_code == 201, response.text


def _sell(
    client: TestClient, product_id: int, quantity: str, day: str, *, gift: bool = False
) -> None:
    response = client.post(
        "/sales",
        json={
            "date": day,
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": product_id, "quantity": quantity, "gift": gift}],
        },
    )
    assert response.status_code == 201, response.text


def _get(client: TestClient, path: str, **params: str) -> dict[str, Any]:
    response = client.get(path, params=params)
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body


def _at_today(clock: MovableClock) -> None:
    clock.set(datetime(2026, 10, 21, 18, 0, tzinfo=UTC))


def _current_week(analysis: dict[str, Any]) -> dict[str, Any]:
    rows = [w for w in analysis["weeks"] if w["first_day"] <= TODAY <= w["last_day"]]
    assert len(rows) == 1
    row: dict[str, Any] = rows[0]
    return row


def _current_month_row(analysis: dict[str, Any]) -> dict[str, Any]:
    rows = [m for m in analysis["months"] if m["month"] == MONTH]
    assert len(rows) == 1
    row: dict[str, Any] = rows[0]
    return row


def _places(panel: dict[str, Any], analysis: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """The six places a `quantity_sold_by_unit` is read from, for the current period."""
    return {
        "panel today": panel["periods"]["today"],
        "panel week": panel["periods"]["week"],
        "panel month": panel["periods"]["month"],
        "analysis week": _current_week(analysis),
        "analysis month row": _current_month_row(analysis),
        "analysis month header": analysis["month"],
    }


def _entry(unit: str, quantity: int) -> dict[str, Any]:
    return {"unit": unit, "quantity": quantity}


def test_a_mixed_unit_business_lists_one_entry_per_unit_in_enum_order_never_summed(
    client: TestClient, clock: MovableClock
) -> None:
    """Id rule: `quantity_sold_by_unit` is the period's own `sold_by_day` totals, one entry per
    Unit in enum order; `product_units` is the distinct Units of the drawn Products."""
    _at_today(clock)
    flour = _product(client, "Harina", Unit.KILOGRAM)
    salt = _product(client, "Sal")
    _sell(client, flour, "4", EARLIER_THIS_MONTH)
    _sell(client, salt, "3", EARLIER_THIS_WEEK)
    _sell(client, salt, "5", TODAY)

    panel = _get(client, "/panel")
    analysis = _get(client, "/analysis", month=MONTH)
    places = _places(panel, analysis)

    gram_today = [_entry("gram", 5)]
    gram_week = [_entry("gram", 8)]
    gram_and_kilogram = [_entry("gram", 8), _entry("kilogram", 4)]
    assert {name: place["quantity_sold_by_unit"] for name, place in places.items()} == {
        "panel today": gram_today,
        "panel week": gram_week,
        "panel month": gram_and_kilogram,
        "analysis week": gram_week,
        "analysis month row": gram_and_kilogram,
        "analysis month header": gram_and_kilogram,
    }
    assert panel["product_units"] == ["gram", "kilogram"]
    assert analysis["product_units"] == ["gram", "kilogram"]


def test_an_all_gram_business_has_one_gram_entry_equal_to_quantity_sold_or_an_empty_list(
    client: TestClient, clock: MovableClock
) -> None:
    """Id rule: the same totals as the scalar `quantity_sold`, so a gram Business reads the
    same figure twice; `[]` where nothing sold."""
    _at_today(clock)
    salt = _product(client, "Sal")
    _sell(client, salt, "4", EARLIER_THIS_MONTH)
    _sell(client, salt, "5", TODAY)

    panel = _get(client, "/panel")
    analysis = _get(client, "/analysis", month=MONTH)

    figures = [
        *panel["periods"].values(),
        analysis["month"],
        *analysis["weeks"],
        *analysis["months"],
    ]
    # Panel today, week, month; the month header; then the weeks and the months of Analysis.
    assert [figure["quantity_sold_by_unit"] for figure in figures] == [
        [_entry("gram", 5)],
        [_entry("gram", 5)],
        [_entry("gram", 9)],
        [_entry("gram", 9)],
        [_entry("gram", 4)],
        [],
        [_entry("gram", 5)],
        [_entry("gram", 9)],
    ]
    places = _places(panel, analysis)
    assert places["panel today"]["quantity_sold_by_unit"] == [_entry("gram", 5)]
    assert places["analysis month header"]["quantity_sold_by_unit"] == [_entry("gram", 9)]
    assert panel["product_units"] == ["gram"]
    assert analysis["product_units"] == ["gram"]


def test_all_kilograms_with_nothing_sold_in_the_period_gives_empty_lists_and_one_unit(
    client: TestClient, clock: MovableClock
) -> None:
    """Id rule: a listed Product with only a Stock entry is in the panel's `product_units`;
    in `/analysis` a Sale in an earlier month puts its Unit there."""
    _at_today(clock)
    flour = _product(client, "Harina", Unit.KILOGRAM)
    _stock_entry(client, flour, "100", "2026-09-01")
    _sell(client, flour, "4", LAST_MONTH)

    panel = _get(client, "/panel")
    analysis = _get(client, "/analysis", month=MONTH)

    for name, place in _places(panel, analysis).items():
        assert place["quantity_sold_by_unit"] == [], name
    assert panel["product_units"] == ["kilogram"]
    assert analysis["product_units"] == ["kilogram"]


def test_an_archived_gifted_only_kilogram_product_is_in_product_units_but_not_in_what_sold(
    client: TestClient, clock: MovableClock
) -> None:
    """Id rule: `/panel` covers Products drawn on or after the earliest window start,
    archived ones included; `/analysis` covers every drawn Product. A Gift is a draw but
    never part of `quantity_sold_by_unit`."""
    _at_today(clock)
    salt = _product(client, "Sal")
    _sell(client, salt, "5", TODAY)
    ribbon = _product(client, "Harina", Unit.KILOGRAM)
    _stock_entry(client, ribbon, "10", EARLIER_THIS_WEEK)
    _sell(client, ribbon, "2", "2026-10-20", gift=True)
    archived = client.post(f"/api/products/{ribbon}/archive")
    assert archived.status_code == 200, archived.text

    panel = _get(client, "/panel")
    analysis = _get(client, "/analysis", month=MONTH)

    assert panel["product_units"] == ["gram", "kilogram"]
    assert analysis["product_units"] == ["gram", "kilogram"]
    assert [row["product_id"] for row in panel["stock"]] == [salt]
    for name, place in _places(panel, analysis).items():
        assert _entry("kilogram", 2) not in place["quantity_sold_by_unit"], name
        assert all(entry["unit"] == "gram" for entry in place["quantity_sold_by_unit"]), name
    rows = {row["product_id"]: row for row in analysis["month"]["products"]}
    assert rows[ribbon]["unit"] == "kilogram"
    assert rows[ribbon]["quantity_gifted"] == 2
    assert rows[salt]["unit"] == "gram"


def test_a_business_without_products_has_no_units_and_every_list_is_empty(
    client: TestClient, clock: MovableClock
) -> None:
    """Id rule: no Product is listed and none is drawn, so both `product_units` are `[]`."""
    _at_today(clock)

    panel = _get(client, "/panel")
    analysis = _get(client, "/analysis", month=MONTH)

    figures = [
        *panel["periods"].values(),
        analysis["month"],
        *analysis["weeks"],
        *analysis["months"],
    ]
    assert all(figure["quantity_sold_by_unit"] == [] for figure in figures)
    assert panel["product_units"] == []
    assert analysis["product_units"] == []


def test_a_per_product_row_carries_its_own_unit(client: TestClient, clock: MovableClock) -> None:
    """Id rule: a row's `unit` is the domain row's own Unit, the one its cost is counted in."""
    _at_today(clock)
    flour = _product(client, "Harina", Unit.KILOGRAM)
    salt = _product(client, "Sal")
    _sell(client, flour, "4", TODAY)
    _sell(client, salt, "3", TODAY)

    analysis = _get(client, "/analysis", month=MONTH)

    rows = {row["product_id"]: row for row in analysis["month"]["products"]}
    assert {pid: row["unit"] for pid, row in rows.items()} == {
        flour: "kilogram",
        salt: "gram",
    }
    assert rows[flour]["cost"]["unit"] == rows[flour]["unit"]
