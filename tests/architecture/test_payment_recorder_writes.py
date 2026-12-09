"""Who recorded a Payment is written once, by the two INSERT statements, and never updated
(GH-1057 part 2). An AST walk over `app/` and `scripts/` (migrations excluded) checks that
every `insert(PaymentRow)` (under any import alias) names the three recorder columns, that no
`update(PaymentRow)` names any of them, that every `record_sale` call names `recorder=`, and
that a literal `recorder=None` appears only in the Spreadsheet import port. The same two rules
apply to `.add(` calls, but only on receivers the walk can resolve: a parameter annotated
`Sales` or `SqlSales`, a variable bound to a `SqlSales(...)` construction, or the construction
itself. The walk is statement-local: an `update(PaymentRow)` kept in a variable and given
`.values(...)` in a later statement escapes it. Other receiver types, and a `None` passed
through a variable, are left to mypy and review."""

from __future__ import annotations

import ast

from tests.architecture.hexagon import REPO_ROOT

COLUMNS = ("recorded_by_app_user_id", "recorded_by_initials", "recorded_at")
ROOTS = ("app", "scripts")
SALES_TYPES = frozenset({"Sales", "SqlSales"})
NONE_ALLOWED = "app/sales/adapters/import_port.py"
OFFENDER = REPO_ROOT / "tests" / "architecture" / "fixtures" / "payment_recorder_offender.py"


def _bound(tree: ast.AST, name: str) -> set[str]:
    """The names a module binds `name` to (`import name as Alias` included)."""
    names = {name}
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom):
            names |= {alias.asname or alias.name for alias in node.names if alias.name == name}
    return names


def _spelled(node: ast.AST) -> set[str]:
    found: set[str] = set()
    for child in ast.walk(node):
        if isinstance(child, ast.Constant) and isinstance(child.value, str):
            found.add(child.value)
        elif isinstance(child, ast.keyword) and child.arg is not None:
            found.add(child.arg)
        elif isinstance(child, ast.Attribute):
            found.add(child.attr)
    return found


def _calls(tree: ast.AST, names: set[str]) -> list[ast.Call]:
    return [
        node
        for node in ast.walk(tree)
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in names
    ]


def _statement_of(tree: ast.AST, call: ast.Call) -> ast.AST:
    """The whole simple statement a call sits in, so a chained `.values(...)` or
    `.from_select(...)` is read together with its `insert(...)` or `update(...)`."""
    for node in ast.walk(tree):
        if isinstance(node, ast.stmt) and not hasattr(node, "body"):
            if any(child is call for child in ast.walk(node)):
                return node
    return call


def _on_payment_row(call: ast.Call, rows: set[str]) -> bool:
    first = call.args[0] if call.args else None
    return isinstance(first, ast.Name) and first.id in rows


def _is_sql_sales(node: ast.AST) -> bool:
    return (
        isinstance(node, ast.Call)
        and isinstance(node.func, ast.Name)
        and node.func.id == "SqlSales"
    )


def _sales_receivers(tree: ast.AST) -> set[str]:
    """Names the walk can tell are a `Sales`: parameters annotated `Sales` or `SqlSales`
    and variables bound to a `SqlSales(...)` construction."""
    names: set[str] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.arg) and isinstance(node.annotation, ast.Name):
            if node.annotation.id in SALES_TYPES:
                names.add(node.arg)
        elif isinstance(node, ast.Assign) and _is_sql_sales(node.value):
            names |= {target.id for target in node.targets if isinstance(target, ast.Name)}
    return names


def _is_add_on_a_sales(node: ast.AST, receivers: set[str]) -> bool:
    if not isinstance(node, ast.Call) or not isinstance(node.func, ast.Attribute):
        return False
    receiver = node.func.value
    named = isinstance(receiver, ast.Name) and receiver.id in receivers
    return node.func.attr == "add" and (named or _is_sql_sales(receiver))


def _recorder_findings(call: ast.Call, label: str, allow_none: bool) -> list[str]:
    named = {kw.arg: kw.value for kw in call.keywords}
    found: list[str] = []
    if "recorder" not in named:
        found.append(f"{label} line {call.lineno} does not name recorder=")
    value = named.get("recorder")
    if isinstance(value, ast.Constant) and value.value is None and not allow_none:
        found.append(f"recorder=None line {call.lineno} outside the import port")
    return found


def recorder_findings(source: str, *, allow_none: bool = False) -> list[str]:
    tree = ast.parse(source)
    rows = _bound(tree, "PaymentRow")
    found: list[str] = []
    for call in _calls(tree, _bound(tree, "insert")):
        if _on_payment_row(call, rows):
            spelled = _spelled(_statement_of(tree, call))
            found += [
                f"insert(PaymentRow) line {call.lineno} lacks {column}"
                for column in COLUMNS
                if column not in spelled
            ]
    for call in _calls(tree, _bound(tree, "update")):
        if _on_payment_row(call, rows):
            spelled = _spelled(_statement_of(tree, call))
            found += [
                f"update(PaymentRow) line {call.lineno} names {column}"
                for column in COLUMNS
                if column in spelled
            ]
    for call in _calls(tree, {"record_sale"}):
        found += _recorder_findings(call, "record_sale", allow_none)
    receivers = _sales_receivers(tree)
    for node in ast.walk(tree):
        if isinstance(node, ast.Call) and _is_add_on_a_sales(node, receivers):
            found += _recorder_findings(node, "Sales.add", allow_none)
    return found


def _offenders() -> list[str]:
    found: list[str] = []
    for root in ROOTS:
        for path in sorted((REPO_ROOT / root).rglob("*.py")):
            relative = path.relative_to(REPO_ROOT).as_posix()
            if relative.startswith("app/migrations/"):
                continue
            allowed = relative == NONE_ALLOWED
            found += [
                f"{relative}: {finding}"
                for finding in recorder_findings(path.read_text(), allow_none=allowed)
            ]
    return found


def test_every_payment_insert_writes_the_recorder_and_nothing_updates_it() -> None:
    assert _offenders() == []


def test_the_scan_reports_every_way_of_losing_the_recorder() -> None:
    assert sorted(recorder_findings(OFFENDER.read_text())) == sorted(
        [
            "insert(PaymentRow) line 8 lacks recorded_by_app_user_id",
            "insert(PaymentRow) line 8 lacks recorded_by_initials",
            "update(PaymentRow) line 9 names recorded_by_initials",
            "recorder=None line 10 outside the import port",
            "record_sale line 11 does not name recorder=",
            "recorder=None line 15 outside the import port",
            "Sales.add line 16 does not name recorder=",
            "Sales.add line 20 does not name recorder=",
            "recorder=None line 21 outside the import port",
        ]
    )


def test_the_scan_lets_the_import_port_pass_none_to_a_sales() -> None:
    source = "from x import SqlSales\nSqlSales(1, 2).add(object(), recorder=None)\n"

    assert recorder_findings(source, allow_none=True) == []
    assert recorder_findings(source) == ["recorder=None line 2 outside the import port"]
