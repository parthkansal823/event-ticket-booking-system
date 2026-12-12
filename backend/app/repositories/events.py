from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.errors import EventCodeTaken
from app.models import Event


def add_event(
    db: Session,
    code: str,
    name: str,
    venue: str,
    category: str,
    starts_at: datetime,
    price: Decimal,
    seats_available: int,
) -> Event:
    event = Event(
        code=code,
        name=name,
        venue=venue,
        category=category,
        starts_at=starts_at,
        price=price,
        seats_available=seats_available,
    )
    db.add(event)
    save_changes(db)
    return event


def save_changes(db: Session) -> None:
    """Send the session's changes to the database. A code another event uses is EventCodeTaken."""
    try:
        db.flush()
    except IntegrityError as error:
        if error.orig.diag.constraint_name == "uq_events_code":
            raise EventCodeTaken from error
        raise


def list_upcoming_events(db: Session, now: datetime, limit: int, offset: int) -> list[Event]:
    query = (
        select(Event)
        .where(Event.starts_at > now)
        .order_by(Event.starts_at)
        .limit(limit)
        .offset(offset)
    )
    return list(db.scalars(query))


def count_upcoming_events(db: Session, now: datetime) -> int:
    return db.scalar(select(func.count()).select_from(Event).where(Event.starts_at > now))


def get_event_for_update(db: Session, event_id: int) -> Event | None:
    """Read an event and lock its row until the transaction ends, so changes to it never mix."""
    return db.get(Event, event_id, with_for_update=True)


def delete_event(db: Session, event: Event) -> None:
    db.delete(event)
    db.flush()


@dataclass(frozen=True)
class SearchFilters:
    """What a search matches on. The service builds it, so this layer never sees the API's
    request schema. None means no filter."""

    name: str | None = None
    venue: str | None = None
    category: str | None = None
    date_from: datetime | None = None
    date_to: datetime | None = None
    price_min: Decimal | None = None
    price_max: Decimal | None = None


def search_upcoming_events(
    db: Session, now: datetime, limit: int, offset: int, filters: SearchFilters
) -> list[Event]:
    query = (
        select(Event)
        .where(*search_conditions(now, filters))
        .order_by(Event.starts_at)
        .limit(limit)
        .offset(offset)
    )
    return list(db.scalars(query))


def count_search_upcoming_events(db: Session, now: datetime, filters: SearchFilters) -> int:
    query = select(func.count()).select_from(Event).where(*search_conditions(now, filters))
    return db.scalar(query)


def search_conditions(now: datetime, filters: SearchFilters) -> list:
    conditions = [Event.starts_at > now]
    if filters.name is not None:
        conditions.append(Event.name.ilike(contains(filters.name), escape="\\"))
    if filters.venue is not None:
        conditions.append(Event.venue.ilike(contains(filters.venue), escape="\\"))
    if filters.category is not None:
        conditions.append(Event.category == filters.category)
    if filters.date_from is not None:
        conditions.append(Event.starts_at >= filters.date_from)
    if filters.date_to is not None:
        conditions.append(Event.starts_at <= filters.date_to)
    if filters.price_min is not None:
        conditions.append(Event.price >= filters.price_min)
    if filters.price_max is not None:
        conditions.append(Event.price <= filters.price_max)
    return conditions


def contains(text: str) -> str:
    """An ILIKE pattern for text anywhere in the value, with %, _ and \\ matched as themselves.

    The backslash is escaped first, so the backslashes added for % and _ stay single.
    """
    escaped = text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"
