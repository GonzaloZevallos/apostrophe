"""`GET /analysis` end to end (CODING_STANDARDS §5): a fresh in-memory SQLite per
test, the real adapters, the movable clock. Seeds only through the API."""

from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import event
from sqlalchemy.engine import Engine

from app.shared.unit import Unit
from tests.conftest import CLIENT_EMAIL, TODAY, MovableClock, add_product, reason_id


def _variety_with_price(client: TestClient, name: str, list_price: int) -> int:
    variety = client.post("/api/products", json={"name": name}).json()
    client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": list_price},
    )
    return int(variety["id"])


def test_the_empty_business_answers_the_empty_shape(client: TestClient) -> None:
    response = client.get("/analysis")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["first_record"] is None
    assert body["weeks"] == []
    assert body["months"] == []
    assert body["since_first_record"] is None
    assert body["month"]["products"] == []
    assert body["month"]["month"] == "2026-10"


def test_a_malformed_month_is_refused(client: TestClient) -> None:
    response = client.get("/analysis", params={"month": "2026-13"})

    assert response.status_code == 422, response.text
    assert response.json()["code"] == "analysis.month_invalid"


def test_a_month_after_today_is_refused(client: TestClient) -> None:
    response = client.get("/analysis", params={"month": "2026-11"})

    assert response.status_code == 422, response.text
    assert response.json()["code"] == "analysis.month_out_of_range"


def test_a_month_before_the_first_record_is_refused(client: TestClient) -> None:
    variety_id = _variety_with_price(client, "Flor", 1_000)
    client.post(
        "/stock/entries",
        json={"product_id": variety_id, "origin": "opening_stock", "quantity": "50"},
    )
    client.post(
        "/sales",
        json={
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": variety_id, "quantity": "1"}],
        },
    )

    response = client.get("/analysis", params={"month": "2026-09"})

    assert response.status_code == 422, response.text
    assert response.json()["code"] == "analysis.month_out_of_range"


def test_the_month_expense_breakdown_matches_get_expenses_without_purchases(
    client: TestClient,
) -> None:
    # Categories differing in case and accents (docs/product/analysis.md:
    # "ordenadas por nombre como en Expenses"): both endpoints must order, subtotal and total
    # them exactly the same way, over the stored name_key.
    names = ["Transporte", "árbol", "ZEPELÍN", "andamios"]
    category_ids = [
        client.post("/expense-categories", json={"name": name}).json()["id"] for name in names
    ]
    for position, category_id in enumerate(category_ids, start=1):
        client.post(
            "/expenses",
            json={
                "spent_on": TODAY.isoformat(),
                "category_id": category_id,
                "amount": 1_000 * position,
                "detail": "gasto",
            },
        )

    expenses = client.get("/expenses").json()
    analysis = client.get("/analysis").json()

    assert len(analysis["month_expenses"]["categories"]) == len(names)
    assert analysis["month_expenses"]["total"] == expenses["total"]
    assert [
        (c["category_id"], c["name"], c["total"]) for c in analysis["month_expenses"]["categories"]
    ] == [(c["id"], c["name"], c["subtotal"]) for c in expenses["categories"]]
    # Purchases are never counted inside expenses (docs/product/analysis.md).
    assert analysis["month_expenses"]["purchases"] == 0


def _post_expenses(client: TestClient, amounts: list[int]) -> None:
    for position, amount in enumerate(amounts, start=1):
        category = client.post("/expense-categories", json={"name": f"Categoria {position}"})
        response = client.post(
            "/expenses",
            json={
                "spent_on": TODAY.isoformat(),
                "category_id": category.json()["id"],
                "amount": amount,
                "detail": "gasto",
            },
        )
        assert response.status_code == 201, response.text


def _shares(analysis: dict[str, Any], key: str) -> list[int | None]:
    shares: list[int | None] = [c["share"] for c in analysis[key]["categories"]]
    return shares


def test_each_expense_category_carries_its_unnormalised_half_up_share(
    client: TestClient,
) -> None:
    _post_expenses(client, [1, 3, 4])

    analysis = client.get("/analysis").json()

    # 12.5 %, 37.5 % and 50 % tie up: 13 + 38 + 50 = 101, never adjusted.
    assert _shares(analysis, "month_expenses") == [13, 38, 50]
    assert _shares(analysis, "since_first_record_expenses") == [13, 38, 50]


def test_two_expense_categories_split_a_third_and_two_thirds(client: TestClient) -> None:
    _post_expenses(client, [1, 2])

    analysis = client.get("/analysis").json()

    assert _shares(analysis, "month_expenses") == [33, 67]
    assert _shares(analysis, "since_first_record_expenses") == [33, 67]


def test_a_month_without_expenses_has_no_categories_and_so_no_share(client: TestClient) -> None:
    analysis = client.get("/analysis").json()

    assert analysis["month_expenses"]["categories"] == []
    assert analysis["since_first_record_expenses"]["categories"] == []


