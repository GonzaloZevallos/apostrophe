from typing import ClassVar


class StockTooMany(ValueError):
    code: ClassVar[str] = "quantity.not_positive"
