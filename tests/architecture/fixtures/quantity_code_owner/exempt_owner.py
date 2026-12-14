from typing import ClassVar


class QuantityTooManyDecimals(ValueError):
    code: ClassVar[str] = "quantity.too_many_decimals"
