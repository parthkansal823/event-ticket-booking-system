from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.errors import EventStarted, NotFound
from app.limits import PAGE_LIMIT_DEFAULT
from app.models import Event
from app.repositories import events
from app.schemas import EventCreateRequest, EventPage, EventUpdateRequest


def normalize_code(code: str) -> str:
    """Codes are stored in uppercase, so abc1 and ABC1 are the same code."""
    return code.upper()


def create_event(db: Session, details: EventCreateRequest) -> Event:
    event = events.add_event(
        db, **details.model_dump(exclude={"code"}), code=normalize_code(details.code)
    )
    db.commit()
    return event


def list_upcoming_events(db: Session) -> EventPage:
    """Events that have not started yet, one page at a time."""
    now = datetime.now(UTC)
    limit, offset = PAGE_LIMIT_DEFAULT, 0
    return EventPage(
        items=events.list_upcoming_events(db, now, limit, offset),
        total=events.count_upcoming_events(db, now),
        limit=limit,
        offset=offset,
    )


def update_event(db: Session, event_id: int, details: EventUpdateRequest) -> Event:
    event = events.get_event_for_update(db, event_id)
    if event is None:
        raise NotFound
    # Checked after the lock, so the start time cannot change while this runs.
    if event.starts_at <= datetime.now(UTC):
        raise EventStarted
    for field, value in details.model_dump(exclude={"code"}).items():
        setattr(event, field, value)
    event.code = normalize_code(details.code)
    events.save_changes(db)
    db.commit()
    return event


def delete_event(db: Session, event_id: int) -> None:
    event = events.get_event_for_update(db, event_id)
    if event is None:
        raise NotFound
    if event.starts_at <= datetime.now(UTC):
        raise EventStarted
    events.delete_event(db, event)
    db.commit()
