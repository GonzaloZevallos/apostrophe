"""`GET /panel` and `GET /analysis` over stock withdrawals (CODING_STANDARDS section 5):
a fresh in-memory SQLite per test, the real adapters, the movable clock (Friday
2026-10-02, so Hoy, the week 28/09-04/10 and the month 01/10-31/10 each hold records
the others do not). Seeds only through the API.

Both routes read the one `PeriodTotals` computation, so a withdrawal's Promoción and
Consumo propio must agree between them with 0 differences, and a withdrawal must move
none of the sale, stock-shortfall or cash figures.
"""

from __future__ import annotations

from typing import Any

from fastapi.testclient import TestClient

from tests.conftest import TODAY, reason_id
from tests.contract_shapes import assert_matches_fixture

HOY = TODAY.isoformat()


def _variety(client: TestClient, name: str, price: int = 1_000) -> int:
    variety = client.post("/api/products", json={"name": name}).json()
    priced = client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2020-01-01", "list_price": price},
    )
    assert priced.status_code == 201, priced.text
    return int(variety["id"])


def _entry(
    client: TestClient, variety_id: int, *, quantity: str, on: str, total_cost: int | None = None
) -> None:
    body: dict[str, Any] = {
        "product_id": variety_id,
        "origin": "opening_stock",
        "quantity": quantity,
        "date": on,
    }
    if total_cost is not None:
        body["total_cost"] = total_cost
    response = client.post("/stock/entries", json=body)
    assert response.status_code == 201, response.text


def _adjust(client: TestClient, variety_id: int, *, quantity: str, on: str) -> None:
    response = client.post(
        "/stock/entries",
        json={"product_id": variety_id, "origin": "adjustment", "quantity": quantity, "date": on},
    )
    assert response.status_code == 201, response.text


def _sale(client: TestClient, variety_id: int, *, quantity: str, on: str) -> None:
    response = client.post(
        "/sales",
        json={
            "date": on,
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": variety_id, "quantity": quantity}],
        },
    )
    assert response.status_code == 201, response.text


def _withdraw(client: TestClient, variety_id: int, *, reason: str, quantity: str, on: str) -> None:
    response = client.post(
        "/stock/withdrawals",
        json={
            "reason_id": reason_id(client, reason),
            "date": on,
            "lines": [{"product_id": variety_id, "quantity": quantity}],
        },
    )
    assert response.status_code == 201, response.text


def _seed_the_history(client: TestClient) -> None:
    """A holds a $100/g lot (100 g for $10.000, 01/09); B has no entry at all, so
    everything taken from it is pending.

    - A: promotion 10/09 1 g and 29/09 4 g, own use 01/10 3 g (all costed), a -2 g
      adjustment 30/09 (costed), a 5 g sale 02/10 (costed).
    - B: a promotion 02/10 of 2 g, a -1 g adjustment 02/10 and a 1 g sale 02/10: each
      wholly pending.
    """
    a = _variety(client, "A")
    b = _variety(client, "B")
    _entry(client, a, quantity="100", total_cost=10_000, on="2026-09-01")
    _withdraw(client, a, reason="Marketing", quantity="1", on="2026-09-10")
    _withdraw(client, a, reason="Marketing", quantity="4", on="2026-09-29")
    _adjust(client, a, quantity="-2", on="2026-09-30")
    _withdraw(client, a, reason="Own use", quantity="3", on="2026-10-01")
    _sale(client, a, quantity="5", on=HOY)
    _withdraw(client, b, reason="Marketing", quantity="2", on=HOY)
    _adjust(client, b, quantity="-1", on=HOY)
    _sale(client, b, quantity="1", on=HOY)


def _line(figure: dict[str, Any], name: str) -> dict[str, Any] | None:
    """The cost line of the reason called `name` in a period's `withdrawals`, without
    its id and name, or `None` when the period has none."""
    found = [line for line in figure["withdrawals"] if line["name"] == name]
    if not found:
        return None
    [line] = found
    return {k: v for k, v in line.items() if k not in ("reason_id", "name")}


