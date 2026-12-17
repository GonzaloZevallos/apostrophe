"""Every Stock response carries the Product's own `unit` (GH-390 part 9), and `GET /stock`
adds a `total_by_unit` list that never adds two Units. Over the real adapters, with a gram,
a kilogram and a unit Product, each created with its Unit explicitly."""

from collections.abc import Collection
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine

from app.shared.unit import Unit
from app.stock.application import manage_withdrawals
from app.stock.application.errors import UnitMissing
from app.stock.application.ports import WithdrawalMovement
from app.stock.application.variety_use import require_units
from app.stock.domain.withdrawal import Withdrawal, WithdrawalLine
from app.stock.domain.withdrawal_reason import ReasonName
from app.stock.domain.withdrawal_reason import WithdrawalReason as ReasonEntity
from tests.conftest import CLIENT_EMAIL, add_product, reason_id
from tests.contract_shapes import assert_matches_fixture
from tests.fakes.archive import archive_by_hand
from tests.fakes.transaction import RecordingTransaction


def _entry(client: TestClient, product_id: int, quantity: str) -> Any:
    return client.post(
        "/stock/entries",
        json={"product_id": product_id, "origin": "opening_stock", "quantity": quantity},
    )


def _three(engine: Engine) -> tuple[int, int, int]:
    grams = add_product(engine, CLIENT_EMAIL, "Flor", Unit.GRAM)
    kilos = add_product(engine, CLIENT_EMAIL, "Harina", Unit.KILOGRAM)
    pieces = add_product(engine, CLIENT_EMAIL, "Maceta", Unit.UNIT)
    return grams, kilos, pieces


def test_get_stock_answers_each_row_and_entry_with_its_own_unit(
    client: TestClient, engine: Engine
) -> None:
    grams, kilos, pieces = _three(engine)
    for product_id, quantity in ((grams, "10"), (kilos, "2.5"), (pieces, "4")):
        assert _entry(client, product_id, quantity).status_code == 201

    body = client.get("/stock").json()

    expected = {grams: "gram", kilos: "kilogram", pieces: "unit"}
    assert {row["product_id"]: row["unit"] for row in body["products"]} == expected
    assert {entry["product_id"]: entry["unit"] for entry in body["entries"]} == expected
    assert body["total"] == 16.5


def test_total_by_unit_follows_the_unit_order_and_never_adds_across_units(
    client: TestClient, engine: Engine
) -> None:
    grams, kilos, pieces = _three(engine)
    other_kilos = add_product(engine, CLIENT_EMAIL, "Azucar", Unit.KILOGRAM)
    add_product(engine, CLIENT_EMAIL, "Vacia", Unit.LITER)
    for product_id, quantity in (
        (kilos, "2.5"),
        (grams, "10"),
        (pieces, "4"),
        (other_kilos, "1.25"),
    ):
        assert _entry(client, product_id, quantity).status_code == 201

    body = client.get("/stock").json()

    assert body["total_by_unit"] == [
        {"unit": "unit", "quantity": 4.0},
        {"unit": "gram", "quantity": 10.0},
        {"unit": "kilogram", "quantity": 3.75},
    ]
    assert "total" in body


def test_an_archived_products_stock_is_counted_in_its_own_unit(
    client: TestClient, engine: Engine
) -> None:
    _, kilos, pieces = _three(engine)
    assert _entry(client, kilos, "2.5").status_code == 201
    assert _entry(client, pieces, "4").status_code == 201
    archive_by_hand(engine, kilos)

    listed = client.get("/stock").json()
    archived = client.get("/stock", params={"archived": "true"}).json()

    assert listed["total_by_unit"] == [
        {"unit": "unit", "quantity": 4.0},
        {"unit": "kilogram", "quantity": 2.5},
    ]
    assert [(row["product_id"], row["unit"]) for row in archived["products"]] == [
        (kilos, "kilogram")
    ]
    assert archived["total_by_unit"] == listed["total_by_unit"]


