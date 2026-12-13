from typing import ClassVar

CODE = "quantity.too_many_decimals"


class Indirect(ValueError):
    code: ClassVar[str] = CODE
