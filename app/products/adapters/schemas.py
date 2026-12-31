from datetime import date
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, PlainSerializer

from app.money_schema import MoneyAmount, MoneyOut
from app.products.domain.cost_and_margins import CostAndMargins
from app.products.domain.product import PriceEntry, Product
from app.shared.unit import Unit

# Quantity go out as a JSON number; they never carry more than two decimals.
QuantityOut = Annotated[Decimal, PlainSerializer(float, return_type=float, when_used="json")]


class ProductIn(BaseModel):
    name: str
    unit: Unit = Unit.GRAM


class ProductEditIn(BaseModel):
    """`unit` is optional: leaving it out, or sending the current one, changes nothing."""

    name: str
    unit: Unit | None = None


class PriceEntryIn(BaseModel):
    effective_from: date
    list_price: MoneyAmount
    bulk_price: MoneyAmount | None = None
    bulk_minimum: Decimal | None = None
    vip_price: MoneyAmount | None = None


class BulkStepOut(BaseModel):
    price: MoneyOut
    minimum: QuantityOut


class PriceEntryOut(BaseModel):
    id: int
    effective_from: date
    list_price: MoneyOut
    bulk_price: MoneyOut | None
    bulk_minimum: QuantityOut | None
    vip_price: MoneyOut | None
    # Every step, in the order the entry holds them; `bulk_price` and `bulk_minimum` are
    # the first one's.
    steps: list[BulkStepOut]

    @classmethod
    def of(cls, entry: PriceEntry) -> "PriceEntryOut":
        assert entry.id is not None, "only stored entries go out"
        steps = [
            BulkStepOut(price=Decimal(step.price), minimum=step.minimum.as_decimal())
            for step in entry.steps
        ]
        first = steps[0] if steps else None
        return cls(
            id=entry.id,
            effective_from=entry.effective_from,
            list_price=Decimal(entry.list_price),
            bulk_price=None if first is None else first.price,
            bulk_minimum=None if first is None else first.minimum,
            vip_price=None if entry.vip_price is None else Decimal(entry.vip_price),
            steps=steps,
        )


class TypePriceOut(BaseModel):
    customer_type_id: int
    price: MoneyOut


class CurrentPriceOut(PriceEntryOut):
    """The entry in force, with the price each customer type has in it (docs/adr/0059):
    in this part, only the VIP type's."""

    type_prices: list[TypePriceOut]

    @classmethod
    def with_types(cls, entry: PriceEntry, vip_type_id: int | None) -> "CurrentPriceOut":
        base = PriceEntryOut.of(entry)
        type_prices = (
            []
            if vip_type_id is None or entry.vip_price is None
            else [TypePriceOut(customer_type_id=vip_type_id, price=Decimal(entry.vip_price))]
        )
        return cls(**base.model_dump(), type_prices=type_prices)


class ProductOut(BaseModel):
    id: int
    name: str
    unit: Unit
    # The price in force on the day asked for (today, unless the caller asked for
    # another day, docs/adr/0011); `null` when the product has none that day.
    current_price: CurrentPriceOut | None
    archived: bool
    # True once the unit can no longer change: the product has history or is archived.
    unit_locked: bool
    # The version of the current photo; it changes on every write. `null` only when the
    # product has no photo.
    photo_version: str | None

    @classmethod
    def of(
        cls,
        product: Product,
        day: date,
        vip_type_id: int | None,
        *,
        unit_locked: bool,
        photo_version: str | None,
    ) -> "ProductOut":
        assert product.id is not None, "only stored products go out"
        price = product.current_price(day)
        return cls(
            id=product.id,
            name=product.name.value,
            unit=product.unit,
            current_price=None if price is None else CurrentPriceOut.with_types(price, vip_type_id),
            archived=product.is_archived,
            unit_locked=unit_locked,
            photo_version=photo_version,
        )


class PriceMarginOut(BaseModel):
    rule: Literal["list", "bulk", "vip"]
    percent: int


class ProductCostOut(BaseModel):
    """What the latest costed Purchase cost per unit, in the unit of the business's decimals
    and sent in currency units (docs/adr/0058), and the margin against each price in use.
    `amount` is `null` while the cost is pending."""

    amount: MoneyOut | None
    margins: list[PriceMarginOut]

    @classmethod
    def of(cls, result: CostAndMargins | None) -> "ProductCostOut | None":
        if result is None:
            return None
        return cls(
            amount=None if result.cost is None else Decimal(result.cost),
            margins=[PriceMarginOut(rule=m.rule.value, percent=m.percent) for m in result.margins],
        )


class ProductDetailOut(ProductOut):
    """One product's page: also the one removal action it offers, worked out from history
    when it is read (`null` for an archived product)."""

    removal: Literal["delete", "archive"] | None
    # `null` for an archived product; `{amount: null, margins: []}` while the cost is pending.
    cost: ProductCostOut | None
