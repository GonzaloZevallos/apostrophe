"""A response with a Sale whose payment facts cannot be reconciled leaves one Error
record: through `TestClient`, read from the segment files on disk. The answer and the log
line are the same whether or not the record could be kept."""

import json
import logging
from collections.abc import Callable, Collection, Mapping
from dataclasses import dataclass, replace
from pathlib import Path
from types import SimpleNamespace
from typing import Any, NoReturn

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.error_records.adapters.file_store import FileErrorRecords
from app.sales.adapters.unreconciled import UnreconciledReporter
from app.sales.application.ports import CustomerSettlement, OwingSales
from app.settings import Settings
from tests.conftest import SETTINGS

PRICE = 10_000
DAY = "2026-10-02"
KEY = "save-key-0001"
NOTE = "marked-note"
NAME = "Marked Customer"
PHONE = "11 5555-6666"
# What of the Note, the name and the phone must reach no segment file.
MARKS = ("marked-note", "Marked", "5555", "6666")


@pytest.fixture
def records_dir(tmp_path: Path) -> Path:
    return tmp_path / "records"


@pytest.fixture
def settings(records_dir: Path) -> Settings:
    return replace(SETTINGS, error_records_dir=records_dir)


@pytest.fixture
def money_scale() -> int:
    """What a response leaves does not depend on the scale amounts are stored at."""
    return 2


class Settles:
    """A Settlement that lists exactly `listed`, whatever the ledgers hold: an owing Sale
    it leaves out, or a Sale paid on the spot that it lists as owed, cannot be
    reconciled."""

    def __init__(self, listed: Mapping[int, int]) -> None:
        self._listed = listed

    def still_owing(self, customer_ids: Collection[int]) -> frozenset[int]:
        return frozenset(sale_id for sale_id, owed in self._listed.items() if owed > 0)

    def owed_of(self, customer_ids: Collection[int]) -> Mapping[int, int]:
        return self._listed

    def settlement_of(
        self, customer_id: int, without_sale_id: int | None = None
    ) -> CustomerSettlement:
        return CustomerSettlement(0, self._listed)


def _settle(app: FastAPI, listed: Mapping[int, int]) -> None:
    def factory(session: Session, business_id: int) -> OwingSales:
        return Settles(listed)

    app.state.owing_sales = factory


def _variety(client: TestClient) -> int:
    variety = client.post("/api/products", json={"name": "Lavanda"}).json()
    priced = client.post(
        f"/api/products/{variety['id']}/prices",
        json={"effective_from": "2026-01-01", "list_price": PRICE},
    )
    assert priced.status_code == 201, priced.text
    return int(variety["id"])


def _customer(client: TestClient) -> int:
    response = client.post("/customers", json={"name": NAME, "phone": PHONE, "phone_country": "AR"})
    assert response.status_code == 201, response.text
    return int(response.json()["id"])


def _body(variety: int, customer: int | None, *, on: str = DAY) -> dict[str, Any]:
    """An owing Sale of a Customer, or without one a Sale paid on the spot in cash."""
    body: dict[str, Any] = {
        "date": on,
        "note": NOTE,
        "lines": [{"product_id": variety, "quantity": "1"}],
        "payment": {"kind": "paid", "payment_method_id": 1},
    }
    if customer is not None:
        body["customer_id"] = customer
        body["payment"] = {"kind": "owing"}
    return body


def _record(client: TestClient, body: dict[str, Any]) -> None:
    response = client.post("/sales", json=body)
    assert response.status_code == 201, response.text


def _business_id(engine: Engine) -> int:
    with engine.connect() as connection:
        return int(connection.execute(text("SELECT min(id) FROM business")).scalar_one())


def records(directory: Path) -> list[dict[str, Any]]:
    return [
        json.loads(line)
        for file in sorted(directory.glob("errors-*.jsonl"))
        for line in file.read_text(encoding="ascii").splitlines()
    ]


def _sales_lines(
    caplog: pytest.LogCaptureFixture,
) -> list[tuple[int, str, object, object]]:
    return [
        (r.levelno, r.getMessage(), r.args, r.exc_info)
        for r in caplog.records
        if r.name == "apostrophe.sales"
    ]


def _line(business_id: int, number: int) -> tuple[int, str, object, object]:
    message = f"sale payment facts cannot be reconciled: business {business_id}, sale {number}"
    return (logging.WARNING, message, (business_id, number), None)


