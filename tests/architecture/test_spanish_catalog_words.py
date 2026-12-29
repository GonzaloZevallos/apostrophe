"""Nothing outside the Catalog's domain builds the Spanish words value, so no Business can
receive the Spanish text (docs/product/catalog.md): no module of `app/` outside
`app/catalog/domain/` imports the Spanish layout or `SpanishWords`. The part that applies a
Business's choice widens this on purpose, to one named adapter. The scan reads import
statements only, so a dynamic import would pass it, and so would `text.SpanishWords` through an
imported module, which strict mypy refuses because `text.__all__` does not list the name."""

from __future__ import annotations

from pathlib import Path

from tests.architecture.hexagon import REPO_ROOT, full_imports_of

APP_ROOT = REPO_ROOT / "app"
DOMAIN = APP_ROOT / "catalog" / "domain"
LAYOUT = "app.catalog.domain.spanish_layout"


def spanish_imports(module: Path) -> list[str]:
    """The names `module` imports that reach the Spanish layout or its words value."""
    return [
        name
        for name in full_imports_of(module)
        if name == LAYOUT or name.startswith(f"{LAYOUT}.") or name.endswith(".SpanishWords")
    ]


def test_no_module_outside_the_catalog_domain_imports_the_spanish_layout() -> None:
    outside = [path for path in APP_ROOT.rglob("*.py") if not path.is_relative_to(DOMAIN)]

    assert outside
    assert {
        path.relative_to(REPO_ROOT).as_posix(): found
        for path in outside
        if (found := spanish_imports(path))
    } == {}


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
