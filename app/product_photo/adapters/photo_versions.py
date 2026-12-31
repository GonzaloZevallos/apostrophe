"""The `PhotoVersions` port of `app/products/` over SQLite. Only reads."""

from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.product_photo.adapters.tables import ProductPhotoRow


class SqlPhotoVersions:
    def __init__(self, session: Session, business_id: int) -> None:
        self._session = session
        self._business_id = business_id

    def versions_of(self, product_ids: Sequence[int]) -> dict[int, str]:
        """The version of each photo of this business's products among `product_ids`, in
        one query that reads no image bytes. A product without a photo, an unknown id and
        another business's are left out."""
        if not product_ids:
            return {}
        rows = self._session.execute(
            select(ProductPhotoRow.variety_id, ProductPhotoRow.version).where(
                ProductPhotoRow.business_id == self._business_id,
                ProductPhotoRow.variety_id.in_(product_ids),
            )
        ).all()
        return {row.variety_id: row.version for row in rows}
