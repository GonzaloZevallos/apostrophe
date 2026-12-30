"""The Product photo's port (docs/product/product-photo.md). An implementation is built
for one Business and never commits; the caller owns the transaction."""

from typing import Protocol

from app.product_photo.domain.photo import ProductPhoto


class ProductPhotos(Protocol):
    def save(self, product_id: int, photo: ProductPhoto) -> str:
        """Adds or replaces the Product's photo and returns its new version."""
        ...

    def remove(self, product_id: int) -> None: ...

    def photo(self, product_id: int, version: str) -> bytes | None:
        """None when this Business has no such photo of that version."""
        ...

    def thumbnail(self, product_id: int, version: str) -> bytes | None:
        """None when this Business has no such photo of that version."""
        ...
