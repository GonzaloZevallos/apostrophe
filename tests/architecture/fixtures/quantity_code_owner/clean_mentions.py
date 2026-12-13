from typing import ClassVar


class _CellError(ValueError):
    def __init__(self, kind: str) -> None:
        super().__init__(kind)


class MoneyTooManyDecimals(ValueError):
    code: ClassVar[str] = "money.too_many_decimals"


PREFIX = "quantity."
PROBLEM = _CellError("grams_too_precise")
