"""`web/src/api/errorReports.json` is what the API and the front agree on: the marker
header, and the kinds, route templates and fields of a Front report. The front
checks its side in `web/src/api/errorReports.test.ts`; the API never reads the file.
The body `POST /error-reports` takes is checked against the file's example too."""

import json
from collections.abc import Callable
from dataclasses import asdict, fields, replace
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.error_records.adapters.api_failures import MARKER_HEADER
from app.error_records.adapters.front_reports_schemas import FrameIn, FrontReportIn
from app.error_records.domain.front_report import (
    ROUTE_TEMPLATES,
    Frame,
    FrontErrorKind,
    FrontReport,
)
from app.settings import Settings
from tests.conftest import SETTINGS

CONTRACT = Path(__file__).resolve().parents[1] / "web" / "src" / "api" / "errorReports.json"


def assert_is_the_contract(source: str) -> None:
    declared = json.loads(source)
    assert set(declared) == {"marker", "kinds", "routes", "example"}, "not the four keys"
    assert declared["marker"] == MARKER_HEADER, "errorReports.json does not declare the marker"
    assert_is_the_list(declared["kinds"], {kind.value for kind in FrontErrorKind}, "kinds")
    assert_is_the_list(declared["routes"], ROUTE_TEMPLATES, "routes")
    assert_is_a_report(declared["example"])


def assert_is_the_list(declared: list[str], domain: set[str] | frozenset[str], name: str) -> None:
    assert len(declared) == len(set(declared)), f"duplicated {name}"
    assert set(declared) == domain, f"{name} differ from the domain's"


def assert_is_a_report(example: dict[str, Any]) -> None:
    # The keys are checked before anything is built.
    assert set(example) == {field.name for field in fields(FrontReport)}, "example keys"
    frame_keys = {field.name for field in fields(Frame)}
    assert all(set(frame) == frame_keys for frame in example["frames"]), "frame keys"

    frames = tuple(Frame(**frame) for frame in example["frames"])
    report = FrontReport(**{**example, "frames": frames})

    # The domain rewrites a bad route or release instead of refusing it.
    assert (report.kind, report.route, report.release) == (
        example["kind"],
        example["route"],
        example["release"],
    ), "the domain changes the example"
    # Read back from the report: the local `frames` would already hold a change of `Frame`.
    assert [asdict(frame) for frame in report.frames] == example["frames"], (
        "the domain changes the example's frames"
    )
    assert report.route != "", "the example has no route"
    assert report.release != "unknown", "the example has no release"
    assert report.frames, "the example has no frames"


def test_the_front_and_the_api_agree_on_the_contract() -> None:
    assert_is_the_contract(CONTRACT.read_text(encoding="utf-8"))


Change = Callable[[dict[str, Any]], object]


def altered(change: Change) -> str:
    declared = json.loads(CONTRACT.read_text(encoding="utf-8"))
    change(declared)
    return json.dumps(declared)


@pytest.mark.parametrize(
    ("change", "refusal"),
    [
        (lambda d: d.update(marker=f"{MARKER_HEADER}-Other"), "does not declare the marker"),
        (lambda d: d.pop("marker"), "not the four keys"),
        (lambda d: d.update(other=""), "not the four keys"),
        (lambda d: d.pop("routes"), "not the four keys"),
        (lambda d: d["kinds"].append(d["kinds"][0]), "duplicated kinds"),
        (lambda d: d["routes"].append(d["routes"][0]), "duplicated routes"),
        (lambda d: d["kinds"].append("NetworkError"), "kinds differ"),
        (lambda d: d["routes"].pop(), "routes differ"),
        (lambda d: d["example"].update(route="/nowhere"), "the domain changes the example"),
        (lambda d: d["example"].update(release="v1"), "the domain changes the example"),
        (lambda d: d["example"].update(route=""), "the example has no route"),
        (lambda d: d["example"].update(release="unknown"), "the example has no release"),
        (lambda d: d["example"].update(frames=[]), "the example has no frames"),
        (lambda d: d["example"].update(message="x"), "example keys"),
        (lambda d: d["example"]["frames"][0].update(function="x"), "frame keys"),
    ],
    ids=[
        "another marker",
        "no marker",
        "extra key",
        "missing key",
        "duplicated kind",
        "duplicated route",
        "unlisted kind",
        "missing route",
        "unknown route",
        "release v1",
        "empty route",
        "unknown release",
        "no frames",
        "extra example key",
        "extra frame key",
    ],
)
def test_a_front_that_differs_is_refused(change: Change, refusal: str) -> None:
    with pytest.raises(AssertionError, match=refusal):
        assert_is_the_contract(altered(change))


@pytest.mark.parametrize(
    ("owner", "field", "rewrite"),
    [
        (Frame, "chunk", lambda chunk: f"x{chunk}"),
        (Frame, "line", lambda line: line + 1),
        (Frame, "column", lambda column: column + 1),
        (FrontReport, "frames", lambda frames: frames[:1]),
        (FrontReport, "frames", lambda frames: frames[::-1]),
    ],
    ids=["chunk", "line", "column", "all but one dropped", "reordered"],
)
def test_a_domain_that_changes_the_frames_is_refused(
    monkeypatch: pytest.MonkeyPatch,
    owner: type[Frame] | type[FrontReport],
    field: str,
    rewrite: Callable[[Any], object],
) -> None:
    def rewriting(built: object) -> None:
        object.__setattr__(built, field, rewrite(getattr(built, field)))

    monkeypatch.setattr(owner, "__post_init__", rewriting)

    with pytest.raises(AssertionError, match="the domain changes the example's frames"):
        assert_is_the_contract(CONTRACT.read_text(encoding="utf-8"))


def assert_is_the_body(example: dict[str, Any]) -> None:
    assert set(example) == set(FrontReportIn.model_fields), "body fields"
    frame_keys = set(FrameIn.model_fields)
    assert all(set(frame) == frame_keys for frame in example["frames"]), "body frame fields"


def test_the_endpoint_takes_the_fields_of_the_example() -> None:
    assert_is_the_body(json.loads(CONTRACT.read_text(encoding="utf-8"))["example"])


@pytest.mark.parametrize(
    ("change", "refusal"),
    [
        (lambda d: d["example"].pop("release"), "body fields"),
        (lambda d: d["example"].update(message="x"), "body fields"),
        (lambda d: d["example"]["frames"][0].pop("column"), "body frame fields"),
    ],
    ids=["missing field", "extra field", "missing frame field"],
)
def test_an_example_that_differs_from_the_body_is_refused(change: Change, refusal: str) -> None:
    with pytest.raises(AssertionError, match=refusal):
        assert_is_the_body(json.loads(altered(change))["example"])


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return replace(SETTINGS, error_records_dir=tmp_path / "records")


@pytest.fixture
def money_scale() -> int:
    """No amount is involved."""
    return 2


def test_posting_the_example_leaves_its_record(client: TestClient, tmp_path: Path) -> None:
    example = json.loads(CONTRACT.read_text(encoding="utf-8"))["example"]

    answer = client.post("/error-reports", json=example)

    assert answer.status_code == 204
    (stored,) = (tmp_path / "records").glob("errors-*.jsonl")
    record = json.loads(stored.read_text(encoding="ascii"))
    del record["when"]
    assert record == {
        "release": example["release"],
        "kind": example["kind"],
        "place": "unmapped",
        "route": example["route"],
    }
