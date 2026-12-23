"""A variety and its price history (CONTEXT.md: Variety, Price entry, Current price).

`Variety` is the aggregate root: its price entries are only recorded or deleted
through it, so "one price entry per variety per effective date" holds in one place.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
from enum import Enum
from itertools import pairwise
from typing import ClassVar

from app.shared.names import NameProblem, collapse_spaces, name_key, name_problem
from app.shared.quantity import Quantity, QuantityTooManyDecimals
from app.shared.unit import Unit

NAME_MAX_LENGTH = 60
MAX_BULK_STEPS = 5


class ProductRuleBroken(ValueError):
    """A rule of varieties and their prices was broken; the message says which."""

    code: ClassVar[str] = "variety.rule_broken"


class InvalidName(ProductRuleBroken):
    code: ClassVar[str] = "variety.name_invalid"


class InvalidPriceEntry(ProductRuleBroken):
    code: ClassVar[str] = "variety.price_entry_invalid"


class CustomerTypePriceNotBelowList(ProductRuleBroken):
    code: ClassVar[str] = "variety.vip_price_not_below_list"


class DuplicateEffectiveDate(ProductRuleBroken):
    code: ClassVar[str] = "variety.duplicate_effective_date"


class UnknownPriceEntry(ProductRuleBroken):
    code: ClassVar[str] = "variety.price_entry_not_found"


class ProductArchived(LookupError):
    """An archived variety is read-only: for anything new it is gone (docs/product/varieties.md)."""

    code: ClassVar[str] = "variety.archived"

    def __init__(self, product_id: int | None = None) -> None:
        super().__init__("the variety is archived")
        self.product_id = product_id


@dataclass(frozen=True)
class ProductName:
    """A variety's name, with inner whitespace collapsed. Two names that differ only in
    case are the same name (`key`)."""

    value: str

    def __post_init__(self) -> None:
        problem = name_problem(self.value, NAME_MAX_LENGTH)
        if problem is NameProblem.EMPTY:
            raise InvalidName("a variety needs a name")
        if problem is NameProblem.UNTRIMMED:
            raise InvalidName("a variety name has no leading, trailing or repeated spaces")
        if problem is NameProblem.TOO_LONG:
            raise InvalidName(f"a variety name has at most {NAME_MAX_LENGTH} characters")

    @classmethod
    def of(cls, raw: str) -> ProductName:
        return cls(collapse_spaces(raw))

    @property
    def key(self) -> str:
        return name_key(self.value)


@dataclass(frozen=True)
class BulkTerms:
    price: int
    minimum: Quantity


@dataclass(frozen=True)
class PriceEntry:
    """Prices are whole pesos per gram (docs/adr/0001)."""

    effective_from: date
    list_price: int
    # CONTEXT.md: Bulk step. Held in the order given: a wrong order is refused, never sorted.
    steps: tuple[BulkTerms, ...] = ()
    # For VIP customers (CONTEXT.md: VIP price). `None` means no VIP price; it is never
    # compared with a bulk price.
    vip_price: int | None = None
    id: int | None = None

    def __post_init__(self) -> None:
        if self.list_price <= 0:
            raise InvalidPriceEntry("the list price must be positive")
        self._check_steps()
        if self.vip_price is not None:
            if self.vip_price <= 0:
                raise InvalidPriceEntry("the VIP price must be positive")
            if self.vip_price >= self.list_price:
                raise CustomerTypePriceNotBelowList(
                    "the VIP price must be lower than the list price"
                )

    def _check_steps(self) -> None:
        if len(self.steps) > MAX_BULK_STEPS:
            raise InvalidPriceEntry("a price entry has at most five bulk steps")
        for step in self.steps:
            self._check_step(step)
        for before, after in pairwise(self.steps):
            if after.minimum.hundredths <= before.minimum.hundredths:
                raise InvalidPriceEntry("each bulk minimum must be higher than the one before")
            if after.price >= before.price:
                raise InvalidPriceEntry("each bulk price must be lower than the one before")

    def _check_step(self, step: BulkTerms) -> None:
        if step.price <= 0:
            raise InvalidPriceEntry("the bulk price must be positive")
        if step.price >= self.list_price:
            raise InvalidPriceEntry("the bulk price must be lower than the list price")
        if not step.minimum.is_positive:
            raise InvalidPriceEntry("the bulk minimum must be more than zero grams")

    @classmethod
    def of(
        cls,
        effective_from: date,
        list_price: int,
        bulk_price: int | None = None,
        bulk_minimum: Quantity | None = None,
        id: int | None = None,
        vip_price: int | None = None,
    ) -> PriceEntry:
        steps: tuple[BulkTerms, ...] = ()
        if bulk_price is not None and bulk_minimum is not None:
            steps = (BulkTerms(bulk_price, bulk_minimum),)
        elif bulk_price is not None or bulk_minimum is not None:
            raise InvalidPriceEntry("a bulk price and a bulk minimum go together")
        return cls(
            effective_from=effective_from,
            list_price=list_price,
            steps=steps,
            vip_price=vip_price,
            id=id,
        )


class NameHolder(Enum):
    """Who holds a name within one business: a live variety, or an archived one that
    keeps its name reserved (docs/adr/0032)."""

    LIVE = "live"
    ARCHIVED = "archived"


@dataclass
class Product:
    name: ProductName
    unit: Unit
    price_entries: tuple[PriceEntry, ...] = ()
    id: int | None = None
    archived_at: datetime | None = None

    @property
    def is_archived(self) -> bool:
        return self.archived_at is not None

    def archive(self, at: datetime) -> None:
        """Takes the variety out of every list and picker. Idempotent: the first instant
        stays. Never refused because of history; only deleting is guarded by it."""
        if self.archived_at is None:
            self.archived_at = at

    def restore(self) -> None:
        self.archived_at = None

    def _require_live(self) -> None:
        if self.is_archived:
            raise ProductArchived

    def rename(self, name: ProductName) -> None:
        self._require_live()
        self.name = name

    def record_price(self, entry: PriceEntry) -> None:
        self._require_live()
        if any(e.effective_from == entry.effective_from for e in self.price_entries):
            raise DuplicateEffectiveDate(
                f"{self.name.value} already has a price effective from {entry.effective_from}"
            )
        self.price_entries = (*self.price_entries, entry)

    def require_unit_fits(self, unit: Unit, threshold: Quantity | None) -> None:
        """Refuses a `unit` that cannot hold a stored quantity: the Bulk minimum of any Price
        entry, past ones included since entries are never edited, then the Low-stock
        threshold. The Bulk minimum is the one reported when both misfit. The refusal names
        the field and never the value."""
        for entry in self.price_entries:
            if not all(unit.admits(step.minimum) for step in entry.steps):
                raise QuantityTooManyDecimals(field="bulk_minimum")
        if threshold is not None and not unit.admits(threshold):
            raise QuantityTooManyDecimals(field="low_stock_threshold")

    def delete_price(self, entry_id: int) -> None:
        """A mistaken entry is deleted, never rewritten (docs/adr/0003)."""
        self._require_live()
        remaining = tuple(e for e in self.price_entries if e.id != entry_id)
        if len(remaining) == len(self.price_entries):
            raise UnknownPriceEntry(f"{self.name.value} has no price entry {entry_id}")
        self.price_entries = remaining

    def current_price(self, on: date) -> PriceEntry | None:
        effective = (e for e in self.price_entries if e.effective_from <= on)
        return max(effective, key=lambda e: e.effective_from, default=None)

    def price_history(self) -> tuple[PriceEntry, ...]:
        """Newest first."""
        return tuple(sorted(self.price_entries, key=lambda e: e.effective_from, reverse=True))
