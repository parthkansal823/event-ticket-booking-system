"""Index bookings by user, booking time and ID, for My Bookings in page order."""

from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Read backwards, it gives booked_at DESC, id DESC, the order My Bookings uses.
    op.create_index("ix_bookings_user_id", "bookings", ["user_id", "booked_at", "id"])


def downgrade() -> None:
    op.drop_index("ix_bookings_user_id", table_name="bookings")
