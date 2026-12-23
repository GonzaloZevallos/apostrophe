from collections.abc import Collection, Sequence
from dataclasses import dataclass
from datetime import date

from sqlalchemy import ColumnElement, SQLColumnExpression, delete, exists, select, update
from sqlalchemy.orm import Session

from app.db import (
    domain_amount,
    flush_or_refuse,
    money_of_domain,
    money_scale_factor,
    money_stored_value,
    scaled,
)
from app.products.adapters.tables import PriceEntryRow, ProductRow
from app.products.adapters.vip_type_prices import SqlVipTypePrices
from app.products.domain.product import NameHolder, PriceEntry, Product, ProductName
from app.sales.adapters.tables import SaleLineRow
from app.shared.money import Money
from app.shared.quantity import Quantity
from app.shared.reference import ReferenceRefused
from app.shared.unit import Unit
from app.stock.adapters.tables import StockEntryRow, StockWithdrawalLineRow


@dataclass(frozen=True)
class ListedCurrentPrice:
    """A listed product with the price entry in force on a day, read in hundredths so cents
    are kept: the catalog's view, which never turns a price into whole units."""

    product_id: int
    name: str
    list_price: Money | None
    bulk_price: Money | None
    bulk_minimum: Quantity | None


class UnstorableBulkSteps(RuntimeError):
    """The columns hold one Bulk step, so saving more would drop steps without saying so.
    No request can build that entry. Temporary: removed, with its test, by the part of
    GH-1762 that stores several steps."""

    def __init__(self) -> None:
        super().__init__("a price entry with more than one bulk step cannot be stored yet")


