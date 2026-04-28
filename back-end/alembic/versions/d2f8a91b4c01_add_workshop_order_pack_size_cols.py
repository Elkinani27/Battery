"""Add series_count / parallel_count / total_cells to workshop_order.

These columns exist on the SQLAlchemy model but were missing from the
init migration, so freshly-bootstrapped databases never had them.
That caused every ``SELECT * FROM workshop_order`` (i.e. every order
read/write through the ORM) to crash with ``UndefinedColumn``.

This migration is forward-only and idempotent — safe to run on existing
databases that may or may not already have the columns.

Revision ID: d2f8a91b4c01
Revises: 1c51176364d4
"""
from alembic import op
import sqlalchemy as sa


revision = "d2f8a91b4c01"
down_revision = "1c51176364d4"
branch_labels = None
depends_on = None


def _column_exists(table: str, column: str) -> bool:
    bind = op.get_bind()
    insp = sa.inspect(bind)
    return any(c["name"] == column for c in insp.get_columns(table))


def upgrade() -> None:
    for col in ("series_count", "parallel_count", "total_cells"):
        if not _column_exists("workshop_order", col):
            op.add_column("workshop_order", sa.Column(col, sa.Integer(), nullable=True))


def downgrade() -> None:
    for col in ("total_cells", "parallel_count", "series_count"):
        if _column_exists("workshop_order", col):
            op.drop_column("workshop_order", col)