def test_a_purchase_is_its_own_line_never_inside_expenses(client: TestClient) -> None:
    variety_id = _variety_with_price(client, "Flor", 1_000)
    client.post(
        "/stock/entries",
        json={
            "product_id": variety_id,
            "origin": "purchase",
            "quantity": "50",
            "total_cost": 20_000,
        },
    )

    analysis = client.get("/analysis").json()

    assert analysis["month_expenses"]["purchases"] == 20_000
    assert analysis["month_expenses"]["categories"] == []
    assert analysis["month_expenses"]["total"] == 0


def test_a_sale_costs_from_the_lot_with_the_earliest_entry_date_not_the_first_recorded(
    client: TestClient,
) -> None:
    # D1 < sale date < D2, all different from the clock's today (2026-10-02). The D2 lot is
    # recorded first and at a dearer cost per gram; only the entry date puts D1 first in
    # Lot order, so 4 g of the sale cost 4 x 100 and not 4 x 500.
    variety_id = _variety_with_price(client, "Flor", 1_000)
    for entry_date, total_cost in (("2026-09-20", 5_000), ("2026-08-10", 1_000)):
        recorded = client.post(
            "/stock/entries",
            json={
                "product_id": variety_id,
                "origin": "purchase",
                "quantity": "10",
                "total_cost": total_cost,
                "date": entry_date,
            },
        )
        assert recorded.status_code == 201, recorded.text
    sale = client.post(
        "/sales",
        json={
            "date": "2026-09-05",
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": variety_id, "quantity": "4"}],
        },
    )
    assert sale.status_code == 201, sale.text

    september = client.get("/analysis", params={"month": "2026-09"}).json()

    [product] = september["month"]["products"]
    assert product["cost"]["costed"] == 400


def test_a_backdated_stock_entry_moves_only_the_affected_week_month_and_variety(
    client: TestClient,
) -> None:
    variety_id = _variety_with_price(client, "Flor", 1_000)
    client.post(
        "/stock/entries",
        json={
            "product_id": variety_id,
            "origin": "opening_stock",
            "quantity": "10",
            "total_cost": 1_000,
            "date": "2026-09-01",
        },
    )
    sale = client.post(
        "/sales",
        json={
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": variety_id, "quantity": "10"}],
        },
    ).json()
    assert sale["lines"][0]["quantity"] == 10.0

    # An unrelated variety, sold in a different month: its own lot and sale never
    # change, so August's figures must read byte-identical before and after.
    other_variety_id = _variety_with_price(client, "Otra", 500)
    client.post(
        "/stock/entries",
        json={
            "product_id": other_variety_id,
            "origin": "opening_stock",
            "quantity": "5",
            "total_cost": 500,
            "date": "2026-08-01",
        },
    )
    client.post(
        "/sales",
        json={
            "date": "2026-08-05",
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": other_variety_id, "quantity": "5"}],
        },
    )

    before_october = client.get("/analysis", params={"month": "2026-10"}).json()
    before_august = client.get("/analysis", params={"month": "2026-08"}).json()
    [variety_before] = before_october["month"]["products"]
    assert variety_before["cost"]["costed"] == 1_000

    # A cheaper lot, backdated before the sale: the sale's cost changes on the next
    # read, with no new sale and no edit to it (ADR-0009, criterion 3).
    cheaper_entry = client.post(
        "/stock/entries",
        json={
            "product_id": variety_id,
            "origin": "opening_stock",
            "quantity": "5",
            "total_cost": 100,
            "date": "2026-08-01",
        },
    )
    assert cheaper_entry.status_code == 201, cheaper_entry.text

    after_october = client.get("/analysis", params={"month": "2026-10"}).json()
    after_august = client.get("/analysis", params={"month": "2026-08"}).json()
    [variety_after] = after_october["month"]["products"]

    # Affected: the Flor variety's own cost and margin, and October's month row.
    assert variety_after["cost"]["costed"] < variety_before["cost"]["costed"]
    assert variety_after["margin"]["amount"] > variety_before["margin"]["amount"]
    october_row_before = next(m for m in before_october["months"] if m["month"] == "2026-10")
    october_row_after = next(m for m in after_october["months"] if m["month"] == "2026-10")
    assert october_row_after["profit"]["amount"] > october_row_before["profit"]["amount"]

    # Affected: the week containing Flor's sale (today — `weeks` is not tied to the
    # chosen month, so it reads the same off either response). Unaffected: an
    # earlier week, the one containing Otra's own sale (2026-08-05), which draws no
    # cost from Flor's new lot.
    current_week_before = next(w for w in before_october["weeks"] if w["last_day"] >= sale["date"])
    current_week_after = next(w for w in after_october["weeks"] if w["last_day"] >= sale["date"])
    assert current_week_after["profit"]["amount"] > current_week_before["profit"]["amount"]

    for before_week, after_week in zip(
        before_october["weeks"], after_october["weeks"], strict=True
    ):
        if before_week["last_day"] >= sale["date"]:
            continue  # the current week: expected to move, and does, above
        assert after_week == before_week

    # Unaffected: August's own month view (Otra's lot and sale draw no cost from
    # Flor's new lot) and August's row in `months` are untouched. (`since_first_record`
    # and the current week, which do cover Flor's October sale, are not compared
    # here: they are expected to move, and do, above.)
    assert after_august["month"] == before_august["month"]
    august_row_before = next(m for m in before_august["months"] if m["month"] == "2026-08")
    august_row_after = next(m for m in after_august["months"] if m["month"] == "2026-08")
    assert august_row_after == august_row_before


