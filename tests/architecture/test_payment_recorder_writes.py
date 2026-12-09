"""Who recorded a Payment is written once, by the two INSERT statements, and never updated
(GH-1057 part 2). An AST walk over `app/` and `scripts/` (migrations excluded) checks that
every `insert(PaymentRow)` (under any import alias) names the three recorder columns, that no
`update(PaymentRow)` names any of them, that every `record_sale` call names `recorder=`, and
that a literal `recorder=None` appears only in the Spreadsheet import port. Types, and a
`None` passed through a variable, are left to mypy and review."""

from __future__ import annotations

import ast

from tests.architecture.hexagon import REPO_ROOT

COLUMNS = ("recorded_by_app_user_id", "recorded_by_initials", "recorded_at")
ROOTS = ("app", "scripts")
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
        named = {kw.arg: kw.value for kw in call.keywords}
        if "recorder" not in named:
            found.append(f"record_sale line {call.lineno} does not name recorder=")
        value = named.get("recorder")
        if isinstance(value, ast.Constant) and value.value is None and not allow_none:
            found.append(f"recorder=None line {call.lineno} outside the import port")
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


def test_the_scan_reports_a_bad_insert_a_bad_update_a_stray_none_and_an_unnamed_recorder() -> None:
    assert recorder_findings(OFFENDER.read_text()) == [
        "insert(PaymentRow) line 6 lacks recorded_by_app_user_id",
        "insert(PaymentRow) line 6 lacks recorded_by_initials",
        "update(PaymentRow) line 7 names recorded_by_initials",
        "recorder=None line 8 outside the import port",
        "record_sale line 9 does not name recorder=",
    ]
