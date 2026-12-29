"""Store each Business's Catalog language (CONTEXT.md: Catalog language). The column is added
to `catalog_header_footer` with a server default of `'english'`, so every existing row gets an
explicit english, and the default is dropped in a second step: from then on a row without a
language is refused, and the code always says which. No check constraint: the list of
languages is a domain rule, not a schema one.

The downgrade drops the column natively and does not refuse: the choice of every Business is
lost, `spanish` included. An Operator who downgrades past a revision that can refuse, such as
0038, must go one revision at a time: a single command past 0038 while a Save key is held
can drop this column and then be refused, leaving the column gone while the version still
says 0039.

Revision ID: 0039
Revises: 0038
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0039"
down_revision: str | None = "0038"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("catalog_header_footer") as batch:
        batch.add_column(
            sa.Column(
                "catalog_language",
                sa.String(length=20),
                nullable=False,
                server_default="english",
            )
        )
    with op.batch_alter_table("catalog_header_footer") as batch:
        batch.alter_column(
            "catalog_language",
            existing_type=sa.String(length=20),
            existing_nullable=False,
            server_default=None,
        )


def downgrade() -> None:
    # As in 0037: a native `DROP COLUMN`, so nothing is rebuilt. The steps below rebuild
    # tables other tables point at (0023 rebuilds `sale`), and SQLite ignores
    # `PRAGMA foreign_keys=OFF` once a write transaction is open, so the head turns
    # enforcement off before its first write and leaves it off for the rest of the chain.
    raw = op.get_bind().connection.dbapi_connection
    assert raw is not None
    raw.execute("PRAGMA foreign_keys=OFF")
    op.drop_column("catalog_header_footer", "catalog_language")
