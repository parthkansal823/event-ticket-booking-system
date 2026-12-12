"""Trigram indexes on event name and venue, for searching by any part of the text."""

from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
    op.create_index(
        "ix_events_name",
        "events",
        ["name"],
        postgresql_using="gin",
        postgresql_ops={"name": "gin_trgm_ops"},
    )
    op.create_index(
        "ix_events_venue",
        "events",
        ["venue"],
        postgresql_using="gin",
        postgresql_ops={"venue": "gin_trgm_ops"},
    )


def downgrade() -> None:
    op.drop_index("ix_events_venue", table_name="events")
    op.drop_index("ix_events_name", table_name="events")
    op.execute("DROP EXTENSION IF EXISTS pg_trgm")
