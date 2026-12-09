"""Store a unit on every product, `variety` in the schema (docs/adr/0056). The column is added
with a server default of `'gram'`, so every existing row, archived ones included, gets an
explicit gram, and the default is dropped in a second step: from then on a row without a unit
is refused, and the code always says which. No check constraint: the list of units is a domain
rule, not a schema one. The downgrade drops the column natively.

Revision ID: 0037
Revises: 0036
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0037"
down_revision: str | None = "0036"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("variety") as batch:
        batch.add_column(
            sa.Column("unit", sa.String(length=20), nullable=False, server_default="gram")
        )
    with op.batch_alter_table("variety") as batch:
        batch.alter_column(
            "unit",
            existing_type=sa.String(length=20),
            existing_nullable=False,
            server_default=None,
        )


def downgrade() -> None:
    # A native `DROP COLUMN`, as in 0019: no table rebuild, so no foreign key is touched.
    op.drop_column("variety", "unit")
