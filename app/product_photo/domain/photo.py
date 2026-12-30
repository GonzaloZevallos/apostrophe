"""Stored Product photo (docs/product/product-photo.md).

A `ProductPhoto` is a photo and its thumbnail, both as `rewrite_jpeg` leaves them and both
within the limits: `__post_init__` holds that however the value was built, so one with
metadata or over a limit cannot be represented. The limits are measured on those rewritten
bytes, except the request body's, and `web/src/photo/photoLimits.json` repeats them for the
front. Error messages are fixed text naming the rule, never sizes or data.
"""

from __future__ import annotations

from dataclasses import dataclass
from hashlib import sha256
from typing import ClassVar

from app.product_photo.domain.jpeg import Jpeg, NotAnImage, rewrite_jpeg

MAX_PHOTO_SIDE_PX = 1600
MAX_THUMBNAIL_SIDE_PX = 256
MAX_THUMBNAIL_BYTES = 15_360
# Photo and thumbnail added together: the photo has no byte limit of its own.
MAX_TOTAL_BYTES = 307_200
# The repository's write holds the first. Nothing enforces the request body limit yet: it
# is declared for the routes that will take uploads.
MAX_PHOTOS_PER_BUSINESS = 65
MAX_REQUEST_BODY_BYTES = 460_800


class PhotoTooBig(ValueError):
    code: ClassVar[str] = "product_photo.too_big"

    def __init__(self) -> None:
        super().__init__("a product photo or its thumbnail is over a side or size limit")


class PhotoLimitReached(ValueError):
    code: ClassVar[str] = "product_photo.limit_reached"

    def __init__(self) -> None:
        super().__init__("a business already has as many product photos as it is allowed")


class PhotoNotFound(LookupError):
    code: ClassVar[str] = "product_photo.not_found"

    def __init__(self) -> None:
        super().__init__("the product has no photo")


def _rewritten(data: bytes) -> Jpeg:
    """What `data` holds, if it is exactly `bytes` that the rewriter would not change."""
    if type(data) is not bytes:
        raise NotAnImage()
    jpeg = rewrite_jpeg(data)
    if jpeg.data != data:
        raise NotAnImage()
    return jpeg


@dataclass(frozen=True)
class ProductPhoto:
    photo: bytes
    thumbnail: bytes

    def __post_init__(self) -> None:
        photo = _rewritten(self.photo)
        thumbnail = _rewritten(self.thumbnail)
        if thumbnail.width != thumbnail.height:
            raise NotAnImage()
        if max(photo.width, photo.height) > MAX_PHOTO_SIDE_PX:
            raise PhotoTooBig()
        if thumbnail.width > MAX_THUMBNAIL_SIDE_PX:
            raise PhotoTooBig()
        if len(self.thumbnail) > MAX_THUMBNAIL_BYTES:
            raise PhotoTooBig()
        if len(self.photo) + len(self.thumbnail) > MAX_TOTAL_BYTES:
            raise PhotoTooBig()

    @property
    def checksum(self) -> str:
        return sha256(self.thumbnail + self.photo).hexdigest()

    @classmethod
    def from_upload(cls, photo: bytes, thumbnail: bytes) -> ProductPhoto:
        return cls(rewrite_jpeg(photo).data, rewrite_jpeg(thumbnail).data)
