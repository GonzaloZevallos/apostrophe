"""The Catalog's domain writes no currency symbol: the symbol is the business's own
`MoneyFormat` (GH-318), in every layout. Every module of the package is read, so a new one is
covered. Docstrings may show an example; no other string may hold a `$`."""

import ast
from pathlib import Path

DOMAIN = Path(__file__).resolve().parents[2] / "app" / "catalog" / "domain"


def dollar_literals(source: str) -> list[int]:
    """The lines of every string literal holding a `$`, docstrings aside."""
    tree = ast.parse(source)
    docstrings: set[int] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Module | ast.ClassDef | ast.FunctionDef | ast.AsyncFunctionDef):
            first = node.body[0] if node.body else None
            if isinstance(first, ast.Expr) and isinstance(first.value, ast.Constant):
                docstrings.add(id(first.value))
    return [
        node.lineno
        for node in ast.walk(tree)
        if isinstance(node, ast.Constant)
        and isinstance(node.value, str)
        and "$" in node.value
        and id(node) not in docstrings
    ]


def test_no_catalog_domain_module_holds_a_dollar_literal() -> None:
    modules = sorted(DOMAIN.glob("*.py"))

    assert {"text.py", "figures.py", "entry.py", "spanish_layout.py"} <= {m.name for m in modules}
    assert {m.name: dollar_literals(m.read_text(encoding="utf-8")) for m in modules} == {
        m.name: [] for m in modules
    }


def test_a_dollar_literal_outside_a_docstring_is_found() -> None:
    source = '"""doc $1"""\n\ndef money() -> str:\n    """doc $2"""\n    return "$" + "x"\n'

    assert dollar_literals(source) == [5]