def _has_pending(line: dict[str, Any]) -> bool:
    """Whether an Análisis line carries pending: a reason line lists its Units, a shortfall
    line (still one scalar here) carries one quantity."""
    if "pending_quantity_by_unit" in line:
        return bool(line["pending_quantity_by_unit"])
    return bool(line["pending_quantity"] > 0)


def _same_line(panel_line: dict[str, Any] | None, analysis_line: dict[str, Any] | None) -> bool:
    """The panel's `{amount, pending}` and Análisis's `{amount, pending_grams}` say the
    same thing: both absent, or the same amount with pending exactly where grams are.
    A null line and a zero amount are different answers, so they never match."""
    if panel_line is None or analysis_line is None:
        return panel_line is None and analysis_line is None
    return bool(
        panel_line["amount"] == analysis_line["amount"]
        and panel_line["pending"] == _has_pending(analysis_line)
    )


def test_the_panel_and_analysis_agree_on_every_withdrawal_figure(client: TestClient) -> None:
    _seed_the_history(client)

    panel = client.get("/panel").json()
    analysis = client.get("/analysis").json()

    assert_matches_fixture(panel, "panel")
    assert_matches_fixture(analysis, "analysis")
    today, week, month = (panel["periods"][name] for name in ("today", "week", "month"))

    # By hand. Week 28/09-04/10: promotion 4 g costed ($400) + B's 2 g pending; own use
    # 3 g ($300). Month October: only B's 2 g pending promotion, the same $300 own use.
    # Hoy: only B's pending promotion.
    assert _line(week, "Marketing") == {
        "amount": 400,
        "pending": True,
        "pending_quantity_by_unit": [{"unit": "gram", "quantity": 2.0}],
    }
    assert _line(week, "Own use") == {
        "amount": 300,
        "pending": False,
        "pending_quantity_by_unit": [],
    }
    assert _line(month, "Marketing") == {
        "amount": None,
        "pending": True,
        "pending_quantity_by_unit": [{"unit": "gram", "quantity": 2.0}],
    }
    assert _line(month, "Own use") == {
        "amount": 300,
        "pending": False,
        "pending_quantity_by_unit": [],
    }
    assert _line(today, "Marketing") == {
        "amount": None,
        "pending": True,
        "pending_quantity_by_unit": [{"unit": "gram", "quantity": 2.0}],
    }
    assert _line(today, "Own use") is None
    # The shortfall stays the adjustments' own: $200 costed on 30/09, B's pending on Hoy.
    assert week["shortfall"] == {"amount": 200, "pending": True}
    # October's only adjustment is B's -1 g on 02/10, wholly pending: $0 costed.
    assert month["shortfall"] == {"amount": 0, "pending": True}
    # Cost of goods is the sales' own: the week holds A's 5 g sale at $100/g = $500, and
    # B's 1 g sale is pending, never counted as $0. This literal does NOT prove period
    # scoping (the week and the month hold the same sales here):
    # `test_cost_of_goods_follows_each_period` in test_panel_router.py does.
    assert week["cost_of_goods"] == 500
    assert week["pending_cost"] is True
    # Week profit: A's costed sale $5.000 - cost $500 - shortfall $200 - promotion $400
    # - own use $300 (B's wholly pending sale is out of it, as for any pending sale).
    assert week["profit"] == 5_000 - 500 - 200 - 400 - 300
    assert week["profit_pending"] is True
    # Cash: A's 5 g and B's 1 g sales at $1.000/g, both paid in cash on HOY, no expense
    # or other payment; the Marketing and Own use withdrawals move no cash.
    assert week["cash"] == 6_000
    assert month["cash"] == 6_000
    # October: the same, less the 30/09 shortfall and the 29/09 promotion.
    assert month["profit"] == 5_000 - 500 - 300
    assert month["profit_pending"] is True

    week_row = analysis["weeks"][-1]
    month_row = analysis["months"][-1]
    for panel_period, row in ((week, week_row), (month, month_row)):
        assert row["profit"]["amount"] == panel_period["profit"]
        assert bool(row["profit"]["pending_quantity_by_unit"]) == panel_period["profit_pending"]
        assert row["sales"] == panel_period["sales"]
        assert row["expenses"] == panel_period["expenses"]
        assert row["cash"] == panel_period["cash"] == 6_000
        assert panel_period["withdrawals"] == row["withdrawals"]
    marketing = _line(week_row, "Marketing")
    own_use = _line(month_row, "Own use")
    assert marketing is not None and own_use is not None
    assert marketing["pending_quantity_by_unit"] == [{"unit": "gram", "quantity": 2.0}]
    assert own_use["pending_quantity_by_unit"] == []

    # The chosen month's header carries the same two lines as the month row, and the
    # month's cost of goods is its varieties' costed cost (A's 5 g sale only).
    header = analysis["month"]
    assert _line(header, "Marketing") == _line(month_row, "Marketing")
    assert _line(header, "Own use") == _line(month_row, "Own use")
    assert header["shortfall"] == {"amount": 0, "pending_quantity": 1.0, "all_pending": True}
    assert sum(v["cost"]["costed"] for v in header["products"]) == month["cost_of_goods"] == 500
    # The panel's month shortfall is the header's, amount and pending flag.
    assert _same_line(month["shortfall"], header["shortfall"])
    assert month["pending_cost"] is True
    assert month["pending_cost"] == any(
        v["cost"]["pending_quantity"] > 0 for v in header["products"]
    )
    # B's row holds the sale's 1 g only: its 2 g promotion is not a sale (ADR-0031), so
    # it must not add to the variety's pending cost (that would read 3.0).
    b_row = next(v for v in header["products"] if v["name"] == "B")
    assert b_row["cost"] == {"costed": 0, "pending_quantity": 1.0}

    # Since the first record: every promotion ($100 + $400, B's 2 g pending) and own use.
    since = analysis["since_first_record"]
    # The shortfall is the adjustments' own: A's lot is 100 g for $10.000 = $100/g, so the
    # -2 g on 30/09 costs $200; B's -1 g has no lot, so it is pending. Withdrawals never
    # count.
    assert since["shortfall"] == {"amount": 200, "pending_quantity": 1.0, "all_pending": False}
    assert _line(since, "Marketing") == {
        "amount": 500,
        "pending": True,
        "pending_quantity_by_unit": [{"unit": "gram", "quantity": 2.0}],
    }
    assert _line(since, "Own use") == {
        "amount": 300,
        "pending": False,
        "pending_quantity_by_unit": [],
    }

    # A month with only one reason shows no line for the other (September: no own use).
    september = next(m for m in analysis["months"] if m["month"] == "2026-09")
    assert _line(september, "Marketing") == {
        "amount": 500,
        "pending": False,
        "pending_quantity_by_unit": [],
    }
    assert _line(september, "Own use") is None