def test_an_entry_answers_with_its_products_unit_on_post_get_and_put(
    client: TestClient, engine: Engine
) -> None:
    _, kilos, pieces = _three(engine)

    created = _entry(client, kilos, "2.5")
    fetched = client.get(f"/stock/entries/{created.json()['id']}")
    edited = client.put(
        f"/stock/entries/{created.json()['id']}",
        json={"product_id": kilos, "origin": "opening_stock", "quantity": "3"},
    )
    on_pieces = _entry(client, pieces, "2")

    assert created.json()["unit"] == "kilogram"
    assert fetched.json()["unit"] == "kilogram"
    assert edited.json()["unit"] == "kilogram"
    assert on_pieces.json()["unit"] == "unit"


def test_the_movements_of_a_product_carry_its_unit(client: TestClient, engine: Engine) -> None:
    _, kilos, _ = _three(engine)
    assert _entry(client, kilos, "5").status_code == 201
    withdrawn = client.post(
        "/stock/withdrawals",
        json={
            "reason_id": reason_id(client, "Marketing"),
            "lines": [{"product_id": kilos, "quantity": "1.5"}],
        },
    )
    assert withdrawn.status_code == 201

    movements = client.get(f"/stock/products/{kilos}/movements").json()

    assert sorted(m["kind"] for m in movements) == ["entry", "withdrawal"]
    assert [m["unit"] for m in movements] == ["kilogram", "kilogram"]


def test_each_withdrawal_line_carries_its_own_unit_and_the_total_stays(
    client: TestClient, engine: Engine
) -> None:
    _, kilos, pieces = _three(engine)
    for product_id in (kilos, pieces):
        assert _entry(client, product_id, "10").status_code == 201
    body = {
        "reason_id": reason_id(client, "Marketing"),
        "lines": [
            {"product_id": pieces, "quantity": "2"},
            {"product_id": kilos, "quantity": "1.5"},
        ],
    }

    created = client.post("/stock/withdrawals", json=body)
    fetched = client.get(f"/stock/withdrawals/{created.json()['id']}")
    edited = client.put(f"/stock/withdrawals/{created.json()['id']}", json=body)

    for response in (created, fetched, edited):
        assert response.status_code in (200, 201)
        assert [(line["product_id"], line["unit"]) for line in response.json()["lines"]] == [
            (pieces, "unit"),
            (kilos, "kilogram"),
        ]
        assert "total_quantity" not in response.json()
        assert response.json()["total_quantity_by_unit"] == [
            {"unit": "unit", "quantity": 2},
            {"unit": "kilogram", "quantity": 1.5},
        ]


def test_the_threshold_answers_with_the_products_unit(client: TestClient, engine: Engine) -> None:
    _, kilos, _ = _three(engine)

    response = client.put(f"/stock/products/{kilos}/threshold", json={"quantity": "2.5"})

    assert response.status_code == 200
    assert response.json()["unit"] == "kilogram"


def test_another_businesss_product_is_still_not_found(
    client: TestClient, other_client: TestClient, engine: Engine
) -> None:
    kilos = add_product(engine, CLIENT_EMAIL, "Harina", Unit.KILOGRAM)
    threshold = other_client.put(f"/stock/products/{kilos}/threshold", json={"quantity": "2"})

    assert threshold.status_code == 404
    assert other_client.get(f"/stock/products/{kilos}/movements").status_code == 404
    assert _entry(other_client, kilos, "1").status_code == 404


class _Catalog:
    """Variety 1 has a Unit; the port leaves every other id out."""

    def exists(self, variety_id: int) -> bool:
        return variety_id == 1

    def usable(self, variety_id: int) -> bool:
        return variety_id == 1

    def units(self, variety_ids: Collection[int]) -> dict[int, Unit]:
        return {variety_id: Unit.KILOGRAM for variety_id in variety_ids if variety_id == 1}

    def archived_ids(self) -> list[int]:
        return []

    def listed_ids(self) -> list[int]:
        return [1]

    def names(self) -> dict[int, str]:
        return {1: "Harina"}


def test_require_units_answers_every_id_with_its_unit() -> None:
    assert require_units(_Catalog(), [1]) == {1: Unit.KILOGRAM}


def test_require_units_raises_unit_missing_for_an_id_the_port_leaves_out() -> None:
    with pytest.raises(UnitMissing):
        require_units(_Catalog(), [1, 2])


