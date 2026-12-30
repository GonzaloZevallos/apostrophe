"""Add the `product_photo` table (CONTEXT.md: Product photo), empty. No existing table or
value changes.

The downgrade refuses, before any write, while any photo is held: it has no place to be kept
before 0041. The refusal names only the table. Otherwise it turns foreign key enforcement off,
leaves it off for the rest of the chain, and drops the table inside a transaction, so a
refusal by an older step of the same command leaves the table and the version in place.

Revision ID: 0041
Revises: 0040
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0041"
down_revision: str | None = "0040"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


class ProductPhotosHeld(RuntimeError):
    """A held Product photo has nowhere to be kept before 0041."""


def upgrade() -> None:
    op.create_table(
        "product_photo",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("business_id", sa.Integer(), nullable=False),
        sa.Column("variety_id", sa.Integer(), nullable=False),
        sa.Column("version", sa.String(length=64), nullable=False),
        sa.Column("checksum", sa.String(length=64), nullable=False),
        sa.Column("thumbnail", sa.LargeBinary(), nullable=False),
        sa.Column("photo", sa.LargeBinary(), nullable=False),
        sa.ForeignKeyConstraint(
            ["business_id"],
            ["business.id"],
            name=op.f("fk_product_photo_business_id_business"),
        ),
        sa.ForeignKeyConstraint(
            ["variety_id"],
            ["variety.id"],
            name=op.f("fk_product_photo_variety_id_variety"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_product_photo")),
        sa.UniqueConstraint(
            "business_id", "variety_id", name=op.f("uq_product_photo_business_id_variety_id")
        ),
    )


def downgrade() -> None:
    held = op.get_bind().execute(sa.text("SELECT COUNT(*) FROM product_photo")).scalar_one()
    if held:
        raise ProductPhotosHeld(
            "product_photo holds photos that have no place to be kept before 0041"
        )
    # The older steps of the same command rebuild tables other tables point at (0023 rebuilds
    # `sale`), and SQLite ignores this pragma once a write transaction is open: it goes off
    # before the first write.
    raw = op.get_bind().connection.dbapi_connection
    assert raw is not None
    raw.execute("PRAGMA foreign_keys=OFF")
    # Deletes nothing: it opens the transaction, so a refusal further down rolls the drop
    # back. pysqlite opens one on DML, not on DDL.
    op.execute("DELETE FROM product_photo")
    op.drop_table("product_photo")
