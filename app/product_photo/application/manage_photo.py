"""Saving, removing and serving a Product photo (docs/product/product-photo.md).

A read never commits, and every miss is the same refusal. What refuses a write belongs to
the port: a refusal raises out of the call, so nothing is committed.
"""

from app.product_photo.application.ports import ProductPhotos
from app.product_photo.domain.photo import PhotoNotFound, ProductPhoto
from app.shared.transaction import Transaction


def save_photo(
    photos: ProductPhotos,
    transaction: Transaction,
    product_id: int,
    photo: bytes,
    thumbnail: bytes,
) -> str:
    version = photos.save(product_id, ProductPhoto.from_upload(photo, thumbnail))
    transaction.commit()
    return version


def remove_photo(photos: ProductPhotos, transaction: Transaction, product_id: int) -> None:
    photos.remove(product_id)
    transaction.commit()


def read_photo(photos: ProductPhotos, product_id: int, version: str) -> bytes:
    return _found(photos.photo(product_id, version))


def read_thumbnail(photos: ProductPhotos, product_id: int, version: str) -> bytes:
    return _found(photos.thumbnail(product_id, version))


def _found(image: bytes | None) -> bytes:
    if image is None:
        raise PhotoNotFound()
    return image
