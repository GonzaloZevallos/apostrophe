"""The routes of a Product's photo (docs/product/product-photo.md)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.accounts.adapters.deps import CurrentBusinessId
from app.db import get_session
from app.http_errors import Refused, TranslateErrors
from app.product_photo.adapters.sql_product_photos import SqlProductPhotos
from app.product_photo.application import manage_photo
from app.product_photo.application.errors import ArchivedProduct, UnknownProduct
from app.product_photo.domain.photo import PhotoNotFound
from app.products.application.errors import ProductArchived, ProductNotFound

router = APIRouter(prefix="/api/products/{product_id}/photo", tags=["product-photo"])

SessionDep = Annotated[Session, Depends(get_session)]


def get_photos(session: SessionDep, business_id: CurrentBusinessId) -> SqlProductPhotos:
    return SqlProductPhotos(session, business_id)


PhotosDep = Annotated[SqlProductPhotos, Depends(get_photos)]

as_http = TranslateErrors([(404, (PhotoNotFound,))])


@router.delete("", status_code=204)
def remove_photo(product_id: int, photos: PhotosDep, session: SessionDep) -> None:
    # The products hexagon's codes, with the signal's own fixed text: `ProductNotFound`
    # itself is never raised, its message carries the id.
    try:
        with as_http:
            manage_photo.remove_photo(photos, session, product_id)
    except UnknownProduct as signal:
        raise Refused(404, str(signal), ProductNotFound.code) from signal
    except ArchivedProduct as signal:
        raise Refused(404, str(signal), ProductArchived.code) from signal


@router.get(
    "/{version}", response_class=Response, responses={200: {"content": {"image/jpeg": {}}}}
)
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
