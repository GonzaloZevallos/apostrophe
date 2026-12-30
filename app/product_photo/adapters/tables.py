"""The Product photo table (CONTEXT.md: Product photo): at most one photo per Product and
Business, so `product_photo` is unique per `(business_id, variety_id)`, and carries
`business_id`, not null, pointing at `business` (CODING_STANDARDS section 9). `thumbnail`
comes before `photo`: SQLite reaches a column by walking the ones before it, so reading the
small image never walks the large one's overflow pages.
"""

from __future__ import annotations

from sqlalchemy import ForeignKey, LargeBinary, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class ProductPhotoRow(Base):
    __tablename__ = "product_photo"
    __table_args__ = (UniqueConstraint("business_id", "variety_id"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    business_id: Mapped[int] = mapped_column(ForeignKey("business.id"))
    variety_id: Mapped[int] = mapped_column(ForeignKey("variety.id"))
    version: Mapped[str] = mapped_column(String(64))
    checksum: Mapped[str] = mapped_column(String(64))
    thumbnail: Mapped[bytes] = mapped_column(LargeBinary)
    photo: Mapped[bytes] = mapped_column(LargeBinary)
