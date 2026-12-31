"""Nothing under `app/products/` imports `app.product_photo`. The version of a Product's
photo reaches the router only through `app.state.products_photo_versions`, wired in
`app/main.py`."""

from pathlib import Path

from tests.architecture.hexagon import REPO_ROOT, full_imports_of

PRODUCTS = REPO_ROOT / "app" / "products"
FIXTURE = (
    Path(__file__).resolve().parent / "fixtures" / "products_reaching_photo" / "adapters_bad.py"
)


def modules_reaching_photo(root: Path) -> list[str]:
    """Every `module: import` under `root` that is `app.product_photo` or inside it."""
    return sorted(
        f"{module.relative_to(root).as_posix()}: {imported}"
        for module in root.rglob("*.py")
        for imported in full_imports_of(module)
        if imported == "app.product_photo" or imported.startswith("app.product_photo.")
    )


def test_nothing_under_products_imports_product_photo() -> None:
    assert any(PRODUCTS.rglob("*.py"))
    assert modules_reaching_photo(PRODUCTS) == []


def test_the_check_reports_a_products_module_that_imports_product_photo() -> None:
    found = modules_reaching_photo(FIXTURE.parent)

    assert found == ["adapters_bad.py: app.product_photo.adapters.photo_versions.SqlPhotoVersions"]
