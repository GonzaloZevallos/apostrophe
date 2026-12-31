"""A products module that reaches `app.product_photo`: the edge the check rejects."""

from app.product_photo.adapters.photo_versions import SqlPhotoVersions

READER = SqlPhotoVersions
