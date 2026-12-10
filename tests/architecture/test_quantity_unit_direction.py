"""The import runs one way: `app/shared/unit.py` imports `app/shared/quantity.py`, never the
reverse (docs/adr/0056 and the ADR of the one decimals refusal). Otherwise the Unit check
and the decimals refusal would be a cycle."""

from pathlib import Path

from tests.architecture.hexagon import REPO_ROOT, full_imports_of

QUANTITY = REPO_ROOT / "app" / "shared" / "quantity.py"
FIXTURE = (
    Path(__file__).resolve().parent / "fixtures" / "quantity_reaching_unit" / "quantity_bad.py"
)


def unit_imports_of(module: Path) -> list[str]:
    """Every import in `module` that is `app.shared.unit` or inside it."""
    return sorted(
        imported
        for imported in full_imports_of(module)
        if imported == "app.shared.unit" or imported.startswith("app.shared.unit.")
    )


def test_quantity_imports_nothing_from_unit() -> None:
    assert QUANTITY.is_file()
    assert unit_imports_of(QUANTITY) == []


def test_the_check_reports_a_quantity_module_that_imports_unit() -> None:
    assert unit_imports_of(FIXTURE) == ["app.shared.unit.Unit"]
