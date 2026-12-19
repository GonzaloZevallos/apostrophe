"""Use-case errors that are not already domain rules (CODING_STANDARDS section 9): a
fixed message, no data."""

from typing import ClassVar


class SaleNotFound(LookupError):
    code: ClassVar[str] = "sale.not_found"

    def __init__(self) -> None:
        super().__init__("no such sale")


class SaveKeyAlreadyUsed(Exception):
    code: ClassVar[str] = "sale.key_already_used"

    def __init__(self) -> None:
        super().__init__("save key already used")


class SaveKeyTaken(Exception):
    """Internal: a request lost the race for a Save key. It has no code and is never
    shown; the message carries neither the key nor any content."""

    def __init__(self) -> None:
        super().__init__("save key taken")
