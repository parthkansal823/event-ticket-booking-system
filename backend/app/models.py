from datetime import datetime
from decimal import Decimal
from enum import StrEnum

from sqlalchemy import (
    CHAR,
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    Integer,
    Numeric,
    String,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.limits import (
    EMAIL_MAX_LENGTH,
    EVENT_CODE_MAX_LENGTH,
    EVENT_NAME_MAX_LENGTH,
    EVENT_VENUE_MAX_LENGTH,
    USER_NAME_MAX_LENGTH,
)
from app.vocab import BookingStatus, Category, Role


def sql_list(words: type[StrEnum]) -> str:
    """The words as an SQL list, such as 'root', 'admin', 'user', for a CHECK constraint."""
    return ", ".join(f"'{word}'" for word in words)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("email = lower(email)", name="email_lowercase"),
        CheckConstraint(f"role IN ({sql_list(Role)})", name="role_valid"),
        # Only one root. Named by hand, because the index convention would call it ix_users_role.
        Index(
            "uq_users_one_root", "role", unique=True, postgresql_where=text(f"role = '{Role.ROOT}'")
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    name: Mapped[str] = mapped_column(String(USER_NAME_MAX_LENGTH))
    email: Mapped[str] = mapped_column(String(EMAIL_MAX_LENGTH), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(10), server_default=Role.USER.value)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Event(Base):
    __tablename__ = "events"
    __table_args__ = (
        CheckConstraint("code = upper(code)", name="code_uppercase"),
        CheckConstraint(f"category IN ({sql_list(Category)})", name="category_valid"),
        CheckConstraint("price >= 0", name="price_not_negative"),
        CheckConstraint("seats_available >= 0", name="seats_available_not_negative"),
        # id after starts_at gives events with the same start a fixed order across pages.
        Index("ix_events_starts_at", "starts_at", "id"),
        # Trigram indexes let ILIKE '%text%' use an index (pg_trgm, migration 0005).
        Index(
            "ix_events_name",
            "name",
            postgresql_using="gin",
            postgresql_ops={"name": "gin_trgm_ops"},
        ),
        Index(
            "ix_events_venue",
            "venue",
            postgresql_using="gin",
            postgresql_ops={"venue": "gin_trgm_ops"},
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    code: Mapped[str] = mapped_column(String(EVENT_CODE_MAX_LENGTH), unique=True)
    name: Mapped[str] = mapped_column(String(EVENT_NAME_MAX_LENGTH))
    venue: Mapped[str] = mapped_column(String(EVENT_VENUE_MAX_LENGTH))
    category: Mapped[str] = mapped_column(String(20))
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    price: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    seats_available: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Booking(Base):
    __tablename__ = "bookings"
    __table_args__ = (
        CheckConstraint("tickets >= 1", name="tickets_positive"),
        CheckConstraint("total_price >= 0", name="total_price_not_negative"),
        CheckConstraint("status IN ('confirmed', 'cancelled')", name="status_valid"),
        # My Bookings: one user's bookings, read backwards for newest first, ties by ID.
        Index("ix_bookings_user_id", "user_id", "booked_at", "id"),
        # Adding up an event's confirmed tickets (seat limit), and finding any booking before
        # an event is deleted.
        Index("ix_bookings_event_id", "event_id"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    # RESTRICT: users and events with bookings are never deleted, so history stays whole.
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("users.id", ondelete="RESTRICT"))
    event_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("events.id", ondelete="RESTRICT"))
    tickets: Mapped[int] = mapped_column(Integer)
    # The price when booked times tickets. Never recalculated, so later price changes do not
    # affect it.
    total_price: Mapped[Decimal] = mapped_column(Numeric(20, 2))
    status: Mapped[str] = mapped_column(String(10), server_default=BookingStatus.CONFIRMED.value)
    booked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    event: Mapped[Event] = relationship()


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    # Unique: one session per user (FR-AUTH-11). CASCADE: a user's session goes with the user.
    user_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("users.id", ondelete="CASCADE"), unique=True
    )
    # SHA-256 of the token in hex. The token itself is never stored.
    token_hash: Mapped[str] = mapped_column(CHAR(64), unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
