"""What goes of a Product photo when its Product is deleted: its row. No archived check,
because `delete_product` refuses an Archived product before it reaches here."""

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.product_photo.adapters.tables import ProductPhotoRow


class SqlProductPhotoLeaving:
    """The products hexagon's `ProductLeaving`, for one Business. Never commits."""

    def __init__(self, session: Session, business_id: int) -> None:
        self._session = session
        self._business_id = business_id

    def leaving(self, variety_id: int) -> None:
        self._session.execute(
            delete(ProductPhotoRow)
            .where(
                ProductPhotoRow.variety_id == variety_id,
                ProductPhotoRow.business_id == self._business_id,
            )
            .execution_options(synchronize_session=False)
        )
