"""A Unit's decimals are judged only by `Unit.check` / `Unit.admits` in `app/shared/unit.py`.

An AST scan of every module under `app/` except that one forbids reading `step_hundredths`,
importing `_DECIMALS` from `app.shared.unit`, reading `.decimals` on `Unit.<X>` or on an
attribute or name called `unit`, and a modulo whose left side is an attribute named
`hundredths`. It matches names only: an alias (`u = product.unit; u.decimals`) is left to
review."""

import ast

import pytest

from tests.architecture.hexagon import REPO_ROOT

APP = REPO_ROOT / "app"
UNIT_MODULE = APP / "shared" / "unit.py"


def _is_unit_expression(node: ast.expr) -> bool:
    if isinstance(node, ast.Name):
        return node.id == "unit"
    if isinstance(node, ast.Attribute):
        return node.attr == "unit" or (isinstance(node.value, ast.Name) and node.value.id == "Unit")
    return False


def violations_in(source: str) -> list[str]:
    found: list[str] = []
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Attribute):
            if node.attr == "step_hundredths":
                found.append(f"line {node.lineno}: reads step_hundredths")
            if node.attr == "decimals" and _is_unit_expression(node.value):
                found.append(f"line {node.lineno}: reads a Unit's decimals")
        elif isinstance(node, ast.ImportFrom):
            if node.module == "app.shared.unit" and any(a.name == "_DECIMALS" for a in node.names):
                found.append(f"line {node.lineno}: imports _DECIMALS")
        elif (
            isinstance(node, ast.BinOp)
            and isinstance(node.op, ast.Mod)
            and isinstance(node.left, ast.Attribute)
            and node.left.attr == "hundredths"
        ):
            found.append(f"line {node.lineno}: takes hundredths modulo something")
    return found


def test_no_module_outside_unit_judges_decimals_itself() -> None:
    offenders = {
        str(path.relative_to(REPO_ROOT)): violations_in(path.read_text())
        for path in sorted(APP.rglob("*.py"))
        if path != UNIT_MODULE
    }

    assert {path: found for path, found in offenders.items() if found} == {}


@pytest.mark.parametrize(
    ("source", "expected"),
    [
        ("x = unit.step_hundredths", "reads step_hundredths"),
        ("x = Unit.GRAM.decimals", "reads a Unit's decimals"),
        ("x = product.unit.decimals", "reads a Unit's decimals"),
        ("x = unit.decimals", "reads a Unit's decimals"),
        ("from app.shared.unit import _DECIMALS", "imports _DECIMALS"),
        ("x = quantity.hundredths % 100", "takes hundredths modulo something"),
    ],
)
def test_the_scan_rejects_each_forbidden_form(source: str, expected: str) -> None:
    assert [line.split(": ", 1)[1] for line in violations_in(source)] == [expected]


def test_the_scan_admits_the_one_sanctioned_check() -> None:
    assert violations_in("unit.check(quantity)\nUnit.UNIT.admits(quantity)") == []
