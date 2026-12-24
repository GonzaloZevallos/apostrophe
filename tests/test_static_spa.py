"""The front-path templates and the two tables built on them (docs/adr/0024, amendment of
GH-59): the matcher on its own, the tables against the files that name the same screens,
and the API's OpenAPI document against the snapshot committed before the English routes."""

from __future__ import annotations

import json
import re
from collections.abc import Iterable
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine

from app.main import create_app
from app.settings import Settings
from app.shared.language import ENGLISH
from app.static_spa import (
    SHARED_FRONT_PATHS,
    MalformedBuiltFront,
    ShellPage,
    matches_template,
)
from tests.conftest import FRONT_HEADERS, SETTINGS, TEST_HASHER, MovableClock
from tests.fakes.telegram import FakeTelegram

ROOT = Path(__file__).resolve().parent.parent
FIXTURES = Path(__file__).resolve().parent / "fixtures"
SCREENS_JSON = ROOT / "scripts" / "design" / "screens.json"


@pytest.mark.parametrize(
    ("path", "template", "expected"),
    [
        ("/sales", "/sales", {}),
        ("/sales/7", "/sales/{id}", {"id": "7"}),
        ("/sales/0042", "/sales/{id}", {"id": "0042"}),
        ("/customers/7/edit", "/customers/{id}/edit", {"id": "7"}),
        ("/varieties/entries/123456789", "/varieties/entries/{id}", {"id": "123456789"}),
        ("/sales/new", "/sales/new", {}),
    ],
)
def test_a_path_that_fits_the_template_whole_matches(
    path: str, template: str, expected: dict[str, str]
) -> None:
    assert matches_template(path, template) == expected


@pytest.mark.parametrize(
    "segment", ["new", "catalog", "entries", "edit", "payment", "abc", "7a", "-7", "7.5", "٧", ""]
)
def test_the_placeholder_matches_digits_only(segment: str) -> None:
    assert matches_template(f"/sales/{segment}", "/sales/{id}") is None


@pytest.mark.parametrize(
    ("path", "template"),
    [
        ("/sales/7/extra", "/sales/{id}"),
        ("/sales", "/sales/{id}"),
        ("/sales/7", "/sales"),
        ("/sales/7/", "/sales/{id}"),
        ("/sales//7", "/sales/{id}"),
        ("/customers/7", "/customers/{id}/edit"),
        ("/customers/7/edit/extra", "/customers/{id}/edit"),
        ("/salesx", "/sales"),
        ("/sales/new/7", "/sales/new"),
        ("/", "/sales"),
    ],
)
def test_an_extra_or_missing_segment_does_not_match(path: str, template: str) -> None:
    assert matches_template(path, template) is None


def test_a_template_with_no_placeholder_captures_nothing_but_still_matches() -> None:
    result = matches_template("/analysis", "/analysis")

    assert result is not None
    assert result == {}


def normalise(path: str) -> str:
    """The one normaliser: every `{name}` segment of a path, a template's or the design
    registry's (`/sales/{owing_sale}`), becomes `{id}`."""
    return re.sub(r"\{[a-z_]+\}", "{id}", path)


def _screen_paths() -> set[str]:
    document = json.loads(SCREENS_JSON.read_text())
    entries = [*document["screens"], *document["registry"]]
    return {normalise(entry["path"]) for entry in entries if entry.get("path")}


def without_screen(paths: Iterable[str], screens: set[str]) -> list[str]:
    """The paths, normalised, that no screen of the design registry has: what the checks
    below refuse. There is no exemption list."""
    return sorted({normalise(path) for path in paths} - screens)


def test_the_normaliser_reads_every_placeholder_name_as_an_id() -> None:
    assert normalise("/sales/{owing_sale}") == "/sales/{id}"
    assert normalise("/customers/{debtor}/edit") == "/customers/{id}/edit"
    assert normalise("/varieties/{low}/prices/new") == "/varieties/{id}/prices/new"
    assert normalise("/sales/{id}") == "/sales/{id}"
    assert normalise("/sales/new") == "/sales/new"


def test_every_shared_template_is_a_screen_of_the_design() -> None:
    assert not without_screen(SHARED_FRONT_PATHS, _screen_paths())


