"""`VarietiesImport` (`app/spreadsheet_import/application/ports.py`) over varieties'
own tables and domain rules (CODING_STANDARDS section 1; the plan's invariant: an
owner's import adapter writes only its own hexagon's tables).

`check_price_history` builds one `Variety` per key and replays `PriceEntry.of` and
`Variety.record_price` against it, so the duplicate-effective-date rule — and every
other rule `Variety.record_price` enforces — runs over a row's whole history at once,
never one row at a time against the database. No `Variety` and no database id crosses
back through `VarietiesImport`: a row's result is its own rule's code, or nothing.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.products.adapters.sql_products import SqlProducts
from app.products.adapters.tables import PriceEntryRow, ProductRow
from app.products.adapters.vip_type_prices import SqlVipTypePrices
from app.products.application.manage_prices import record_imported_price_entry
from app.products.application.manage_products import register_product
from app.products.application.ports import MoneyFormatReader, Products
from app.products.domain.product import (
    InvalidName,
    PriceEntry,
    Product,
    ProductName,
    ProductRuleBroken,
)
from app.shared.money import MoneyFormat, TooManyDecimals, domain_amount_within
from app.shared.transaction import Transaction
from app.shared.unit import Unit
from app.spreadsheet_import.application.ports import Refusal, VarietyKey
from app.spreadsheet_import.domain.rows import PriceHistoryRow


class ProductsImport:
    """`VarietiesImport` for one business."""

    def __init__(self, session: Session, business_id: int, money_format: MoneyFormatReader) -> None:
        self._session = session
        self._business_id = business_id
        self._money_format = money_format

    def has_records(self) -> bool:
        statement = (
            select(func.count())
            .select_from(ProductRow)
            .where(ProductRow.business_id == self._business_id)
        )
        if self._session.scalar(statement):
            return True
        statement = (
            select(func.count())
            .select_from(PriceEntryRow)
            .where(PriceEntryRow.business_id == self._business_id)
        )
        return bool(self._session.scalar(statement))

    def check_name(self, raw: str) -> VarietyKey | Refusal:
        try:
            name = ProductName.of(raw)
        except InvalidName as exc:
            return Refusal(code=exc.code)
        return VarietyKey(key=name.key, name=name.value)

    def check_price_history(
        self, rows: Sequence[PriceHistoryRow], keys: Mapping[str, str]
    ) -> Sequence[Refusal | None]:
        varieties: dict[str, Product] = {}
        results: list[Refusal | None] = []
        shown = self._money_format.current()
        for row in rows:
            key = keys[row.variety]
            variety = varieties.get(key)
            if variety is None:
                variety = Product(ProductName.of(row.variety), unit=Unit.GRAM)
                varieties[key] = variety
            try:
                bulk_price = None if row.bulk_price is None else _whole(row.bulk_price, shown)
                entry = PriceEntry.of(
                    row.effective,
                    _whole(row.list_price, shown),
                    bulk_price,
                    row.bulk_minimum,
                    vip_price=bulk_price,
                )
                variety.record_price(entry)
            except (ProductRuleBroken, TooManyDecimals) as exc:
                results.append(Refusal(code=exc.code))
                continue
            results.append(None)
        return results

    def write_variety(self, name: str, transaction: Transaction) -> int:
        variety = register_product(self._varieties(), transaction, name, Unit.GRAM)
        assert variety.id is not None
        return variety.id

    def write_price_entry(
        self,
        variety_id: int,
        row: PriceHistoryRow,
        transaction: Transaction,
        *,
        with_vip_price: bool = True,
    ) -> None:
        # An imported entry with a bulk price carries VIP price = bulk price, so a VIP
        # customer keeps paying what the sheet charged — but only while the import
        # leaves Clientes VIP on: a rule that is off stores nothing (docs/adr/0034). It is
        # stored as a row of the VIP type, so the type exists before the first entry.
        record_imported_price_entry(
            self._varieties(),
            self._money_format,
            transaction,
            variety_id,
            row.effective,
            row.list_price,
            row.bulk_price,
            row.bulk_minimum,
            vip_price=row.bulk_price if with_vip_price else None,
            vip_prices=SqlVipTypePrices(self._session, self._business_id),
        )

    def _varieties(self) -> Products:
        return SqlProducts(self._session, self._business_id)


def _whole(amount: int, shown: MoneyFormat) -> int:
    """A sheet's amount as a domain amount, checked by value against the business's
    decimals (docs/adr/0058)."""
    return domain_amount_within(Decimal(amount), shown)
