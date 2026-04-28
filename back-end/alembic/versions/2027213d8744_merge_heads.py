"""merge heads

Revision ID: 2027213d8744
Revises: 8de0364ed968, b1c2d3e4f5a6
Create Date: 2026-04-18 17:36:01.961981

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '2027213d8744'
down_revision: Union[str, None] = ('8de0364ed968', 'b1c2d3e4f5a6')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