def _recorder_lines(caplog: pytest.LogCaptureFixture) -> list[tuple[int, str]]:
    return [
        (r.levelno, r.getMessage()) for r in caplog.records if r.name == "apostrophe.error_records"
    ]


# --- the five responses that carry a Sale --------------------------------------------------


def _lines_out(**extra: Any) -> list[dict[str, Any]]:
    return [
        {
            "product_id": 1,
            "product_name": "Lavanda",
            "quantity": 1.0,
            "unit": "gram",
            "pricing_rule": "list",
            "customer_type_name": None,
            "price_per_gram": PRICE,
            "line_total": PRICE,
            **extra,
        }
    ]


_OWING_ROW: dict[str, Any] = {
    "id": 1,
    "number": 1,
    "date": DAY,
    "customer": {"id": 1, "name": NAME, "vip": False, "type_name": None},
    "shipping_charged": 0,
    "note": NOTE,
    "payment": "owing",
    "payment_method": None,
    "total": PRICE,
    "lines": _lines_out(),
    "still_owing": False,
    "payment_state": None,
    "still_owed": None,
    "paid": None,
}

_DETAIL: dict[str, Any] = {
    **_OWING_ROW,
    "customer": {"id": 1, "name": NAME, "vip": False},
    "lines": _lines_out(cost={"costed": None, "pending_quantity": 1.0}),
    "total_quantity": 1.0,
    "total_quantity_by_unit": [{"unit": "gram", "quantity": 1.0}],
    "bill": None,
    "void_effect": {"on_the_spot": None, "balance_after": None},
}

_ASSIGNED_ROW: dict[str, Any] = {
    **_OWING_ROW,
    "payment": "paid",
    "payment_method": {"id": 1, "name": "Cash", "icon": "banknote"},
    "still_owing": True,
}


@dataclass(frozen=True)
class Request:
    method: str
    url: str
    json: dict[str, Any] | None = None

    def send(self, client: TestClient) -> Any:
        return client.request(self.method, self.url, json=self.json)


@dataclass(frozen=True)
class BrokenResponse:
    """A response that carries a broken Sale: `arrange` does the setup, breaks the Sale
    and answers the request under test."""

    arrange: Callable[[TestClient, FastAPI], Request]
    status: int
    body: Any
    route: str


def _an_owing_sale(client: TestClient, app: FastAPI, then: Request) -> Request:
    _record(client, _body(_variety(client), _customer(client)))
    _settle(app, {})
    return then


def _list(client: TestClient, app: FastAPI) -> Request:
    return _an_owing_sale(client, app, Request("GET", "/sales"))


def _detail(client: TestClient, app: FastAPI) -> Request:
    return _an_owing_sale(client, app, Request("GET", "/sales/1"))


def _assign(client: TestClient, app: FastAPI) -> Request:
    _record(client, _body(_variety(client), None))
    customer = _customer(client)
    _settle(app, {1: 50})
    return Request("PUT", "/sales/1/customer", {"customer_id": customer})


def _save(client: TestClient, app: FastAPI) -> Request:
    body = _body(_variety(client), _customer(client))
    _settle(app, {})
    return Request("POST", "/sales", body)


def _keyed_save(client: TestClient, app: FastAPI) -> Request:
    body = _body(_variety(client), _customer(client))
    _settle(app, {})
    return Request("POST", "/sales", {**body, "save_key": KEY})


PATHS = [
    pytest.param(BrokenResponse(_list, 200, [_OWING_ROW], "/sales"), id="list"),
    pytest.param(BrokenResponse(_detail, 200, _DETAIL, "/sales/{sale_id}"), id="detail"),
    pytest.param(
        BrokenResponse(_assign, 200, _ASSIGNED_ROW, "/sales/{sale_id}/customer"), id="assign"
    ),
    pytest.param(BrokenResponse(_save, 201, _OWING_ROW, "/sales"), id="save"),
    pytest.param(BrokenResponse(_keyed_save, 201, _OWING_ROW, "/sales"), id="keyed-save"),
]


# --- the cases of the recording -------------------------------------------------------


def fails(*args: object) -> NoReturn:
    raise ValueError("cannot")


def recorder_works(app: FastAPI, monkeypatch: pytest.MonkeyPatch) -> None:
    pass


