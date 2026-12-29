"""One named adapter outside the Catalog's domain builds the Spanish words value
(docs/product/catalog.md): `app/catalog/adapters/babel_words.py`, which imports `SpanishWords`
and nothing else from the Spanish layout. The test fails on any other module of `app/` outside
`app/catalog/domain/` that imports the layout or `SpanishWords`, on any other Spanish layout
name in that file, and when that file stops importing `SpanishWords`. Who receives the Spanish
text is decided by what the `CatalogLanguage` port answers. The scan reads import statements
only, so a dynamic import would pass it, and so would `text.SpanishWords` through an imported
module, which strict mypy refuses because `text.__all__` does not list the name."""

from __future__ import annotations

from pathlib import Path

import pytest

from tests.architecture.hexagon import REPO_ROOT, full_imports_of

APP_ROOT = REPO_ROOT / "app"
DOMAIN = APP_ROOT / "catalog" / "domain"
LAYOUT = "app.catalog.domain.spanish_layout"
ADAPTER = "app/catalog/adapters/babel_words.py"
ALLOWED = {ADAPTER: [f"{LAYOUT}.SpanishWords"]}


def spanish_imports(module: Path) -> list[str]:
    """The names `module` imports that reach the Spanish layout or its words value."""
    return [
        name
        for name in full_imports_of(module)
        if name == LAYOUT or name.startswith(f"{LAYOUT}.") or name.endswith(".SpanishWords")
    ]


def spanish_importers(app_root: Path) -> dict[str, list[str]]:
    """What each module under `app_root` and outside the domain imports from the Spanish
    layout, by path; a module that imports nothing from it is left out."""
    domain = app_root / DOMAIN.relative_to(APP_ROOT)
    outside = [path for path in app_root.rglob("*.py") if not path.is_relative_to(domain)]

    assert outside
    return {
        path.relative_to(app_root.parent).as_posix(): found
        for path in outside
        if (found := spanish_imports(path))
    }


def test_only_the_babel_words_adapter_imports_the_spanish_words() -> None:
    assert spanish_importers(APP_ROOT) == ALLOWED


ONLY_THE_WORDS = f"from {LAYOUT} import SpanishWords\n"


@pytest.mark.parametrize(
    ("modules", "found"),
    [
        pytest.param(
            {ADAPTER: ONLY_THE_WORDS, "app/catalog/adapters/other.py": ONLY_THE_WORDS},
            {**ALLOWED, "app/catalog/adapters/other.py": [f"{LAYOUT}.SpanishWords"]},
            id="another importer",
        ),
        pytest.param(
            {ADAPTER: f"from {LAYOUT} import SpanishWords, spanish_blocks\n"},
            {ADAPTER: [f"{LAYOUT}.SpanishWords", f"{LAYOUT}.spanish_blocks"]},
            id="another layout name in the adapter",
        ),
        pytest.param(
            {ADAPTER: "from app.catalog.domain.words import CatalogWords\n"},
            {},
            id="the adapter stopped importing the words",
        ),
    ],
)
def test_the_scan_of_a_wrong_tree_is_not_the_allowed_one(
    tmp_path: Path, modules: dict[str, str], found: dict[str, list[str]]
) -> None:
    for name, source in modules.items():
        module = tmp_path / name
        module.parent.mkdir(parents=True, exist_ok=True)
        module.write_text(source)

    assert spanish_importers(tmp_path / "app") == found
    assert found != ALLOWED


def test_every_way_of_importing_the_spanish_layout_is_found(tmp_path: Path) -> None:
    planted = tmp_path / "planted.py"
    planted.write_text(
        "import app.catalog.domain.spanish_layout\n"
        "from app.catalog.domain import spanish_layout\n"
        "from app.catalog.domain.spanish_layout import spanish_blocks\n"
        "from app.catalog.domain.text import SpanishWords\n"
        "from app.catalog.domain.text import CatalogEntry\n"
    )

    assert spanish_imports(planted) == [
        "app.catalog.domain.spanish_layout",
        "app.catalog.domain.spanish_layout",
        "app.catalog.domain.spanish_layout.spanish_blocks",
        "app.catalog.domain.text.SpanishWords",
    ]
