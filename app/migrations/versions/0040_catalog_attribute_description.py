"""Store a Product description (CONTEXT.md: Product description). `catalog_attribute` gets a
nullable `description`, added natively: no table is rebuilt and no existing value changes.

The downgrade refuses, before any write, while any row holds a description, an empty one
included: the text has no place to be kept before 0040. The refusal names only the column,
never its text. Otherwise it turns foreign key enforcement off, leaves it off for the rest of
the chain, and drops the column natively. An Operator who downgrades past a revision that can
refuse, such as 0038, must go one revision at a time: a single refused command that spans
several may leave version 0040 recorded with the column missing, which `upgrade_to_head` does
not repair, because the version already says 0040.

Revision ID: 0040
Revises: 0039
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0040"
down_revision: str | None = "0039"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


class ProductDescriptionsHeld(RuntimeError):
    """A stored Product description has nowhere to be kept before 0040."""


def upgrade() -> None:
    op.add_column("catalog_attribute", sa.Column("description", sa.String(length=500)))


def downgrade() -> None:
    held = (
        op.get_bind()
        .execute(sa.text("SELECT COUNT(*) FROM catalog_attribute WHERE description IS NOT NULL"))
        .scalar_one()
    )
    if held:
        raise ProductDescriptionsHeld(
            "catalog_attribute.description holds values that have no place to be kept before 0040"
        )
    # The steps below rebuild tables other tables point at (0023 rebuilds `sale`), and SQLite
    # ignores this pragma once a write transaction is open: the head turns it off first.
    raw = op.get_bind().connection.dbapi_connection
    assert raw is not None
    raw.execute("PRAGMA foreign_keys=OFF")
    op.drop_column("catalog_attribute", "description")
