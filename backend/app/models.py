from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    Identity,
    Index,
    Integer,
    Numeric,
    String,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.limits import (
    EMAIL_MAX_LENGTH,
    EVENT_CODE_MAX_LENGTH,
    EVENT_NAME_MAX_LENGTH,
    EVENT_VENUE_MAX_LENGTH,
    USER_NAME_MAX_LENGTH,
)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("email = lower(email)", name="email_lowercase"),
        CheckConstraint("role IN ('root', 'admin', 'user')", name="role_valid"),
        # Only one root. Named by hand, because the index convention would call it ix_users_role.
        Index("uq_users_one_root", "role", unique=True, postgresql_where=text("role = 'root'")),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(always=True), primary_key=True)
    name: Mapped[str] = mapped_column(String(USER_NAME_MAX_LENGTH))
    email: Mapped[str] = mapped_column(String(EMAIL_MAX_LENGTH), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(10), server_default="user")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Event(Base):
    __tablename__ = "events"
    __table_args__ = (
        CheckConstraint("code = upper(code)", name="code_uppercase"),
        CheckConstraint(
            "category IN ('concert', 'conference', 'sports', 'theatre', 'other')",
            name="category_valid",
        ),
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
