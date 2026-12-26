"""`POST /error-reports` through `TestClient`, over a temporary records directory."""

import json
import logging
from collections.abc import Iterator
from dataclasses import replace
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from httpx2 import Response
from sqlalchemy.engine import Engine

from app.error_records.adapters.file_store import FileErrorRecords
from app.error_records.adapters.place_table_files import PlaceTableFiles
from app.error_records.domain.front_report import Frame
from app.settings import Settings
from tests.conftest import FRONT_HEADERS, NOW, SETTINGS, MovableClock, open_business

URL = "/error-reports"
MARKER = "zz-front-report-marker"
# Not the release the reports below carry.
SERVER_RELEASE = "fedcba9"
FRAME: dict[str, Any] = {"chunk": "index-Bx1_a9.js", "line": 12, "column": 40}
REPORT: dict[str, Any] = {
    "kind": "TypeError",
    "route": "/sales/:id",
    "release": "0123abc",
    "frames": [FRAME],
}


@pytest.fixture
def records_dir(tmp_path: Path) -> Path:
    return tmp_path / "records"


@pytest.fixture
def settings(records_dir: Path) -> Settings:
    return replace(SETTINGS, error_records_dir=records_dir, release=SERVER_RELEASE)


@pytest.fixture
def money_scale() -> int:
    """No amount is involved."""
    return 2


@pytest.fixture
def answering(app: FastAPI, client: TestClient) -> Iterator[TestClient]:
    """The signed-in client, answering a server error instead of raising it."""
    with TestClient(app, raise_server_exceptions=False, headers=dict(client.headers)) as other:
        yield other


def stored(directory: Path) -> str:
    return "".join(f.read_text("ascii") for f in sorted(directory.glob("errors-*.jsonl")))


def records(directory: Path) -> list[dict[str, str]]:
    """Each record without its time."""
    lines = [json.loads(line) for line in stored(directory).splitlines()]
    return [{key: value for key, value in line.items() if key != "when"} for line in lines]


def record(route: str = "/sales/:id", release: str = "0123abc") -> dict[str, str]:
    return {"release": release, "kind": "TypeError", "place": "unmapped", "route": route}


def assert_accepted(answer: Response) -> None:
    assert (answer.status_code, answer.content) == (204, b"")


def assert_invalid(answer: Response) -> None:
    assert (answer.status_code, answer.json()["code"]) == (422, "RequestInvalid")


def test_without_a_session_a_report_is_refused(app: FastAPI, records_dir: Path) -> None:
    with TestClient(app, headers=FRONT_HEADERS) as anonymous:
        assert anonymous.post(URL, json=REPORT).status_code == 401

    assert records(records_dir) == []


@pytest.mark.parametrize("frames", [[FRAME] * 10, []], ids=["ten frames", "no frames"])
def test_a_report_leaves_one_record_with_its_own_release(
    client: TestClient, records_dir: Path, frames: list[dict[str, Any]]
) -> None:
    assert_accepted(client.post(URL, json={**REPORT, "frames": frames}))

    assert records(records_dir) == [record()]


def test_the_limits_per_business_and_per_installation(
    client: TestClient, engine: Engine, clock: MovableClock, records_dir: Path
) -> None:
    first = client.headers["Authorization"]
    others = [
        f"Bearer {open_business(client, engine, clock, f'Business {n}', f'{n}@example.com')}"
        for n in range(5)
    ]
    client.cookies.clear()

    def send(session: str, times: int) -> int:
        """Reports `times` times and answers how many records there are after it."""
        for _ in range(times):
            assert_accepted(client.post(URL, json=REPORT, headers={"Authorization": session}))
        return len(records(records_dir))

    assert send(first, 61) == 60
    assert send(others[0], 1) == 61
    clock.set(NOW + timedelta(minutes=10))
    assert send(first, 1) == 62
    assert send(others[0], 58) == 120
    for session in others[1:4]:
        send(session, 60)
    assert send(others[4], 1) == 300

    clock.set(NOW + timedelta(hours=1))
    assert send(others[4], 1) == 301


def test_a_refused_report_does_not_count(client: TestClient, records_dir: Path) -> None:
    for _ in range(60):
        assert_invalid(client.post(URL, json={**REPORT, "kind": "NetworkError"}))
    for _ in range(60):
        assert_accepted(client.post(URL, json=REPORT))

    assert len(records(records_dir)) == 60