def test_a_withdrawal_dated_before_every_other_record_starts_the_history(
    client: TestClient,
) -> None:
    a = _variety(client, "A")
    _withdraw(client, a, reason="Marketing", quantity="2", on="2026-10-01")
    _entry(client, a, quantity="10", total_cost=1_000, on=HOY)
    _sale(client, a, quantity="1", on=HOY)

    panel = client.get("/panel").json()["periods"]
    analysis = client.get("/analysis").json()

    assert analysis["first_record"] == "2026-10-01"
    # No adjustment anywhere: the shortfall is absent from both, not a zero.
    assert panel["month"]["shortfall"] is None
    assert analysis["month"]["shortfall"] is None
    assert _same_line(panel["month"]["shortfall"], analysis["month"]["shortfall"])
    assert not _same_line({"amount": 0, "pending": False}, None)
    # The later entry settles the withdrawn grams at its $100/g.
    assert _line(analysis["weeks"][-1], "Marketing") == {
        "amount": 200,
        "pending": False,
        "pending_quantity_by_unit": [],
    }
    assert _line(analysis["months"][-1], "Marketing") == {
        "amount": 200,
        "pending": False,
        "pending_quantity_by_unit": [],
    }
    for period, row in (
        (panel["week"], analysis["weeks"][-1]),
        (panel["month"], analysis["months"][-1]),
    ):
        assert _line(period, "Marketing") == {
            "amount": 200,
            "pending": False,
            "pending_quantity_by_unit": [],
        }
        assert row["profit"]["amount"] == period["profit"] == 1_000 - 100 - 200