def test_a_negative_adjustment_lowers_profit_on_its_date_and_moves_no_variety_margin(
    client: TestClient,
) -> None:
    variety_id = _variety_with_price(client, "Flor", 1_000)
    client.post(
        "/stock/entries",
        json={
            "product_id": variety_id,
            "origin": "opening_stock",
            "quantity": "20",
            "total_cost": 2_000,
        },
    )
    sale = client.post(
        "/sales",
        json={
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": variety_id, "quantity": "5"}],
        },
    ).json()

    before = client.get("/analysis").json()
    variety_before = before["month"]["products"][0]

    adjustment = client.post(
        "/stock/entries",
        json={"product_id": variety_id, "origin": "adjustment", "quantity": "-3"},
    )
    assert adjustment.status_code == 201, adjustment.text

    after = client.get("/analysis").json()
    variety_after = after["month"]["products"][0]

    assert variety_after["margin"] == variety_before["margin"]
    assert variety_after["quantity_sold"] == variety_before["quantity_sold"]
    assert after["month"]["shortfall"] is not None
    assert after["month"]["shortfall"]["amount"] > 0
    # The week containing today's sale and the adjustment: profit falls by the
    # shortfall's cost relative to the no-adjustment case.
    current_week = next(w for w in after["weeks"] if w["last_day"] >= sale["date"])
    before_week = next(w for w in before["weeks"] if w["last_day"] >= sale["date"])
    assert current_week["profit"]["amount"] < before_week["profit"]["amount"]


def _statement_count(engine: Engine, client: TestClient) -> int:
    statements: list[str] = []

    def _record(
        conn: object, cursor: object, statement: str, parameters: object, *args: object
    ) -> None:
        statements.append(statement)

    event.listen(engine, "before_cursor_execute", _record)
    try:
        response = client.get("/analysis")
        assert response.status_code == 200, response.text
    finally:
        event.remove(engine, "before_cursor_execute", _record)
    return len(statements)


def _seed_bigger_history(client: TestClient) -> None:
    """A full seeded year (docs/product/analysis.md's
    'menos de 300 ms con un año de unos cientos de ventas'),
    not 25 sales on one day: entries, sales and expenses spread across the last 360
    days, over 8 varieties, so the 8 weeks, 12 months and every day bucket all carry
    real history — not just today's."""
    variety_ids = [_variety_with_price(client, f"Variedad {i}", 500 + i * 10) for i in range(8)]
    for i, variety_id in enumerate(variety_ids):
        client.post(
            "/stock/entries",
            json={
                "product_id": variety_id,
                "origin": "opening_stock",
                "quantity": "5000",
                "total_cost": 100_000 + i * 1_000,
                "date": (TODAY - timedelta(days=360)).isoformat(),
            },
        )
    category = client.post("/expense-categories", json={"name": "Varios"}).json()
    for i in range(120):
        day = (TODAY - timedelta(days=(i * 3) % 360)).isoformat()
        variety_id = variety_ids[i % len(variety_ids)]
        client.post(
            "/sales",
            json={
                "date": day,
                "payment": {"kind": "paid", "payment_method_id": 1},
                "lines": [{"product_id": variety_id, "quantity": "1"}],
            },
        )
        client.post(
            "/expenses",
            json={
                "spent_on": day,
                "category_id": category["id"],
                "amount": 100 + i,
                "detail": "gasto",
            },
        )
    withdrawal = client.post(
        "/stock/withdrawals",
        json={
            "reason_id": reason_id(client, "Own use"),
            "date": (TODAY - timedelta(days=7)).isoformat(),
            "lines": [{"product_id": variety_ids[0], "quantity": "1"}],
        },
    )
    assert withdrawal.status_code == 201, withdrawal.text


def test_one_get_analysis_issues_the_same_number_of_statements_small_or_seeded(
    client: TestClient, other_client: TestClient, engine: Engine
) -> None:
    variety_id = _variety_with_price(client, "Chica", 1_000)
    client.post(
        "/stock/entries",
        json={"product_id": variety_id, "origin": "opening_stock", "quantity": "10"},
    )
    client.post(
        "/sales",
        json={
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": variety_id, "quantity": "1"}],
        },
    )
    client.post(
        "/stock/withdrawals",
        json={
            "reason_id": reason_id(client, "Marketing"),
            "lines": [{"product_id": variety_id, "quantity": "1"}],
        },
    )

    _seed_bigger_history(other_client)

    small_count = _statement_count(engine, client)
    big_count = _statement_count(engine, other_client)

    assert small_count == big_count, (small_count, big_count)


