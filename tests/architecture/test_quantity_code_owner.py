"""The quantity refusal has one owner: `QuantityTooManyDecimals` in `app/shared/quantity.py`.

An AST scan of the class bodies in every module under `app/` looks for a `code` assignment,
plain or annotated (`code: ClassVar[str] = ...`), whose value reads as a string: a string
constant, a name for a string constant at the top of the same module (one step only), an
f-string (its literal parts) or a `+` of those. A class whose code starts with `quantity.` or
contains `too_precise` is flagged, unless it is that one class in that one module.

It pins the `quantity.` namespace and the retired `too_precise` spelling, not every decimals
refusal. Left to review: a constant imported from another module, `self.code`, a code built at
runtime, and a decimals refusal under another name (`stock.too_many_decimals`)."""

import ast
from pathlib import Path

import pytest

from tests.architecture.hexagon import REPO_ROOT

APP = REPO_ROOT / "app"
FIXTURES = Path(__file__).parent / "fixtures" / "quantity_code_owner"
OWNER_PATH = "app/shared/quantity.py"
OWNER_CLASS = "QuantityTooManyDecimals"
NAMESPACE = "quantity."
RETIRED_SPELLING = "too_precise"


def _module_constants(tree: ast.Module) -> dict[str, str]:
    found: dict[str, str] = {}
    for node in tree.body:
        if isinstance(node, ast.Assign) and len(node.targets) == 1:
            target, value = node.targets[0], node.value
        elif isinstance(node, ast.AnnAssign) and node.value is not None:
            target, value = node.target, node.value
        else:
            continue
        if (
            isinstance(target, ast.Name)
            and isinstance(value, ast.Constant)
            and isinstance(value.value, str)
        ):
            found[target.id] = value.value
    return found


def _parts(node: ast.expr, constants: dict[str, str]) -> list[str | None]:
    """The literal pieces of a code expression, in order; None stands for a piece not known."""
    if isinstance(node, ast.Constant):
        return [node.value] if isinstance(node.value, str) else [None]
    if isinstance(node, ast.Name):
        return [constants.get(node.id)]
    if isinstance(node, ast.JoinedStr):
        return [
            piece.value
            if isinstance(piece, ast.Constant) and isinstance(piece.value, str)
            else None
            for piece in node.values
        ]
    if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Add):
        return _parts(node.left, constants) + _parts(node.right, constants)
    return [None]


def _code_assignment(statement: ast.stmt) -> ast.expr | None:
    if isinstance(statement, ast.Assign):
        if any(isinstance(t, ast.Name) and t.id == "code" for t in statement.targets):
            return statement.value
    elif (
        isinstance(statement, ast.AnnAssign)
        and isinstance(statement.target, ast.Name)
        and statement.target.id == "code"
    ):
        return statement.value
    return None


def violations_in(source: str, relative_path: str) -> list[str]:
    tree = ast.parse(source)
    constants = _module_constants(tree)
    found: list[str] = []
    for node in ast.walk(tree):
        if not isinstance(node, ast.ClassDef):
            continue
        if relative_path == OWNER_PATH and node.name == OWNER_CLASS:
            continue
        for statement in node.body:
            value = _code_assignment(statement)
            if value is None:
                continue
            parts = _parts(value, constants)
            prefix: list[str] = []
            for part in parts:
                if part is None:
                    break
                prefix.append(part)
            if "".join(prefix).startswith(NAMESPACE) or any(
                part is not None and RETIRED_SPELLING in part for part in parts
            ):
                found.append(
                    f"line {statement.lineno}: class {node.name} declares a code in the "
                    f"quantity refusal's namespace or with its retired spelling"
                )
    return found


def test_no_class_outside_the_owner_declares_the_quantity_refusal() -> None:
    offenders = {
        str(path.relative_to(REPO_ROOT)): violations_in(
            path.read_text(), path.relative_to(REPO_ROOT).as_posix()
        )
        for path in sorted(APP.rglob("*.py"))
    }

    assert {path: found for path, found in offenders.items() if found} == {}


@pytest.mark.parametrize(
    ("fixture", "scanned_as", "class_name"),
    [
        ("plain_assignment", "app/stock/domain/errors.py", "WithdrawalTooMany"),
        ("annotated_classvar", "app/stock/domain/errors.py", "StockTooMany"),
        ("too_precise_elsewhere", "app/stock/domain/errors.py", "GramsTooPrecise"),
        ("constant_indirection", "app/stock/domain/errors.py", "Indirect"),
        ("fstring_prefix", "app/stock/domain/errors.py", "Formatted"),
        ("concat_prefix", "app/stock/domain/errors.py", "Concatenated"),
        ("exempt_lookalike", "app/stock/domain/errors.py", "QuantityTooManyDecimals"),
    ],
)
def test_the_scan_rejects_each_forbidden_shape(
    fixture: str, scanned_as: str, class_name: str
) -> None:
    source = (FIXTURES / f"{fixture}.py").read_text()

    assert violations_in(source, scanned_as) == [
        f"line {_line_of_code(source)}: class {class_name} declares a code in the quantity "
        f"refusal's namespace or with its retired spelling"
    ]


def _line_of_code(source: str) -> int:
    return next(
        i for i, line in enumerate(source.splitlines(), 1) if line.lstrip().startswith("code")
    )


def test_the_scan_admits_the_owner_in_its_own_module() -> None:
    source = (FIXTURES / "exempt_owner.py").read_text()

    assert violations_in(source, OWNER_PATH) == []


def test_the_scan_admits_mentions_that_are_not_a_class_code() -> None:
    source = (FIXTURES / "clean_mentions.py").read_text()

    assert violations_in(source, "app/stock/domain/errors.py") == []