def test_a_path_with_no_screen_in_the_design_is_refused() -> None:
    screens = _screen_paths()

    assert without_screen(["/sales", "/sales/{owing_sale}"], screens) == []
    assert without_screen(["/sales/{debtor}/refund", "/nowhere"], screens) == [
        "/nowhere",
        "/sales/{id}/refund",
    ]


def registry_problems(registry: list[dict[str, str]], paths: set[str]) -> list[str]:
    """What is wrong with the design registry's rows: a kind that is not one of the three, a
    root with a parent or a non-root with none, or a parent, computer parent or archived parent
    that is not a screen path. `archived_parent` is also only allowed on a card."""
    problems: list[str] = []
    for entry in registry:
        name = entry["path"]
        if entry["kind"] not in {"root", "card", "form"}:
            problems.append(f"{name}: unknown kind {entry['kind']}")
        if (entry["kind"] == "root") != (entry.get("parent") is None):
            problems.append(f"{name}: a root has no parent and every other kind has one")
        for key in ("parent", "computer_parent", "archived_parent"):
            if entry.get(key) is not None and normalise(entry[key]) not in paths:
                problems.append(f"{name}: {key} {entry[key]} is not a screen path")
        if entry.get("archived_parent") is not None and entry["kind"] != "card":
            problems.append(f"{name}: archived_parent belongs to a card")
    return problems


def test_a_registry_row_with_a_bad_kind_parent_or_archived_parent_is_refused() -> None:
    paths = _screen_paths()
    good = {"path": "/varieties/{id}", "kind": "card", "parent": "/varieties"}

    assert registry_problems([{**good, "archived_parent": "/varieties/archived"}], paths) == []
    assert registry_problems([{**good, "archived_parent": "/nowhere"}], paths) == [
        "/varieties/{id}: archived_parent /nowhere is not a screen path"
    ]
    assert registry_problems(
        [{**good, "kind": "form", "archived_parent": "/varieties/archived"}], paths
    ) == ["/varieties/{id}: archived_parent belongs to a card"]
    assert registry_problems([{**good, "kind": "root"}], paths) == [
        "/varieties/{id}: a root has no parent and every other kind has one"
    ]
    assert registry_problems([{**good, "kind": "page"}], paths) == [
        "/varieties/{id}: unknown kind page"
    ]


def test_the_registry_entries_of_screens_json_say_a_kind_and_a_parent_that_are_paths() -> None:
    document = json.loads(SCREENS_JSON.read_text())
    paths = _screen_paths()

    assert registry_problems(document["registry"], paths) == []
    assert [entry["path"] for entry in document["registry"] if "archived_parent" in entry] == [
        "/varieties/{id}"
    ]
    stock_entry_new = next(e for e in document["registry"] if e["path"] == "/varieties/entries/new")
    assert stock_entry_new["parent"] == "/varieties"
    registered = {normalise(entry["path"]) for entry in document["registry"]}
    assert {"/customers/new", "/customers/{id}/edit", "/varieties/entries/{id}"} <= registered


def _sample(template: str) -> str:
    return template.replace("{id}", "7")


@pytest.mark.parametrize("template", sorted(SHARED_FRONT_PATHS))
def test_a_templates_sample_matches_that_template_and_no_other(template: str) -> None:
    sample = _sample(template)
    matching = [path for path in SHARED_FRONT_PATHS if matches_template(sample, path) is not None]

    assert matching == [template]


@pytest.mark.parametrize("template", sorted(path for path in SHARED_FRONT_PATHS if "{id}" in path))
def test_no_literal_shared_path_is_claimed_by_an_id_template(template: str) -> None:
    literals = [path for path in SHARED_FRONT_PATHS if "{id}" not in path]

    claimed = [path for path in literals if matches_template(path, template) is not None]

    assert claimed == []


def test_the_api_document_is_the_one_committed_before_the_english_routes(
    clock: MovableClock,
) -> None:
    snapshot = json.loads((FIXTURES / "openapi_snapshot.json").read_text())
    document = create_app(
        SETTINGS,
        clock=clock,
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        upkeep_ticker=False,
    ).openapi()

    assert json.loads(json.dumps(document)) == snapshot


