"""Allow only one root account."""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index(
        "uq_users_one_root",
        "users",
        ["role"],
        unique=True,
        postgresql_where=sa.text("role = 'root'"),
    )


def downgrade() -> None:
    op.drop_index("uq_users_one_root", table_name="users")