def test_a_store_that_fails_changes_nothing_in_the_answer(
    answering: TestClient,
    records_dir: Path,
    monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    def full_disk(*args: object) -> None:
        raise OSError(MARKER)

    monkeypatch.setattr(FileErrorRecords, "append", full_disk)

    assert_accepted(answering.post(URL, json=REPORT))

    assert records(records_dir) == []
    logged = [r.getMessage() for r in caplog.records if r.levelno >= logging.WARNING]
    assert logged == ["an Error record was not kept"]
    assert MARKER not in caplog.text


def without(field: str) -> dict[str, Any]:
    return {key: value for key, value in REPORT.items() if key != field}


def with_frame(**changes: object) -> dict[str, Any]:
    return {**REPORT, "frames": [{**FRAME, **changes}]}


@pytest.mark.parametrize(
    "body",
    [
        *({**REPORT, "kind": kind} for kind in ("Custom", "NetworkError", "AbortError")),
        {**REPORT, "frames": [FRAME] * 11},
        *(without(field) for field in REPORT),
        *({**REPORT, "frames": [{k: v for k, v in FRAME.items() if k != f}]} for f in FRAME),
        {**REPORT, "release": 123},
        {**REPORT, "route": None},
        with_frame(chunk="assets/index.js"),
        *(with_frame(line=line) for line in ("3", True, 3.0, -1)),
        with_frame(column="3"),
    ],
)
def test_a_report_that_breaks_a_rule_is_invalid(
    answering: TestClient, records_dir: Path, body: dict[str, Any]
) -> None:
    assert_invalid(answering.post(URL, json=body))

    assert records(records_dir) == []


def test_a_very_long_list_of_invalid_frames_answers_one_error(
    answering: TestClient, records_dir: Path
) -> None:
    frames = [{"chunk": MARKER, "line": MARKER, "column": MARKER}] * 1_000

    answer = answering.post(URL, json={**REPORT, "frames": frames})

    assert_invalid(answer)
    (error,) = answer.json()["detail"]
    assert error["msg"] == "List should have at most 10 items after validation, not 1000"
    assert MARKER not in answer.text
    assert records(records_dir) == []


@pytest.mark.parametrize(
    ("body", "expected"),
    [
        ({**REPORT, "route": f"/{MARKER}", "release": MARKER}, record("", "unknown")),
        (with_frame(chunk=f"{MARKER}.js"), record()),
        ({**with_frame(**{MARKER: MARKER}), MARKER: MARKER}, record()),
    ],
    ids=["route and release", "chunk name", "extra fields"],
)
def test_marked_data_in_an_accepted_report_goes_nowhere(
    client: TestClient,
    records_dir: Path,
    caplog: pytest.LogCaptureFixture,
    body: dict[str, Any],
    expected: dict[str, str],
) -> None:
    caplog.set_level(logging.DEBUG)

    assert_accepted(client.post(URL, json=body))

    assert records(records_dir) == [expected]
    assert MARKER not in stored(records_dir) + caplog.text


@pytest.mark.parametrize(
    "body",
    [{**REPORT, "kind": MARKER}, with_frame(chunk=f"{MARKER}/x.js")],
    ids=["kind", "chunk"],
)
def test_marked_data_in_an_invalid_report_is_not_echoed(
    client: TestClient,
    records_dir: Path,
    caplog: pytest.LogCaptureFixture,
    body: dict[str, Any],
) -> None:
    caplog.set_level(logging.DEBUG)

    answer = client.post(URL, json=body)

    assert_invalid(answer)
    refusal = "Value error, a Front report field does not have the accepted shape"
    assert answer.json()["detail"][0]["msg"] == refusal
    assert MARKER not in answer.text + stored(records_dir) + caplog.text


def post_bytes(client: TestClient, content: bytes) -> Response:
    return client.post(URL, content=content, headers={"Content-Type": "application/json"})


def with_surrogate(body: dict[str, Any]) -> bytes:
    """`body` as JSON with every "?" sent as the escape of a lone surrogate."""
    return json.dumps(body).replace("?", "\\ud800").encode("ascii")


@pytest.mark.parametrize(
    ("body", "status", "expected"),
    [
        ({**REPORT, "?": "?"}, 204, [record()]),
        (with_frame(**{"?": "?"}), 204, [record()]),
        ({**REPORT, "kind": "?"}, 422, []),
        (with_frame(chunk="?.js"), 422, []),
        ({**REPORT, "route": "?"}, 204, [record(route="")]),
        ({**REPORT, "release": "?"}, 204, [record(release="unknown")]),
    ],
    ids=["body key", "frame key", "kind", "chunk", "route", "release"],
)
def test_a_lone_surrogate_never_fails_the_api(
    answering: TestClient,
    records_dir: Path,
    body: dict[str, Any],
    status: int,
    expected: list[dict[str, str]],
) -> None:
    content = with_surrogate(body)
    assert b"\\ud800" in content

    assert post_bytes(answering, content).status_code == status

    assert records(records_dir) == expected


def test_a_body_that_cannot_be_read_keeps_its_answer(
    answering: TestClient, records_dir: Path
) -> None:
    assert_invalid(post_bytes(answering, b'{"kind":'))
    not_utf_8 = post_bytes(answering, b'{"kind":"\xff"}')

    assert not_utf_8.status_code == 400
    assert not_utf_8.json() == {"detail": "There was an error parsing the body"}
    assert records(records_dir) == []


STOCK = "src/api/stock.ts#getStock"
SALE = "src/sales/Sale.tsx#Sale"
CHUNK = FRAME["chunk"]
TABLE = {"places": [STOCK, SALE], "lines": {"12": [[0, 0], [100, 1]]}}


class TestWithPlaceTables:
    """The same endpoint over a temporary place tables directory."""

    @pytest.fixture
    def tables_dir(self, tmp_path: Path) -> Path:
        directory = tmp_path / "web" / "place-tables"
        directory.mkdir(parents=True)
        (directory / f"{CHUNK}.json").write_text(json.dumps(TABLE), encoding="utf-8")
        return directory

    @pytest.fixture
    def settings(self, records_dir: Path, tables_dir: Path) -> Settings:
        web_dist = tables_dir.parent / "dist"
        web_dist.mkdir()
        (web_dist / "index.html").write_text(
            '<html lang="en"><body>shell</body></html>', encoding="utf-8"
        )
        return replace(
            SETTINGS,
            error_records_dir=records_dir,
            release=SERVER_RELEASE,
            place_tables_dir=tables_dir,
            web_dist=web_dist,
        )

    def test_errors_at_different_places_are_stored_with_their_source(
        self, client: TestClient, records_dir: Path
    ) -> None:
        assert_accepted(client.post(URL, json=REPORT))
        assert_accepted(client.post(URL, json=with_frame(column=100)))

        assert [stored["place"] for stored in records(records_dir)] == [STOCK, SALE]

    def test_a_damaged_table_changes_nothing_but_the_place(
        self,
        answering: TestClient,
        records_dir: Path,
        tables_dir: Path,
        caplog: pytest.LogCaptureFixture,
    ) -> None:
        (tables_dir / f"{CHUNK}.json").write_text(MARKER, encoding="utf-8")

        assert_accepted(answering.post(URL, json=REPORT))

        assert records(records_dir) == [record()]
        assert [r for r in caplog.records if r.levelno >= logging.WARNING] == []
        assert MARKER not in caplog.text

    @pytest.mark.parametrize(
        "chunk", ["../x.js", f"{MARKER}/x.js", f"..{MARKER}.js"], ids=["up", "path", "dots"]
    )
    def test_a_chunk_that_is_not_a_file_name_opens_no_table(
        self,
        client: TestClient,
        records_dir: Path,
        caplog: pytest.LogCaptureFixture,
        monkeypatch: pytest.MonkeyPatch,
        chunk: str,
    ) -> None:
        opened: list[Frame] = []
        monkeypatch.setattr(
            PlaceTableFiles, "table_for", lambda self, frame: opened.append(frame)
        )
        caplog.set_level(logging.DEBUG)

        answer = client.post(URL, json=with_frame(chunk=chunk))

        assert_invalid(answer)
        assert opened == []
        assert records(records_dir) == []
        assert chunk not in answer.text + caplog.text

    def test_marked_data_as_a_chunk_name_goes_nowhere(
        self, client: TestClient, records_dir: Path, caplog: pytest.LogCaptureFixture
    ) -> None:
        caplog.set_level(logging.DEBUG)

        answer = client.post(URL, json=with_frame(chunk=f"{MARKER}.js"))

        assert_accepted(answer)
        assert records(records_dir) == [record()]
        assert MARKER not in stored(records_dir) + caplog.text

    @pytest.mark.parametrize(
        "path",
        [
            f"/place-tables/{CHUNK}.json",
            f"/%2e%2e/place-tables/{CHUNK}.json",
            f"/..%2fplace-tables%2f{CHUNK}.json",
        ],
        ids=["plain", "encoded dots", "encoded slashes"],
    )
    def test_the_tables_are_never_served(self, client: TestClient, path: str) -> None:
        answer = client.get(path)

        assert answer.status_code == 404
        assert STOCK not in answer.text
