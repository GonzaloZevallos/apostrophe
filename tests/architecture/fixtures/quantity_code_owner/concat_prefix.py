from typing import ClassVar


class Concatenated(ValueError):
    code: ClassVar[str] = "quantity." + "too_many_decimals"