class SqlProducts:
    """The `Products` port over SQLAlchemy, for one business. Every statement filters
    on that business; a variety of another business is, from here, a variety that does
    not exist (docs/adr/0004). Writes flush; the use case commits."""

    def __init__(self, session: Session, business_id: int) -> None:
        self._session = session
        self._business_id = business_id
        self._vip_prices = SqlVipTypePrices(session, business_id)

    def add(self, product: Product) -> Product:
        row = ProductRow(
            business_id=self._business_id,
            name=product.name.value,
            name_key=product.name.key,
            unit=product.unit.value,
        )
        row.price_entries = [self._entry_row(e) for e in product.price_entries]
        self._session.add(row)
        self._session.flush()
        return self._product(row)

    def get(self, product_id: int) -> Product | None:
        row = self._row(product_id)
        return None if row is None else self._product(row)

    def units_of(self, product_ids: Collection[int]) -> dict[int, Unit]:
        """The Unit of each of this business's products among `product_ids`, archived ones
        included, in one query. An id that is unknown or another business's is left out."""
        if not product_ids:
            return {}
        rows = self._session.execute(
            select(ProductRow.id, ProductRow.unit).where(
                ProductRow.business_id == self._business_id, ProductRow.id.in_(product_ids)
            )
        ).all()
        return {row.id: Unit(row.unit) for row in rows}

    def all_units(self) -> dict[int, Unit]:
        """The Unit of every product of this business, archived ones included, in one query.
        Another business's products are never in it."""
        rows = self._session.execute(
            select(ProductRow.id, ProductRow.unit).where(
                ProductRow.business_id == self._business_id
            )
        ).all()
        return {row.id: Unit(row.unit) for row in rows}

    def listed(self) -> list[Product]:
        return self._by_name(ProductRow.archived_at.is_(None))

    def listed_current_prices(self, day: date) -> list[ListedCurrentPrice]:
        """Every listed product by name key, with the entry in force on `day` (the latest
        effective on or before it), amounts in hundredths through `scaled`."""
        factor = money_scale_factor(self._session, self._business_id)
        products = self._session.execute(
            select(ProductRow.id, ProductRow.name)
            .where(ProductRow.business_id == self._business_id, ProductRow.archived_at.is_(None))
            .order_by(ProductRow.name_key)
        ).all()
        entries = self._session.execute(
            select(
                PriceEntryRow.variety_id,
                scaled(PriceEntryRow.list_price, factor),
                scaled(PriceEntryRow.bulk_price, factor),
                PriceEntryRow.bulk_minimum_hundredths,
            )
            .where(
                PriceEntryRow.business_id == self._business_id,
                PriceEntryRow.variety_id.in_([p.id for p in products]),
                PriceEntryRow.effective_on <= day,
            )
            .order_by(PriceEntryRow.effective_on)
        ).all()
        in_force = {entry.variety_id: entry for entry in entries}
        found: list[ListedCurrentPrice] = []
        for product in products:
            entry = in_force.get(product.id)
            if entry is None:
                found.append(ListedCurrentPrice(product.id, product.name, None, None, None))
                continue
            found.append(
                ListedCurrentPrice(
                    product_id=product.id,
                    name=product.name,
                    list_price=Money(entry[1]),
                    bulk_price=None if entry[2] is None else Money(entry[2]),
                    bulk_minimum=None if entry[3] is None else Quantity(entry[3]),
                )
            )
        return found

    def archived(self) -> list[Product]:
        return self._by_name(ProductRow.archived_at.is_not(None))

    def _by_name(self, archival: ColumnElement[bool]) -> list[Product]:
        statement = (
            select(ProductRow)
            .where(ProductRow.business_id == self._business_id, archival)
            .order_by(ProductRow.name_key)
        )
        rows = self._session.scalars(statement).all()
        entries = self._entries_of([row.id for row in rows])
        return [_product(row, entries.get(row.id, ())) for row in rows]

    def save(self, product: Product) -> Product:
        assert product.id is not None, "save takes a variety that was added"
        row = self._row(product.id)
        if row is None:
            # Deleted by a partner since it was read: the caller asks its own lookup.
            raise ReferenceRefused
        # Built before the row changes, so a refused entry leaves the loaded row as it was.
        added = [self._entry_row(e) for e in product.price_entries if e.id is None]
        row.name = product.name.value
        row.name_key = product.name.key
        row.archived_at = product.archived_at
        kept = {e.id for e in product.price_entries if e.id is not None}
        row.price_entries = [*(r for r in row.price_entries if r.id in kept), *added]
        flush_or_refuse(self._session)
        return self._product(row)

    def name_holder(self, name: ProductName, *, other_than: int | None = None) -> NameHolder | None:
        statement = select(ProductRow.archived_at).where(
            ProductRow.business_id == self._business_id, ProductRow.name_key == name.key
        )
        if other_than is not None:
            statement = statement.where(ProductRow.id != other_than)
        found = self._session.execute(statement).first()
        if found is None:
            return None
        return NameHolder.LIVE if found.archived_at is None else NameHolder.ARCHIVED

    def has_history(self, product_id: int) -> bool:
        return bool(self._session.scalar(select(self._history_exists(product_id))))

    def with_history(self, product_ids: Sequence[int]) -> set[int]:
        if not product_ids:
            return set()
        statement = select(ProductRow.id).where(
            ProductRow.business_id == self._business_id,
            ProductRow.id.in_(product_ids),
            self._history_exists(ProductRow.id),
        )
        return set(self._session.scalars(statement))

    def change_unit(self, product_id: int, unit: Unit) -> bool:
        """One statement: the history check and the write cannot be pulled apart by a
        sale, an entry or a withdrawal recorded in between."""
        statement = (
            update(ProductRow)
            .where(
                ProductRow.id == product_id,
                ProductRow.business_id == self._business_id,
                ProductRow.archived_at.is_(None),
                ~self._history_exists(ProductRow.id),
            )
            .values(unit=unit.value)
            .returning(ProductRow.id)
        )
        changed = self._session.execute(statement).first()
        self._session.expire_all()
        return changed is not None

    def remove_price_entries(self, product_id: int) -> None:
        self._session.execute(
            delete(PriceEntryRow).where(
                PriceEntryRow.variety_id == product_id,
                PriceEntryRow.business_id == self._business_id,
            )
        )
        self._session.expire_all()

    def remove_unused(self, product_id: int) -> bool:
        """One statement: the history check and the delete cannot be pulled apart by a
        sale, an entry or a withdrawal recorded in between (the foreign keys close the rest)."""
        statement = (
            delete(ProductRow)
            .where(
                ProductRow.id == product_id,
                ProductRow.business_id == self._business_id,
                ~self._history_exists(product_id),
            )
            .returning(ProductRow.id)
        )
        removed = self._session.execute(statement).first()
        self._session.expire_all()
        return removed is not None

    def _history_exists(self, product_id: SQLColumnExpression[int] | int) -> ColumnElement[bool]:
        lines = exists().where(
            SaleLineRow.variety_id == product_id, SaleLineRow.business_id == self._business_id
        )
        entries = exists().where(
            StockEntryRow.variety_id == product_id, StockEntryRow.business_id == self._business_id
        )
        withdrawn = exists().where(
            StockWithdrawalLineRow.variety_id == product_id,
            StockWithdrawalLineRow.business_id == self._business_id,
        )
        return lines | entries | withdrawn

    def _row(self, product_id: int) -> ProductRow | None:
        statement = select(ProductRow).where(
            ProductRow.id == product_id, ProductRow.business_id == self._business_id
        )
        return self._session.scalar(statement)

    def _units(self, hundredths: int | None) -> int | None:
        """A read amount as the domain's int, in the unit of the business's decimals."""
        return (
            None
            if hundredths is None
            else domain_amount(self._session, self._business_id, hundredths)
        )

    def _stored(self, units: int) -> int:
        """A domain amount as the integer this business's column holds."""
        return money_stored_value(
            self._session,
            self._business_id,
            money_of_domain(self._session, self._business_id, units),
        )

    def _stored_or_none(self, units: int | None) -> int | None:
        return None if units is None else self._stored(units)

    def _entry_row(self, entry: PriceEntry) -> PriceEntryRow:
        if len(entry.steps) > 1:
            raise UnstorableBulkSteps
        step = entry.steps[0] if entry.steps else None
        return PriceEntryRow(
            business_id=self._business_id,
            effective_on=entry.effective_from,
            list_price=self._stored(entry.list_price),
            bulk_price=self._stored_or_none(None if step is None else step.price),
            bulk_minimum_hundredths=None if step is None else step.minimum.hundredths,
        )

    def _product(self, row: ProductRow) -> Product:
        return _product(row, self._entries_of([row.id]).get(row.id, ()))

    def _entries_of(self, product_ids: Sequence[int]) -> dict[int, tuple[PriceEntry, ...]]:
        """The price entries of the listed products, their amounts read in hundredths inside
        the statement that loads them: one statement whatever the number of products, and
        one more for the VIP prices, which are rows of the VIP type (docs/adr/0059)."""
        if not product_ids:
            return {}
        factor = money_scale_factor(self._session, self._business_id)
        statement = (
            select(
                PriceEntryRow,
                scaled(PriceEntryRow.list_price, factor),
                scaled(PriceEntryRow.bulk_price, factor),
            )
            .where(
                PriceEntryRow.business_id == self._business_id,
                PriceEntryRow.variety_id.in_(product_ids),
            )
            .order_by(PriceEntryRow.effective_on)
        )
        found = self._session.execute(statement).all()
        vip_prices = self._vip_prices.prices_of([row.id for row, _, _ in found])
        grouped: dict[int, list[PriceEntry]] = {}
        for row, list_price, bulk_price in found:
            grouped.setdefault(row.variety_id, []).append(
                _entry(
                    row,
                    self._units(list_price),
                    self._units(bulk_price),
                    vip_prices.get(row.id),
                )
            )
        return {product_id: tuple(entries) for product_id, entries in grouped.items()}


def _product(row: ProductRow, entries: tuple[PriceEntry, ...]) -> Product:
    return Product(
        name=ProductName(row.name),
        unit=Unit(row.unit),
        price_entries=entries,
        id=row.id,
        archived_at=row.archived_at,
    )


def _entry(
    row: PriceEntryRow, list_price: int | None, bulk_price: int | None, vip_price: int | None
) -> PriceEntry:
    assert list_price is not None, "a price entry always has a list price"
    minimum = row.bulk_minimum_hundredths
    return PriceEntry.of(
        effective_from=row.effective_on,
        list_price=list_price,
        bulk_price=bulk_price,
        bulk_minimum=None if minimum is None else Quantity(minimum),
        vip_price=vip_price,
        id=row.id,
    )