def test_the_clock_crossing_sunday_midnight_argentina_time_changes_the_current_week(
    client: TestClient, clock: MovableClock
) -> None:
    variety_id = _variety_with_price(client, "Flor", 1_000)
    client.post(
        "/stock/entries",
        json={"product_id": variety_id, "origin": "opening_stock", "quantity": "10"},
    )

    clock.set(datetime(2026, 10, 5, 2, 30, tzinfo=UTC))  # Sunday 23:30 in Argentina
    before = client.get("/analysis").json()

    clock.set(datetime(2026, 10, 5, 3, 30, tzinfo=UTC))  # Monday 00:30 in Argentina
    after = client.get("/analysis").json()

    assert before["weeks"][-1]["first_day"] == "2026-09-28"
    assert after["weeks"][-1]["first_day"] == "2026-10-05"


def test_a_seeded_history_s_figures_match_a_direct_computation(client: TestClient) -> None:
    variety_id = _variety_with_price(client, "Flor", 1_000)
    client.post(
        "/stock/entries",
        json={
            "product_id": variety_id,
            "origin": "opening_stock",
            "quantity": "20",
            "total_cost": 2_000,
            "date": "2026-01-01",
        },
    )
    for sale_date in ["2026-08-10", "2026-09-15", TODAY.isoformat()]:
        sale = client.post(
            "/sales",
            json={
                "date": sale_date,
                "payment": {"kind": "paid", "payment_method_id": 1},
                "lines": [{"product_id": variety_id, "quantity": "5"}],
            },
        )
        assert sale.status_code == 201, sale.text
    category = client.post("/expense-categories", json={"name": "Varios"}).json()
    client.post(
        "/expenses",
        json={
            "spent_on": TODAY.isoformat(),
            "category_id": category["id"],
            "amount": 300,
            "detail": "gasto",
        },
    )

    analysis = client.get("/analysis").json()

    # Direct computation: each sale is 5 g at $1.000/g = $5.000, costing 5 g from the
    # single 20 g @ $2.000 lot (a flat $100/g) = $500; one $300 expense, today only.
    line_total, line_cost = 5_000, 500
    direct_sales_total = line_total * 3
    direct_cost_total = line_cost * 3
    direct_expenses_total = 300
    direct_profit = direct_sales_total - direct_cost_total - direct_expenses_total
    direct_cash = direct_sales_total - direct_expenses_total

    assert analysis["since_first_record"]["sales"] == direct_sales_total
    assert analysis["since_first_record"]["expenses"] == direct_expenses_total
    assert analysis["since_first_record"]["profit"]["amount"] == direct_profit
    assert analysis["since_first_record"]["cash"] == direct_cash

    def _month_row(month: str) -> dict[str, Any]:
        return next(m for m in analysis["months"] if m["month"] == month)

    august = _month_row("2026-08")
    assert august["sales"] == line_total
    assert august["expenses"] == 0
    assert august["profit"]["amount"] == line_total - line_cost
    assert august["cash"] == line_total

    september = _month_row("2026-09")
    assert september["sales"] == line_total
    assert september["profit"]["amount"] == line_total - line_cost

    october = _month_row("2026-10")
    assert october["sales"] == line_total
    assert october["expenses"] == 300
    assert october["profit"]["amount"] == line_total - line_cost - 300
    assert october["cash"] == line_total - 300

    # The week containing today: same figures as October's row, since today is the
    # only activity in it.
    today_iso = TODAY.isoformat()
    current_week = next(
        w for w in analysis["weeks"] if w["first_day"] <= today_iso <= w["last_day"]
    )
    assert current_week["sales"] == line_total
    assert current_week["expenses"] == 300
    assert current_week["profit"]["amount"] == line_total - line_cost - 300
    assert current_week["cash"] == line_total - 300

    # The two earlier sales (08-10, 09-15) each fall in their own week of the
    # 8-week window, no expense on either date: same per-sale figures as a week
    # with nothing else in it.
    def _week_containing(day: str) -> dict[str, Any]:
        return next(w for w in analysis["weeks"] if w["first_day"] <= day <= w["last_day"])

    week_0810 = _week_containing("2026-08-10")
    assert week_0810["sales"] == line_total
    assert week_0810["expenses"] == 0
    assert week_0810["profit"]["amount"] == line_total - line_cost
    assert week_0810["cash"] == line_total

    week_0915 = _week_containing("2026-09-15")
    assert week_0915["sales"] == line_total
    assert week_0915["expenses"] == 0
    assert week_0915["profit"]["amount"] == line_total - line_cost
    assert week_0915["cash"] == line_total

    # Every other week in the window — no sale, no expense — reads $0, not a
    # placeholder (plan, "nothing invented").
    covered_first_days = {
        week_0810["first_day"],
        week_0915["first_day"],
        current_week["first_day"],
    }
    for week in analysis["weeks"]:
        if week["first_day"] in covered_first_days:
            continue
        assert week["sales"] == 0
        assert week["expenses"] == 0
        assert week["profit"]["amount"] == 0
        assert week["cash"] == 0


