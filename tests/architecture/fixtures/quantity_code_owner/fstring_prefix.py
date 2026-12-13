from typing import ClassVar

KIND = "too_many_decimals"


class Formatted(ValueError):
    code: ClassVar[str] = f"quantity.{KIND}"
