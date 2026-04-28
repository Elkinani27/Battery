"""add cancelled_at to workshop_order

Revision ID: b1c2d3e4f5a6
Revises: 908f1521ebd9
Create Date: 2026-04-18 17:00:00.000000

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = 'b1c2d3e4f5a6'
down_revision = '908f1521ebd9'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('workshop_order', sa.Column('cancelled_at', sa.DateTime(), nullable=True))


def downgrade() -> None:
    op.drop_column('workshop_order', 'cancelled_at')