def _seed_week_with_a_gift_a_purchase_an_expense_and_a_payment(client: TestClient) -> None:
    """Inside today's week and month: a sold line, a gifted line, a Purchase, an Expense
    and (through the paid Sale) a Payment; plus a sale in an earlier month."""
    variety_id = _variety_with_price(client, "Flor", 1_000)
    entry = client.post(
        "/stock/entries",
        json={
            "product_id": variety_id,
            "origin": "purchase",
            "quantity": "50",
            "total_cost": 5_000,
            "date": TODAY.isoformat(),
        },
    )
    assert entry.status_code == 201, entry.text
    sales = [
        ("2026-09-10", "2", False),
        (TODAY.isoformat(), "3", False),
        (TODAY.isoformat(), "4", False),
        (TODAY.isoformat(), "2", True),
    ]
    for day, quantity, gift in sales:
        sale = client.post(
            "/sales",
            json={
                "date": day,
                "payment": {"kind": "paid", "payment_method_id": 1},
                "lines": [{"product_id": variety_id, "quantity": quantity, "gift": gift}],
            },
        )
        assert sale.status_code == 201, sale.text
    category = client.post("/expense-categories", json={"name": "Varios"}).json()
    expense = client.post(
        "/expenses",
        json={
            "spent_on": TODAY.isoformat(),
            "category_id": category["id"],
            "amount": 300,
            "detail": "gasto",
        },
    )
    assert expense.status_code == 201, expense.text


def test_this_week_and_this_month_carry_the_figures_home_shows(client: TestClient) -> None:
    _seed_week_with_a_gift_a_purchase_an_expense_and_a_payment(client)

    panel = client.get("/panel").json()["periods"]
    analysis = client.get("/analysis").json()
    today_iso = TODAY.isoformat()
    week = next(w for w in analysis["weeks"] if w["first_day"] <= today_iso <= w["last_day"])
    month_row = next(m for m in analysis["months"] if m["month"] == "2026-10")
    header = analysis["month"]

    # The 2 g gifted came out of the one 50 g Lot at 100 per gram.
    gift_cost = {"amount": 200, "any_pending": False, "all_pending": False}
    assert panel["week"]["gift_cost"] == gift_cost
    assert panel["month"]["gift_cost"] == gift_cost
    assert panel["week"]["purchases"] == 5_000
    for analysis_figures, home in ((week, panel["week"]), (month_row, panel["month"])):
        assert analysis_figures["average_sale"] == home["average_sale"] == 2_333
        sold = [{"unit": "gram", "quantity": 7}]
        assert analysis_figures["quantity_sold_by_unit"] == home["quantity_sold_by_unit"] == sold
        assert analysis_figures["gift_cost"]["amount"] == 200
        assert analysis_figures["purchases"] == home["purchases"]
        # Figures Analysis already had keep Home's value.
        assert analysis_figures["cash"] == home["cash"]
        assert analysis_figures["sales"] == home["sales"]
        assert analysis_figures["expenses"] == home["expenses"]
        assert analysis_figures["profit"]["amount"] == home["profit"]
        assert [w["amount"] for w in analysis_figures["withdrawals"]] == [
            w["amount"] for w in home["withdrawals"]
        ]
        assert analysis_figures["shortfall"] is None and home["shortfall"] is None

    home_month = panel["month"]
    assert header["average_sale"] == home_month["average_sale"]
    assert header["quantity_sold_by_unit"] == home_month["quantity_sold_by_unit"]
    assert header["gift_cost"]["amount"] == 200
    # The gifted grams are on the Product rows, which keep their own Unit-bearing figures.
    gifted_rows = [row for row in header["products"] if row["quantity_gifted"] > 0]
    assert [(row["quantity_gifted"], row["unit"]) for row in gifted_rows] == [(2, "gram")]
    assert header["purchases"] == home_month["purchases"] == analysis["month_expenses"]["purchases"]
    assert header["cash"] == home_month["cash"]
    assert header["sales"] == home_month["sales"]