def test_a_business_whose_only_record_is_a_withdrawal_has_a_history(client: TestClient) -> None:
    a = _variety(client, "A")
    _withdraw(client, a, reason="Own use", quantity="3", on=HOY)

    analysis = client.get("/analysis").json()
    panel = client.get("/panel").json()["periods"]

    assert analysis["first_record"] == HOY
    assert len(analysis["weeks"]) >= 1
    assert analysis["weeks"][-1]["sales"] == 0
    assert _line(analysis["weeks"][-1], "Own use") == {
        "amount": None,
        "pending": True,
        "pending_quantity_by_unit": [{"unit": "gram", "quantity": 3.0}],
    }
    assert _line(analysis["weeks"][-1], "Marketing") is None
    assert _line(analysis["months"][-1], "Own use") == {
        "amount": None,
        "pending": True,
        "pending_quantity_by_unit": [{"unit": "gram", "quantity": 3.0}],
    }
    assert _line(analysis["since_first_record"], "Own use") == {
        "amount": None,
        "pending": True,
        "pending_quantity_by_unit": [{"unit": "gram", "quantity": 3.0}],
    }
    assert analysis["since_first_record"]["profit"]["pending_quantity_by_unit"] == [
        {"unit": "gram", "quantity": 3.0}
    ]
    assert _line(panel["month"], "Own use") == {
        "amount": None,
        "pending": True,
        "pending_quantity_by_unit": [{"unit": "gram", "quantity": 3.0}],
    }
    assert panel["month"]["profit_pending"] is True


def test_a_withdrawal_moves_none_of_the_sale_shortfall_or_cash_figures(
    client: TestClient,
) -> None:
    a = _variety(client, "A")
    _entry(client, a, quantity="50", total_cost=5_000, on="2026-09-01")
    _sale(client, a, quantity="5", on=HOY)
    _adjust(client, a, quantity="-1", on=HOY)
    before_panel = client.get("/panel").json()["periods"]
    before_analysis = client.get("/analysis").json()

    _withdraw(client, a, reason="Marketing", quantity="4", on=HOY)
    _withdraw(client, a, reason="Own use", quantity="60", on=HOY)

    after_panel = client.get("/panel").json()["periods"]
    after_analysis = client.get("/analysis").json()

    untouched = (
        "sales",
        "sales_count",
        "average_sale",
        "quantity_sold",
        "cost_of_goods",
        "pending_cost",
        "shortfall",
        "expenses",
        "purchases",
        "cash",
    )
    for name in ("today", "week", "month"):
        for key in untouched:
            assert after_panel[name][key] == before_panel[name][key], (name, key)
        gifted = "quantity_gifted" if name == "today" else "gift_cost"
        assert after_panel[name][gifted] == before_panel[name][gifted], (name, gifted)
        assert _line(after_panel[name], "Marketing") is not None or name == "today"
    assert after_panel["month"]["profit"] < before_panel["month"]["profit"]
    for key in (
        "sales",
        "quantity_sold",
        "quantity_gifted",
        "average_margin",
        "shortfall",
        "products",
    ):
        assert after_analysis["month"][key] == before_analysis["month"][key], key
    assert after_analysis["weekdays"] == before_analysis["weekdays"]
    for row_before, row_after in zip(
        before_analysis["weeks"] + before_analysis["months"],
        after_analysis["weeks"] + after_analysis["months"],
        strict=True,
    ):
        for key in ("sales", "quantity", "expenses", "cash"):
            assert row_after[key] == row_before[key], key
    assert (
        after_analysis["since_first_record"]["cash"]
        == before_analysis["since_first_record"]["cash"]
    )
    assert (
        after_analysis["since_first_record"]["shortfall"]
        == before_analysis["since_first_record"]["shortfall"]
    )