def _withdrawal_body(client: TestClient, lines: list[tuple[int, str]]) -> dict[str, Any]:
    return {
        "reason_id": reason_id(client, "Marketing"),
        "lines": [
            {"product_id": product_id, "quantity": quantity} for product_id, quantity in lines
        ],
    }


def _by_unit(client: TestClient, lines: list[tuple[int, str]]) -> list[list[dict[str, Any]]]:
    """The `total_quantity_by_unit` of the record, read and edit answers to the same
    body, each checked against the `withdrawal` fixture."""
    body = _withdrawal_body(client, lines)
    created = client.post("/stock/withdrawals", json=body)
    fetched = client.get(f"/stock/withdrawals/{created.json()['id']}")
    edited = client.put(f"/stock/withdrawals/{created.json()['id']}", json=body)
    totals = []
    for response in (created, fetched, edited):
        assert response.status_code in (200, 201), response.text
        assert_matches_fixture(response.json(), "withdrawal")
        totals.append(response.json()["total_quantity_by_unit"])
    return totals


def test_a_gram_only_withdrawal_totals_in_grams_on_record_read_and_edit(
    client: TestClient, engine: Engine
) -> None:
    grams, _, _ = _three(engine)

    totals = _by_unit(client, [(grams, "2.5")])

    assert totals == [[{"unit": "gram", "quantity": 2.5}]] * 3


def test_a_kilogram_line_and_a_unit_line_are_two_entries_in_enum_order_never_added(
    client: TestClient, engine: Engine
) -> None:
    _, kilos, pieces = _three(engine)

    totals = _by_unit(client, [(kilos, "1.5"), (pieces, "2")])

    expected = [{"unit": "unit", "quantity": 2.0}, {"unit": "kilogram", "quantity": 1.5}]
    assert totals == [expected] * 3


def test_two_lines_in_the_same_unit_are_one_summed_entry(
    client: TestClient, engine: Engine
) -> None:
    _, kilos, _ = _three(engine)
    other_kilos = add_product(engine, CLIENT_EMAIL, "Azucar", Unit.KILOGRAM)

    totals = _by_unit(client, [(kilos, "1.5"), (other_kilos, "0.25"), (kilos, "1")])

    assert totals == [[{"unit": "kilogram", "quantity": 2.75}]] * 3


def test_a_line_whose_product_was_archived_afterwards_counts_in_its_own_unit(
    client: TestClient, engine: Engine
) -> None:
    _, kilos, pieces = _three(engine)
    created = client.post("/stock/withdrawals", json=_withdrawal_body(client, [(kilos, "1.5")]))
    archive_by_hand(engine, kilos)

    fetched = client.get(f"/stock/withdrawals/{created.json()['id']}")
    edited = client.put(
        f"/stock/withdrawals/{created.json()['id']}",
        json=_withdrawal_body(client, [(kilos, "1.5"), (pieces, "2")]),
    )

    assert_matches_fixture(fetched.json(), "withdrawal")
    assert fetched.json()["total_quantity_by_unit"] == [{"unit": "kilogram", "quantity": 1.5}]
    assert edited.status_code == 200, edited.text
    assert_matches_fixture(edited.json(), "withdrawal")
    assert edited.json()["total_quantity_by_unit"] == [
        {"unit": "unit", "quantity": 2.0},
        {"unit": "kilogram", "quantity": 1.5},
    ]


def test_pin_the_movements_of_a_kilogram_product_match_the_movements_fixture(
    client: TestClient, engine: Engine
) -> None:
    _, kilos, _ = _three(engine)
    assert _entry(client, kilos, "5").status_code == 201
    withdrawn = client.post("/stock/withdrawals", json=_withdrawal_body(client, [(kilos, "1.5")]))
    assert withdrawn.status_code == 201

    movements = client.get(f"/stock/products/{kilos}/movements").json()

    assert_matches_fixture(movements, "movements")
    assert {row["unit"] for row in movements} == {"kilogram"}