def test_a_late_stock_entry_moves_analysis_purchases_exactly_as_it_moves_home(
    client: TestClient,
) -> None:
    _seed_week_with_a_gift_a_purchase_an_expense_and_a_payment(client)
    variety_id = int(client.get("/panel").json()["stock"][0]["product_id"])
    late = client.post(
        "/stock/entries",
        json={
            "product_id": variety_id,
            "origin": "purchase",
            "quantity": "10",
            "total_cost": 900,
            "date": (TODAY - timedelta(days=1)).isoformat(),
        },
    )
    assert late.status_code == 201, late.text

    panel = client.get("/panel").json()["periods"]
    analysis = client.get("/analysis").json()
    today_iso = TODAY.isoformat()
    week = next(w for w in analysis["weeks"] if w["first_day"] <= today_iso <= w["last_day"])

    assert panel["week"]["purchases"] == 5_900
    assert week["purchases"] == panel["week"]["purchases"]
    assert analysis["month"]["purchases"] == panel["month"]["purchases"]
    assert analysis["month"]["cash"] == panel["month"]["cash"]


def test_an_empty_period_has_no_average_sale_and_a_real_zero_elsewhere(client: TestClient) -> None:
    _seed_week_with_a_gift_a_purchase_an_expense_and_a_payment(client)

    analysis = client.get("/analysis").json()
    empty_week = next(w for w in analysis["weeks"] if w["sales"] == 0)

    assert empty_week["average_sale"] is None
    assert empty_week["quantity_sold_by_unit"] == []
    assert empty_week["gift_cost"] == {"amount": 0, "pending_by_unit": [], "all_pending": False}
    assert empty_week["purchases"] == 0
    assert empty_week["cash"] == 0


def _stock_entry(client: TestClient, variety_id: int, **overrides: Any) -> None:
    body: dict[str, Any] = {"product_id": variety_id, "origin": "purchase", "quantity": "5"}
    body.update(overrides)
    response = client.post("/stock/entries", json=body)
    assert response.status_code == 201, response.text


