"""The `ProductPhotos` port over SQLite. Never commits.

A write is one guarded statement: that the Product is the Business's, that it is not
archived and that the Business has room are conditions of the statement itself, so two
saves cannot both read the same count. `RETURNING` says whether it wrote; only when it did
not is the reason read, in the same transaction. Storage is decided in
docs/adr/20261229-product-photos-live-in-the-database-file-within-a-fixed-budget.md.
"""

import secrets

from sqlalchemy import ColumnElement, delete, exists, func, literal, or_, select
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import InstrumentedAttribute, Session
from sqlalchemy.types import NullType

from app.product_photo.adapters.tables import ProductPhotoRow
from app.product_photo.application.errors import ArchivedProduct, UnknownProduct
from app.product_photo.domain.photo import (
    MAX_PHOTOS_PER_BUSINESS,
    PhotoLimitReached,
    PhotoNotFound,
    ProductPhoto,
)
from app.products.adapters.tables import ProductRow


class SqlProductPhotos:
    def __init__(self, session: Session, business_id: int) -> None:
        self._session = session
        self._business_id = business_id

    def save(self, product_id: int, photo: ProductPhoto) -> str:
        version = secrets.token_urlsafe(32)
        # `NullType` hands the bytes to the driver as they are. `LargeBinary` would wrap
        # them in the DBAPI's `Binary`, which the libsql driver does not have.
        as_is = NullType()
        replaces = exists().where(*self._of_product(product_id))
        held = (
            select(func.count(ProductPhotoRow.id))
            .where(ProductPhotoRow.business_id == self._business_id)
            .scalar_subquery()
        )
        selected = select(
            literal(self._business_id),
            ProductRow.id,
            literal(version),
            literal(photo.checksum),
            literal(photo.thumbnail, as_is),
            literal(photo.photo, as_is),
        ).where(*self._writable(product_id), or_(replaces, held < literal(MAX_PHOTOS_PER_BUSINESS)))
        insert = sqlite_insert(ProductPhotoRow).from_select(
            ["business_id", "variety_id", "version", "checksum", "thumbnail", "photo"], selected
        )
        written = ["version", "checksum", "thumbnail", "photo"]
        statement = insert.on_conflict_do_update(
            index_elements=["business_id", "variety_id"],
            set_={name: insert.excluded[name] for name in written},
        ).returning(ProductPhotoRow.version)
        if self._session.execute(statement).first() is None:
            self._refuse_the_product(product_id)
            raise PhotoLimitReached()
        return version

    def remove(self, product_id: int) -> None:
        statement = (
            delete(ProductPhotoRow)
            .where(*self._of_product(product_id), exists().where(*self._writable(product_id)))
            .returning(ProductPhotoRow.id)
            .execution_options(synchronize_session=False)
        )
        if self._session.execute(statement).first() is None:
            self._refuse_the_product(product_id)
            raise PhotoNotFound()

    def photo(self, product_id: int, version: str) -> bytes | None:
        return self._bytes(ProductPhotoRow.photo, product_id, version)

    def thumbnail(self, product_id: int, version: str) -> bytes | None:
        return self._bytes(ProductPhotoRow.thumbnail, product_id, version)

    def _bytes(
        self, column: InstrumentedAttribute[bytes], product_id: int, version: str
    ) -> bytes | None:
        return self._session.scalar(
            select(column).where(*self._of_product(product_id), ProductPhotoRow.version == version)
        )

    def _of_product(self, product_id: int) -> tuple[ColumnElement[bool], ...]:
        return (
            ProductPhotoRow.business_id == self._business_id,
            ProductPhotoRow.variety_id == product_id,
        )

    def _writable(self, product_id: int) -> tuple[ColumnElement[bool], ...]:
        return (*self._product(product_id), ProductRow.archived_at.is_(None))

    def _product(self, product_id: int) -> tuple[ColumnElement[bool], ...]:
        return (ProductRow.id == product_id, ProductRow.business_id == self._business_id)

    def _refuse_the_product(self, product_id: int) -> None:
        """Raises why the Product takes no photo write; returns when it takes one."""
        found = self._session.execute(
            select(ProductRow.archived_at).where(*self._product(product_id))
        ).one_or_none()
        if found is None:
            raise UnknownProduct()
        if found.archived_at is not None:
            raise ArchivedProduct()
