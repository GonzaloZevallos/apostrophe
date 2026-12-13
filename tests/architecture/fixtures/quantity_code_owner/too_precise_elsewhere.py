from typing import ClassVar


class GramsTooPrecise(ValueError):
    code: ClassVar[str] = "stock.foo_too_precise"