def _without_unit(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The Panel's stock rows carry `unit` (GH-1470); Análisis's rows never do."""
    return [{key: value for key, value in row.items() if key != "unit"} for row in rows]


def test_analysis_matches_home_after_a_late_entry_an_adjustment_pending_grams_and_a_withdrawal(
    client: TestClient,
) -> None:
    """The draws behind Analysis are the same ones behind Home: a Stock entry dated
    before existing draws (Lot reorder), a negative Adjustment, a Sale line with pending
    grams and a Stock withdrawal all land the same on both."""
    flor = _variety_with_price(client, "Flor", 1_000)
    rama = _variety_with_price(client, "Rama", 800)
    _stock_entry(client, flor, quantity="10", total_cost=2_000, date=TODAY.isoformat())
    _stock_entry(client, rama, quantity="4", total_cost=1_200, date=TODAY.isoformat())
    _stock_entry(client, flor, quantity="-1", origin="adjustment", date=TODAY.isoformat())
    # Wants 6 g of Rama, has 4 g: 2 g pending.
    for variety_id, quantity in ((flor, "3"), (rama, "6")):
        sale = client.post(
            "/sales",
            json={
                "payment": {"kind": "paid", "payment_method_id": 1},
                "lines": [{"product_id": variety_id, "quantity": quantity}],
            },
        )
        assert sale.status_code == 201, sale.text
    withdrawal = client.post(
        "/stock/withdrawals",
        json={
            "reason_id": reason_id(client, "Marketing"),
            "lines": [{"product_id": flor, "quantity": "1"}],
        },
    )
    assert withdrawal.status_code == 201, withdrawal.text
    # A Lot that arrives late, dated before every draw above: it reorders the Lots.
    _stock_entry(
        client,
        flor,
        quantity="5",
        total_cost=500,
        date=(TODAY - timedelta(days=3)).isoformat(),
    )

    panel = client.get("/panel").json()
    analysis = client.get("/analysis").json()
    today_iso = TODAY.isoformat()
    week = next(w for w in analysis["weeks"] if w["first_day"] <= today_iso <= w["last_day"])
    month_row = next(m for m in analysis["months"] if m["month"] == str(TODAY)[:7])
    header = analysis["month"]
    home_week, home_month = panel["periods"]["week"], panel["periods"]["month"]

    for figures, home in ((week, home_week), (month_row, home_month), (header, home_month)):
        assert figures["sales"] == home["sales"]
        assert figures["average_sale"] == home["average_sale"]
        assert figures["quantity_sold_by_unit"] == home["quantity_sold_by_unit"]
        assert figures["gift_cost"]["amount"] == 0
        assert home["gift_cost"] == {"amount": 0, "any_pending": False, "all_pending": False}
        assert figures["purchases"] == home["purchases"]
        assert figures["cash"] == home["cash"]
        assert [w["amount"] for w in figures["withdrawals"]] == [
            w["amount"] for w in home["withdrawals"]
        ]
    assert header["cash"] == home_month["cash"]
    assert week["profit"]["amount"] == home_week["profit"]
    assert month_row["profit"]["amount"] == home_month["profit"]
    assert analysis["stock"] == _without_unit(panel["stock"])


def test_what_you_have_left_lists_every_listed_product_by_name_whatever_the_month(
    client: TestClient,
) -> None:
    negative = _variety_with_price(client, "Negativa", 1_000)
    _stock_entry(client, negative, quantity="2", total_cost=200, date=TODAY.isoformat())
    selling = _variety_with_price(client, "Ventas", 1_000)
    _stock_entry(client, selling, quantity="10", total_cost=1_000, date=TODAY.isoformat())
    _variety_with_price(client, "Sin entradas", 1_000)
    unpriced = client.post("/api/products", json={"name": "Sin precio"}).json()
    hidden = _variety_with_price(client, "Oculta", 1_000)
    _stock_entry(client, hidden, quantity="3", total_cost=300, date=TODAY.isoformat())
    shown = client.put(
        f"/catalog/products/{hidden}",
        json={"shown": False, "emoji": None, "indica_share": None, "aroma": None},
    )
    assert shown.status_code == 200, shown.text
    archived = _variety_with_price(client, "Archivada", 1_000)
    assert client.post(f"/api/products/{archived}/archive").status_code == 200
    # Negativa goes below zero: a Sale line of more than it holds.
    for variety_id, quantity in ((negative, "5"), (selling, "2")):
        sale = client.post(
            "/sales",
            json={
                "payment": {"kind": "paid", "payment_method_id": 1},
                "lines": [{"product_id": variety_id, "quantity": quantity}],
            },
        )
        assert sale.status_code == 201, sale.text

    last_month_day = TODAY.replace(day=1) - timedelta(days=1)
    category = client.post("/expense-categories", json={"name": "Varios"}).json()
    expense = client.post(
        "/expenses",
        json={
            "spent_on": last_month_day.isoformat(),
            "category_id": category["id"],
            "amount": 100,
            "detail": "gasto",
        },
    )
    assert expense.status_code == 201, expense.text

    panel = client.get("/panel").json()
    analysis = client.get("/analysis").json()
    earlier = client.get("/analysis", params={"month": last_month_day.isoformat()[:7]})

    stock = analysis["stock"]
    names = [row["name"] for row in stock]
    assert names == sorted(names, key=str.casefold)
    assert "Archivada" not in names
    assert {"Negativa", "Ventas", "Sin entradas", "Sin precio", "Oculta"} <= set(names)
    by_name = {row["name"]: row for row in stock}
    assert by_name["Negativa"]["quantity"] < 0
    assert by_name["Negativa"]["days_left"] is None
    assert by_name["Sin entradas"]["status"] == "no_entries"
    assert by_name["Sin entradas"]["days_left"] is None
    assert by_name["Ventas"]["days_left"] is not None
    assert by_name["Oculta"]["days_left"] is None
    assert by_name["Sin precio"]["product_id"] == unpriced["id"]
    assert stock == _without_unit(panel["stock"])
    assert earlier.status_code == 200, earlier.text
    assert earlier.json()["stock"] == stock


def _priced_product(client: TestClient, engine: Engine, name: str, unit: Unit) -> int:
    product_id = add_product(engine, CLIENT_EMAIL, name, unit)
    prices = client.post(
        f"/api/products/{product_id}/prices",
        json={"effective_from": "2026-01-01", "list_price": 1_000},
    )
    assert prices.status_code in (200, 201), prices.text
    return product_id


def _gift(client: TestClient, product_id: int, quantity: str) -> None:
    sale = client.post(
        "/sales",
        json={
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": product_id, "quantity": quantity, "gift": True}],
        },
    )
    assert sale.status_code == 201, sale.text


def _current_figures(client: TestClient) -> tuple[dict[str, Any], dict[str, Any]]:
    """Home's week and month, then the matching Analysis week row, month row and header."""
    panel = client.get("/panel").json()["periods"]
    analysis = client.get("/analysis").json()
    today_iso = TODAY.isoformat()
    week = next(w for w in analysis["weeks"] if w["first_day"] <= today_iso <= w["last_day"])
    month_row = next(m for m in analysis["months"] if m["month"] == str(TODAY)[:7])
    return (
        {"week": panel["week"]["gift_cost"], "month": panel["month"]["gift_cost"]},
        {"week": week, "month_row": month_row, "header": analysis["month"]},
    )


def test_a_mixed_unit_business_with_an_archived_gift_gives_home_s_cost_and_pending_by_unit(
    client: TestClient, engine: Engine
) -> None:
    grams = _priced_product(client, engine, "Flor", Unit.GRAM)
    kilos = _priced_product(client, engine, "Harina", Unit.KILOGRAM)
    pieces = _priced_product(client, engine, "Maceta", Unit.UNIT)
    _stock_entry(client, grams, quantity="10", total_cost=1_000, date=TODAY.isoformat())
    _stock_entry(client, kilos, quantity="2", total_cost=400, date=TODAY.isoformat())
    # 4 g costed at 100 each; 5 kg of 2 kg costed, 3 kg pending; 6 u with no Lot at all.
    _gift(client, grams, "4")
    _gift(client, kilos, "5")
    _gift(client, pieces, "6")
    assert client.post(f"/api/products/{pieces}/archive").status_code == 200

    home, rows = _current_figures(client)

    assert home["week"] == {"amount": 800, "any_pending": True, "all_pending": False}
    assert home["month"] == home["week"]
    expected = {
        "amount": 800,
        "pending_by_unit": [
            {"unit": "unit", "quantity": 6},
            {"unit": "kilogram", "quantity": 3},
        ],
        "all_pending": False,
    }
    assert rows["week"]["gift_cost"] == expected
    assert rows["month_row"]["gift_cost"] == expected
    assert rows["header"]["gift_cost"] == expected
    for key, figure in home.items():
        wire = rows["week" if key == "week" else "month_row"]["gift_cost"]
        assert wire["amount"] == figure["amount"]
        assert wire["all_pending"] == figure["all_pending"]
        assert bool(wire["pending_by_unit"]) == figure["any_pending"]
    # The gifted quantities stay on the Product rows, each in its own Unit.
    gifted = {r["name"]: (r["quantity_gifted"], r["unit"]) for r in rows["header"]["products"]}
    assert gifted == {"Flor": (4, "gram"), "Harina": (5, "kilogram"), "Maceta": (6, "unit")}


def test_a_wholly_pending_gift_cost_has_no_amount_and_lists_its_pending_units(
    client: TestClient, engine: Engine
) -> None:
    pieces = _priced_product(client, engine, "Maceta", Unit.UNIT)
    _gift(client, pieces, "6")

    home, rows = _current_figures(client)

    assert home["week"] == {"amount": None, "any_pending": True, "all_pending": True}
    expected = {
        "amount": None,
        "pending_by_unit": [{"unit": "unit", "quantity": 6}],
        "all_pending": True,
    }
    assert rows["week"]["gift_cost"] == expected
    assert rows["month_row"]["gift_cost"] == expected
    assert rows["header"]["gift_cost"] == expected


def test_gifts_only_from_zero_cost_lots_are_a_zero_amount_with_nothing_pending(
    client: TestClient, engine: Engine
) -> None:
    kilos = _priced_product(client, engine, "Harina", Unit.KILOGRAM)
    _stock_entry(client, kilos, origin="harvest", quantity="5", date=TODAY.isoformat())
    _gift(client, kilos, "2")

    home, rows = _current_figures(client)

    assert home["week"] == {"amount": 0, "any_pending": False, "all_pending": False}
    expected = {"amount": 0, "pending_by_unit": [], "all_pending": False}
    assert rows["week"]["gift_cost"] == expected
    assert rows["month_row"]["gift_cost"] == expected
    assert rows["header"]["gift_cost"] == expected


def test_a_business_with_no_gifts_reads_the_money_zero_on_every_figure(
    client: TestClient, engine: Engine
) -> None:
    grams = _priced_product(client, engine, "Flor", Unit.GRAM)
    _stock_entry(client, grams, quantity="10", total_cost=1_000, date=TODAY.isoformat())
    sale = client.post(
        "/sales",
        json={
            "payment": {"kind": "paid", "payment_method_id": 1},
            "lines": [{"product_id": grams, "quantity": "2"}],
        },
    )
    assert sale.status_code == 201, sale.text

    analysis = client.get("/analysis").json()

    zero = {"amount": 0, "pending_by_unit": [], "all_pending": False}
    for figure in (*analysis["weeks"], *analysis["months"], analysis["month"]):
        assert figure["gift_cost"] == zero


def test_the_average_margin_s_pending_lists_a_gram_and_a_liter_entry_never_added(
    client: TestClient, engine: Engine
) -> None:
    grams = _priced_product(client, engine, "Flor", Unit.GRAM)
    liters = _priced_product(client, engine, "Aceite", Unit.LITER)
    _stock_entry(client, grams, quantity="4", total_cost=400, date=TODAY.isoformat())
    _stock_entry(client, liters, quantity="2", total_cost=400, date=TODAY.isoformat())
    # Each sells beyond every Lot: 6 g pending of Flor, 3 L pending of Aceite.
    for product_id, quantity in ((grams, "10"), (liters, "5")):
        sale = client.post(
            "/sales",
            json={
                "payment": {"kind": "paid", "payment_method_id": 1},
                "lines": [{"product_id": product_id, "quantity": quantity}],
            },
        )
        assert sale.status_code == 201, sale.text

    month = client.get("/analysis").json()["month"]

    pending = {row["product_id"]: row["margin"]["pending_quantity"] for row in month["products"]}
    assert pending == {grams: 6, liters: 3}
    assert "pending_quantity" not in month["average_margin"]
    assert month["average_margin"]["pending_quantity_by_unit"] == [
        {"unit": "gram", "quantity": 6.0},
        {"unit": "liter", "quantity": 3.0},
    ]