def test_another_business_s_withdrawals_never_reach_the_answers(
    client: TestClient, other_client: TestClient
) -> None:
    a = _variety(client, "A")
    _withdraw(client, a, reason="Marketing", quantity="2", on=HOY)

    panel = other_client.get("/panel").json()["periods"]
    analysis = other_client.get("/analysis").json()

    for period in panel.values():
        assert _line(period, "Marketing") is None
        assert _line(period, "Own use") is None
        assert period["profit"] == 0
    assert analysis["first_record"] is None
    assert analysis["since_first_record"] is None
    assert analysis["month"]["withdrawals"] == []
    assert analysis["month"]["withdrawals"] == []


def test_a_reordered_reason_reaches_the_panel_and_the_analysis_in_the_new_order(
    client: TestClient,
) -> None:
    _seed_the_history(client)
    reasons = client.get("/api/withdrawal-reasons").json()
    marketing = next(r["id"] for r in reasons if r["name"] == "Marketing")

    moved = client.post(f"/api/withdrawal-reasons/{marketing}/move", json={"direction": "down"})
    assert moved.status_code == 200, moved.text

    panel = client.get("/panel").json()["periods"]
    analysis = client.get("/analysis").json()
    order = ["Own use", "Marketing"]
    assert [line["name"] for line in panel["week"]["withdrawals"]] == order
    assert [line["name"] for line in analysis["weeks"][-1]["withdrawals"]] == order
    assert [line["name"] for line in analysis["month"]["withdrawals"]] == ["Own use", "Marketing"]
    assert [line["name"] for line in analysis["since_first_record"]["withdrawals"]] == order


def test_a_renamed_reason_relabels_past_withdrawals_movements_panel_and_analysis(
    client: TestClient,
) -> None:
    _seed_the_history(client)
    marketing = reason_id(client, "Marketing")
    variety_id = client.get("/stock").json()["products"][0]["product_id"]
    movements_before = client.get(f"/stock/products/{variety_id}/movements").json()
    past = [m["id"] for m in movements_before if m.get("reason_name") == "Marketing"]
    assert past
    read_before = client.get(f"/stock/withdrawals/{past[0]}").json()
    panel_before = client.get("/panel").json()
    analysis_before = client.get("/analysis").json()

    renamed = client.patch(f"/api/withdrawal-reasons/{marketing}", json={"name": "Publicidad"})
    assert renamed.status_code == 200, renamed.text

    read_after = client.get(f"/stock/withdrawals/{past[0]}").json()
    assert read_after["reason_name"] == "Publicidad"
    assert read_after == read_before | {"reason_name": "Publicidad"}
    movements_after = client.get(f"/stock/products/{variety_id}/movements").json()
    assert {m["reason_name"] for m in movements_after if m["kind"] == "withdrawal"} == {
        "Publicidad",
        "Own use",
    }
    panel_after = client.get("/panel").json()
    analysis_after = client.get("/analysis").json()
    for period in ("today", "week", "month"):
        names = [w["name"] for w in panel_after["periods"][period]["withdrawals"]]
        assert "Marketing" not in names
    assert "Publicidad" in [w["name"] for w in panel_after["periods"]["week"]["withdrawals"]]
    assert "Publicidad" in [w["name"] for w in analysis_after["weeks"][-1]["withdrawals"]]
    # Only the label moved: relabelling the old answers gives exactly the new ones.
    assert _relabelled(panel_before) == panel_after
    assert _relabelled(analysis_before) == analysis_after


def _relabelled(answer: object) -> object:
    """`answer` with every "Marketing" label read as "Publicidad", whatever its depth."""
    if isinstance(answer, dict):
        return {key: _relabelled(value) for key, value in answer.items()}
    if isinstance(answer, list):
        return [_relabelled(item) for item in answer]
    return "Publicidad" if answer == "Marketing" else answer
