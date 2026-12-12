"""Index events by start time, for the upcoming events list and date search."""

from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index("ix_events_starts_at", "events", ["starts_at", "id"])


def downgrade() -> None:
    op.drop_index("ix_events_starts_at", table_name="events")
