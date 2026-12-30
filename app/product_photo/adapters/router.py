"""The routes of a Product's photo (docs/product/product-photo.md)."""

from base64 import b64decode
from collections.abc import Iterator
from contextlib import contextmanager
from typing import Annotated

from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.accounts.adapters.deps import CurrentBusinessId
from app.db import get_session
from app.http_errors import Refused, TranslateErrors
from app.product_photo.adapters.limited_body_route import LimitedBodyRoute
from app.product_photo.adapters.sql_product_photos import SqlProductPhotos
from app.product_photo.application import manage_photo
from app.product_photo.application.errors import ArchivedProduct, UnknownProduct
from app.product_photo.domain.jpeg import NotAnImage
from app.product_photo.domain.photo import PhotoLimitReached, PhotoNotFound, PhotoTooBig
from app.products.application.errors import ProductArchived, ProductNotFound

router = APIRouter(
    prefix="/api/products/{product_id}/photo",
    tags=["product-photo"],
    route_class=LimitedBodyRoute,
)

SessionDep = Annotated[Session, Depends(get_session)]


def get_photos(session: SessionDep, business_id: CurrentBusinessId) -> SqlProductPhotos:
    return SqlProductPhotos(session, business_id)


PhotosDep = Annotated[SqlProductPhotos, Depends(get_photos)]

as_http = TranslateErrors(
    [
        (404, (PhotoNotFound,)),
        (409, (PhotoLimitReached,)),
        (413, (PhotoTooBig,)),
        (422, (NotAnImage,)),
    ]
)


class PhotoUpload(BaseModel):
    photo: str
    thumbnail: str


class SavedPhoto(BaseModel):
    version: str


def _decoded(text: str) -> bytes:
    # `ValueError`, not only `binascii.Error`: non-ASCII text raises a plain one.
    try:
        return b64decode(text, validate=True)
    except ValueError:
        raise NotAnImage() from None


@contextmanager
def _refusing_the_product() -> Iterator[None]:
    """The products hexagon's codes, with the signal's own fixed text: `ProductNotFound`
    itself is never raised, its message carries the id."""
    try:
        yield
    except UnknownProduct as signal:
        raise Refused(404, str(signal), ProductNotFound.code) from signal
    except ArchivedProduct as signal:
        raise Refused(404, str(signal), ProductArchived.code) from signal


@router.put("")
def save_photo(
    product_id: int, upload: PhotoUpload, photos: PhotosDep, session: SessionDep
) -> SavedPhoto:
    with _refusing_the_product(), as_http:
        photo, thumbnail = _decoded(upload.photo), _decoded(upload.thumbnail)
        version = manage_photo.save_photo(photos, session, product_id, photo, thumbnail)
    return SavedPhoto(version=version)


@router.delete("", status_code=204)
def remove_photo(product_id: int, photos: PhotosDep, session: SessionDep) -> None:
    with _refusing_the_product(), as_http:
        manage_photo.remove_photo(photos, session, product_id)


@router.get("/{version}", response_class=Response, responses={200: {"content": {"image/jpeg": {}}}})
def read_photo(product_id: int, version: str, photos: PhotosDep) -> Response:
    with as_http:
        image = manage_photo.read_photo(photos, product_id, version)
    return Response(content=image, media_type="image/jpeg")


@router.get(
    "/{version}/thumbnail",
    response_class=Response,
    responses={200: {"content": {"image/jpeg": {}}}},
)
def read_thumbnail(product_id: int, version: str, photos: PhotosDep) -> Response:
    with as_http:
        image = manage_photo.read_thumbnail(photos, product_id, version)
    return Response(content=image, media_type="image/jpeg")