SHELL_FIXTURE = '<!doctype html>\n<html lang="en"><head></head><body>app</body></html>\n'


@pytest.mark.parametrize(
    "text",
    [
        "<!doctype html><head></head><body>no html tag</body>",
        '<html lang="en"></html><html lang="en"></html>',
        "<html><body></body></html>",
        '<html lang="en" lang="de"><body></body></html>',
        '<html lang="en"><body>never closed',
        "",
        '<html lang="en">',
    ],
)
def test_boot_refuses_an_index_that_is_not_a_page_with_one_html_lang(
    tmp_path: Path, text: str
) -> None:
    index = tmp_path / "index.html"
    index.write_text(text, encoding="utf-8")

    with pytest.raises(MalformedBuiltFront) as refused:
        ShellPage(index, None, (ENGLISH,))

    # The setting's name, never its value: the path comes from APOSTROPHE_WEB_DIST.
    assert "APOSTROPHE_WEB_DIST" in str(refused.value)
    assert str(tmp_path) not in str(refused.value)


def test_boot_refuses_an_index_that_is_not_utf8(tmp_path: Path) -> None:
    index = tmp_path / "index.html"
    index.write_bytes(b'<html lang="en">\xff</html>')

    with pytest.raises(MalformedBuiltFront):
        ShellPage(index, None, (ENGLISH,))


def test_boot_refuses_a_missing_index(tmp_path: Path) -> None:
    with pytest.raises(MalformedBuiltFront):
        ShellPage(tmp_path / "index.html", None, (ENGLISH,))


def test_boot_accepts_a_page_with_one_html_tag_and_trailing_whitespace(tmp_path: Path) -> None:
    index = tmp_path / "index.html"
    index.write_text(SHELL_FIXTURE + "\n\n", encoding="utf-8")

    ShellPage(index, None, (ENGLISH,))


RETIRED_SAMPLE = (
    "/ventas",
    "/gastos",
    "/clientes",
    "/negocio",
    "/catalogo",
    "/clientes/7",
    "/variedades/7",
    "/mi-stock/entradas/7",
    "/more",
    "/mas",
)
SHELL_MARKER = "the app shell"
SUFFIXES = tuple(slash + query for slash in ("", "/") for query in ("", "?month=2026-01&x=%C3%B1"))


def test_a_retired_address_answers_exactly_like_an_unknown_one(
    tmp_path: Path, engine: Engine, clock: MovableClock
) -> None:
    """Retired address (glossary, navigation.md "Direcciones retiradas"): never a redirect,
    judged only by equality with `/asdf` carrying the same method, Accept, slash and query."""
    dist = tmp_path / "dist"
    dist.mkdir()
    shell = f'<html lang="en">{SHELL_MARKER}</html>'
    (dist / "index.html").write_text(shell)
    settings = Settings(
        secret_key=SETTINGS.secret_key, database_url=SETTINGS.database_url, web_dist=dist
    )
    app = create_app(
        settings,
        engine=engine,
        clock=clock,
        hasher=TEST_HASHER,
        telegram=FakeTelegram(),
        upkeep_ticker=False,
    )

    with TestClient(app, follow_redirects=False, headers=FRONT_HEADERS) as client:
        # One app, every cell: building an app per case made the suite crawl.
        for method in ("GET", "HEAD", "POST"):
            for accept in ("text/html", "application/json", "*/*"):
                for suffix in SUFFIXES:
                    headers = {"Accept": accept}
                    unknown = client.request(method, f"/asdf{suffix}", headers=headers)
                    cell = (method, accept, suffix)
                    assert not 300 <= unknown.status_code < 400, cell
                    assert "location" not in unknown.headers, cell
                    if (method, accept) == ("GET", "text/html"):
                        assert SHELL_MARKER in unknown.text, cell
                    for path in RETIRED_SAMPLE:
                        response = client.request(method, f"{path}{suffix}", headers=headers)
                        row = (method, accept, path, suffix)
                        assert response.status_code == unknown.status_code, row
                        assert response.content == unknown.content, row
                        assert "location" not in response.headers, row
                        assert not 300 <= response.status_code < 400, row
