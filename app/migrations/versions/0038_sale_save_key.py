"""A Sale can be saved under a Save key (CONTEXT.md: Save key; GH-1718).

Revision ID: 0038
Revises: 0037

Creates `sale_save_key`: one row per Save key a Business has used, with the content
fingerprint of the Sale it first saved, the answer first given, and `sale_id`, a plain
foreign key to `sale.id`, ON DELETE SET NULL, with an index (every Sale delete runs the
SET NULL, and without the index each one would scan the table). A Save key is unique
within its Business. Nothing writes the table yet. Every name is spelled with `op.f`.

The downgrade refuses, before any write, while any row exists: a held key is a recorded
fact, the very thing that tells a retry from a new Sale, and dropping the table would
lose it (0036 is the precedent). The refusal names only the table, never a key, a
fingerprint or an answer. On an empty table it drops the index and the table; nothing
points at this table, so nothing is rebuilt. As the head, it turns foreign key enforcement
off before its first write and leaves it off for the rest of the chain, the way 0037's
downgrade does: the steps below rebuild `sale` (0023), and SQLite ignores the pragma once a
write transaction is open.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0038"
down_revision: str | None = "0037"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


class SaleSaveKeysHeld(RuntimeError):
    """A Save key that is held has nowhere to be kept before 0038."""


def upgrade() -> None:
    op.create_table(
        "sale_save_key",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("business_id", sa.Integer(), nullable=False),
        sa.Column("save_key", sa.String(length=128), nullable=False),
        sa.Column("content_fingerprint", sa.String(), nullable=False),
        sa.Column("first_answer", sa.Text(), nullable=False),
        sa.Column("sale_id", sa.Integer(), nullable=True),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sale_save_key")),
        sa.ForeignKeyConstraint(
            ["business_id"], ["business.id"], name=op.f("fk_sale_save_key_business_id_business")
        ),
        sa.ForeignKeyConstraint(
            ["sale_id"],
            ["sale.id"],
            name=op.f("fk_sale_save_key_sale_id_sale"),
            ondelete="SET NULL",
        ),
        sa.UniqueConstraint(
            "business_id", "save_key", name=op.f("uq_sale_save_key_business_id_save_key")
        ),
    )
    op.create_index(op.f("ix_sale_save_key_sale_id"), "sale_save_key", ["sale_id"])


def downgrade() -> None:
    held = op.get_bind().execute(sa.text("SELECT COUNT(*) FROM sale_save_key")).scalar_one()
    if held:
        raise SaleSaveKeysHeld("sale_save_key holds rows that have no place to be kept before 0038")
    raw = op.get_bind().connection.dbapi_connection
    assert raw is not None
    raw.execute("PRAGMA foreign_keys=OFF")
    op.drop_index(op.f("ix_sale_save_key_sale_id"), table_name="sale_save_key")
    op.drop_table("sale_save_key")
