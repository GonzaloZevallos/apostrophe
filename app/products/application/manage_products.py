from collections.abc import Sequence
from datetime import datetime
from typing import Literal

from app.products.application.errors import (
    NameHeldByArchived,
    NameTaken,
    ProductArchived,
    ProductHasHistory,
    ProductNotFound,
    ProductUnitLocked,
)
from app.products.application.ports import (
    ProductLeaving,
    Products,
    ProductThresholds,
    VipTypePrices,
)
from app.products.domain.product import NameHolder, Product, ProductName
from app.shared.transaction import Transaction
from app.shared.unit import Unit


def register_product(
    products: Products, transaction: Transaction, raw_name: str, unit: Unit
) -> Product:
    name = ProductName.of(raw_name)
    _require_name_free(products, name, other_than=None)
    product = products.add(Product(name, unit=unit))
    transaction.commit()
    return product


def edit_product(
    products: Products,
    transaction: Transaction,
    product_id: int,
    raw_name: str,
    unit: Unit | None,
    *,
    thresholds: ProductThresholds,
) -> Product:
    """Rename and, when `unit` differs from the current one, change the unit. The lock is
    read first, then the new unit must hold the Product's Bulk minimums and Low-stock
    threshold, both before anything is written; the guarded `change_unit` is the last word
    against a record that lands in between, and its refusal rolls back whatever this edit
    wrote."""
    product = get_product(products, product_id)
    name = ProductName.of(raw_name)
    changing = unit is not None and unit != product.unit
    if changing and (product.is_archived or product_id in products.with_history([product_id])):
        raise ProductUnitLocked
    if unit is not None and changing:
        product.require_unit_fits(unit, thresholds.threshold_of(product_id))
    product.rename(name)
    _require_name_free(products, name, other_than=product_id)
    if unit is not None and changing and not products.change_unit(product_id, unit):
        transaction.rollback()
        raise ProductUnitLocked
    stored = products.save(product)
    transaction.commit()
    return stored


def unit_locked_ids(products: Products, listed: Sequence[Product]) -> set[int]:
    """The ids of `listed` whose unit is locked: archived ones with no query, the rest in
    one read of the history."""
    locked = {p.id for p in listed if p.is_archived and p.id is not None}
    open_ids = [p.id for p in listed if not p.is_archived and p.id is not None]
    return locked | products.with_history(open_ids)


def _require_name_free(products: Products, name: ProductName, other_than: int | None) -> None:
    holder = products.name_holder(name, other_than=other_than)
    if holder is NameHolder.ARCHIVED:
        raise NameHeldByArchived
    if holder is NameHolder.LIVE:
        raise NameTaken(name.value)


def archive_product(
    products: Products, transaction: Transaction, product_id: int, at: datetime
) -> Product:
    """Never refused because the variety has or lacks history: only deleting is guarded."""
    product = get_product(products, product_id)
    product.archive(at)
    stored = products.save(product)
    transaction.commit()
    return stored


def restore_product(products: Products, transaction: Transaction, product_id: int) -> Product:
    product = get_product(products, product_id)
    product.restore()
    stored = products.save(product)
    transaction.commit()
    return stored


def get_product(products: Products, product_id: int) -> Product:
    product = products.get(product_id)
    if product is None:
        raise ProductNotFound(product_id)
    return product


def list_products(products: Products, *, archived: bool = False) -> list[Product]:
    return products.archived() if archived else products.listed()


def delete_product(
    products: Products,
    leaving: ProductLeaving,
    vip_prices: VipTypePrices,
    transaction: Transaction,
    product_id: int,
) -> None:
    """Only a variety with no history is deleted: the common refusal writes nothing, and
    the last word is one guarded delete after the dependents, in one transaction. The
    product's type-price rows go before its price entries, which they reference."""
    product = get_product(products, product_id)
    if product.is_archived:
        raise ProductArchived(product_id)
    if products.has_history(product_id):
        raise ProductHasHistory
    leaving.leaving(product_id)
    vip_prices.remove_for_product(product_id)
    products.remove_price_entries(product_id)
    if not products.remove_unused(product_id):
        transaction.rollback()
        raise ProductHasHistory
    transaction.commit()


def removal_offered(products: Products, product: Product) -> Literal["delete", "archive"] | None:
    """`None` for an archived variety; otherwise the one removal its page offers."""
    if product.is_archived:
        return None
    assert product.id is not None
    return "archive" if products.has_history(product.id) else "delete"
