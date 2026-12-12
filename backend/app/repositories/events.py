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


def search_upcoming_events(
    db: Session, now: datetime, limit: int, offset: int, name: str | None
) -> list[Event]:
    query = (
        select(Event)
        .where(*search_conditions(now, name))
        .order_by(Event.starts_at)
        .limit(limit)
        .offset(offset)
    )
    return list(db.scalars(query))


def count_search_upcoming_events(db: Session, now: datetime, name: str | None) -> int:
    query = select(func.count()).select_from(Event).where(*search_conditions(now, name))
    return db.scalar(query)


def search_conditions(now: datetime, name: str | None) -> list:
    conditions = [Event.starts_at > now]
    if name is not None:
        conditions.append(Event.name.ilike(f"%{name}%"))
    return conditions
