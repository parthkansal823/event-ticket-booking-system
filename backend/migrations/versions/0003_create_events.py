"""Create the events table."""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "events",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), nullable=False),
        sa.Column("code", sa.String(50), nullable=False),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("venue", sa.String(200), nullable=False),
        sa.Column("category", sa.String(20), nullable=False),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("price", sa.Numeric(10, 2), nullable=False),
        sa.Column("seats_available", sa.Integer(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_events")),
        sa.UniqueConstraint("code", name=op.f("uq_events_code")),
        sa.CheckConstraint("code = upper(code)", name=op.f("ck_events_code_uppercase")),
        sa.CheckConstraint(
            "category IN ('concert', 'conference', 'sports', 'theatre', 'other')",
            name=op.f("ck_events_category_valid"),
        ),
        sa.CheckConstraint("price >= 0", name=op.f("ck_events_price_not_negative")),
        sa.CheckConstraint(
            "seats_available >= 0", name=op.f("ck_events_seats_available_not_negative")
        ),
    )


def downgrade() -> None:
    op.drop_table("events")