@pytest.mark.parametrize(
    ("product_unit", "quantity", "total_cost", "per_gram"),
    [(Unit.KILOGRAM, "1.25", 5_000, 4_000), (Unit.UNIT, "3", 900, 300)],
)
def test_pin_cost_per_gram_divides_by_whole_units(
    client: TestClient,
    engine: Engine,
    product_unit: Unit,
    quantity: str,
    total_cost: int,
    per_gram: int,
) -> None:
    product_id = add_product(engine, CLIENT_EMAIL, "Compra", product_unit)

    response = client.post(
        "/stock/entries",
        json={
            "product_id": product_id,
            "origin": "purchase",
            "quantity": quantity,
            "total_cost": total_cost,
        },
    )

    assert response.status_code == 201, response.text
    assert response.json()["cost_per_gram"] == per_gram


class _CatalogMissingTwo(_Catalog):
    """Varieties 1 and 2 exist and are usable, but the port has a Unit only for 1."""

    def exists(self, variety_id: int) -> bool:
        return variety_id in (1, 2)

    def usable(self, variety_id: int) -> bool:
        return variety_id in (1, 2)

    def names(self) -> dict[int, str]:
        return {1: "Harina", 2: "Azucar"}


_RECORDED_AT = datetime(2026, 10, 2, 12, 0, tzinfo=UTC)
_TODAY = date(2026, 10, 2)


class _Reasons:
    """Only `get` is read by the withdrawal use cases; the rest of the port is unused."""

    def all(self) -> list[ReasonEntity]:
        return [self._reason]

    def get(self, reason_id: int) -> ReasonEntity | None:
        return self._reason

    def add(self, name: ReasonName, position: int) -> ReasonEntity:
        raise NotImplementedError

    def save(self, reason: ReasonEntity) -> ReasonEntity:
        raise NotImplementedError

    def reorder(self, reason_ids: list[int]) -> None:
        raise NotImplementedError

    def count(self) -> int:
        return 1

    def has_withdrawals(self, reason_id: int) -> bool:
        return False

    def remove(self, reason_id: int) -> bool:
        raise NotImplementedError

    _reason = ReasonEntity(1, ReasonName("Marketing"), 0)


class _Withdrawals:
    def __init__(self) -> None:
        self.writes = 0
        self.stored = Withdrawal(
            1, _TODAY, None, (WithdrawalLine.of(1, "1"), WithdrawalLine.of(2, "1")), _RECORDED_AT, 7
        )

    def by_id(self, withdrawal_id: int) -> Withdrawal | None:
        return self.stored

    def add(self, withdrawal: Withdrawal) -> Withdrawal:
        self.writes += 1
        return withdrawal

    def replace(self, withdrawal: Withdrawal) -> Withdrawal:
        self.writes += 1
        return withdrawal

    def remove(self, withdrawal_id: int) -> None:
        raise NotImplementedError

    def movements_of(self, variety_id: int) -> list[WithdrawalMovement]:
        return []


def test_record_and_edit_raise_unit_missing_before_any_write_or_commit() -> None:
    withdrawals = _Withdrawals()
    transaction = RecordingTransaction()
    lines = [(1, Decimal("1")), (2, Decimal("1"))]

    with pytest.raises(UnitMissing):
        manage_withdrawals.record_withdrawal(
            withdrawals,
            _CatalogMissingTwo(),
            _Reasons(),
            transaction,
            reason_id=1,
            withdrawn_on=_TODAY,
            note=None,
            lines=lines,
            today=_TODAY,
            now=_RECORDED_AT,
        )
    with pytest.raises(UnitMissing):
        manage_withdrawals.edit_withdrawal(
            withdrawals,
            _CatalogMissingTwo(),
            _Reasons(),
            transaction,
            7,
            reason_id=1,
            withdrawn_on=_TODAY,
            note=None,
            lines=lines,
            today=_TODAY,
        )

    assert (withdrawals.writes, transaction.commits) == (0, 0)


def test_read_withdrawal_raises_unit_missing() -> None:
    with pytest.raises(UnitMissing):
        manage_withdrawals.read_withdrawal(
            _Withdrawals(),
            _CatalogMissingTwo(),
            _Reasons(),
            7,
        )
