"""Why a Product photo write was refused, when the reason is the Product and not the photo.

`application/` never imports another hexagon (CODING_STANDARDS section 1), so these are
only signals: they carry no `code` and are never registered with `TranslateErrors`. A
router catches them and answers a `Refused` with the signal's own text and the code of the
products hexagon's class, so a photo route answers the code every Product route answers.
The messages are fixed text with no id.
"""


class UnknownProduct(LookupError):
    """No Product of this Business has that id, whether or not another Business has it."""

    def __init__(self) -> None:
        super().__init__("no such product")


class ArchivedProduct(LookupError):
    def __init__(self) -> None:
        super().__init__("the product is archived")