def store_fails(app: FastAPI, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(FileErrorRecords, "append", fails)


def port_raises(app: FastAPI, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(app.state, "sales_unexpected_states", SimpleNamespace(record=fails))


def port_is_missing(app: FastAPI, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delattr(app.state, "sales_unexpected_states")


def route_lookup_raises(app: FastAPI, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(app.state, "route_templates", None)


def route_is_not_in_the_map(app: FastAPI, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(app.state, "route_templates", {})


NOT_KEPT = (logging.WARNING, "an Error record was not kept")


@pytest.mark.parametrize(
    ("case", "kept", "warnings"),
    [
        (recorder_works, 1, []),
        (store_fails, 0, [NOT_KEPT]),
        (port_raises, 0, []),
        (port_is_missing, 0, []),
        (route_lookup_raises, 0, []),
        (route_is_not_in_the_map, 0, []),
    ],
)
@pytest.mark.parametrize("path", PATHS)
def test_a_broken_sale_answers_and_logs_the_same_whether_or_not_it_is_recorded(
    path: BrokenResponse,
    case: Callable[[FastAPI, pytest.MonkeyPatch], None],
    kept: int,
    warnings: list[tuple[int, str]],
    app: FastAPI,
    client: TestClient,
    engine: Engine,
    records_dir: Path,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    request = path.arrange(client, app)
    case(app, monkeypatch)
    assert records(records_dir) == []
    caplog.clear()

    response = request.send(client)

    line = _line(_business_id(engine), 1)
    assert (response.status_code, response.json()) == (path.status, path.body)
    assert _sales_lines(caplog) == [line]
    assert _recorder_lines(caplog) == warnings
    stored = records(records_dir)
    assert len(stored) == kept
    for record in stored:
        assert set(record) == {"when", "release", "kind", "place", "route"}
        assert (record["kind"], record["place"], record["route"]) == (
            "UnreconciledSale",
            "app.sales.application.sale_bill.view_payment",
            path.route,
        )
    segments = "".join(file.read_text() for file in records_dir.glob("errors-*.jsonl"))
    assert not [mark for mark in MARKS if mark in segments]

    if request.json is None or "save_key" not in request.json:
        return
    replayed = request.send(client)

    assert (replayed.status_code, replayed.content) == (response.status_code, response.content)
    assert records(records_dir) == stored
    assert _sales_lines(caplog) == [line]
    assert _recorder_lines(caplog) == warnings
    # Read last: the list renders the broken Sale and adds its own line and record.
    assert len(client.get("/sales").json()) == 1


def test_a_list_with_several_broken_sales_leaves_one_record_and_a_line_per_sale(
    app: FastAPI,
    client: TestClient,
    engine: Engine,
    records_dir: Path,
    caplog: pytest.LogCaptureFixture,
) -> None:
    variety = _variety(client)
    customer = _customer(client)
    # Row order (date, newest first) is neither the order of recording nor its reverse.
    for day in ("2026-10-02", "2026-09-30", "2026-10-01"):
        _record(client, _body(variety, customer, on=day))
    _settle(app, {})
    caplog.clear()

    listed = client.get("/sales")

    assert [sale["number"] for sale in listed.json()] == [1, 3, 2]
    business_id = _business_id(engine)
    assert _sales_lines(caplog) == [_line(business_id, number) for number in (1, 3, 2)]
    assert [record["route"] for record in records(records_dir)] == ["/sales"]


@pytest.mark.parametrize("case", [recorder_works, port_is_missing, route_lookup_raises])
def test_a_healthy_read_leaves_no_record_and_no_line(
    case: Callable[[FastAPI, pytest.MonkeyPatch], None],
    app: FastAPI,
    client: TestClient,
    records_dir: Path,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    _record(client, _body(_variety(client), _customer(client)))
    case(app, monkeypatch)
    caplog.clear()

    listed = client.get("/sales")
    detail = client.get("/sales/1")

    assert (listed.status_code, detail.status_code) == (200, 200)
    assert detail.json()["payment_state"] == "unpaid"
    assert _sales_lines(caplog) == []
    assert _recorder_lines(caplog) == []
    assert records(records_dir) == []


class UntouchableScope(dict[str, Any]):
    def __getitem__(self, key: str) -> NoReturn:
        pytest.fail(f"the scope was read: {key}")

    def get(self, key: str, default: object = None) -> NoReturn:
        pytest.fail(f"the scope was read: {key}")


def test_reporting_no_sale_touches_nothing(caplog: pytest.LogCaptureFixture) -> None:
    UnreconciledReporter(UntouchableScope(), 1).report([])

    assert _sales_lines(caplog) == []
