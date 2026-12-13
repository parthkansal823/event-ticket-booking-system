from datetime import UTC, datetime

from sqlalchemy.orm import Session

from app.errors import EventHasBookings, EventStarted, NotFound, SeatsLimitExceeded
from app.limits import SEATS_MAX
from app.models import Event
from app.repositories import bookings, events
from app.schemas import (
    AddSeatsRequest,
    EventCreateRequest,
    EventPage,
    EventPageQuery,
    EventSearchQuery,
    EventUpdateRequest,
)


def normalize_code(code: str) -> str:
    """Codes are stored in uppercase, so abc1 and ABC1 are the same code."""
    return code.upper()


def create_event(db: Session, details: EventCreateRequest) -> Event:
    event = events.add_event(
        db, **details.model_dump(exclude={"code"}), code=normalize_code(details.code)
    )
    db.commit()
    return event


def list_upcoming_events(db: Session, page: EventPageQuery) -> EventPage:
    """Events that have not started yet, one page at a time: a search with no filters."""
    return upcoming_page(db, events.SearchFilters(), page)


def ensure_not_started(event: Event) -> None:
    """Refuse a change to an event that has started. Call it with the event's row locked."""
    if event.starts_at <= datetime.now(UTC):
        raise EventStarted


def get_event_to_change(db: Session, event_id: int) -> Event:
    """Lock the event's row and check that it can still be changed.

    Update, delete, add seats and booking start here. Cancelling does not: it locks the event
    itself, so that ALREADY_CANCELLED is checked before EVENT_STARTED, as api.md orders them.
    """
    event = events.get_event_for_update(db, event_id)
    if event is None:
        raise NotFound
    # Checked after the lock, so the start time cannot change while this runs.
    ensure_not_started(event)
    return event


def update_event(db: Session, event_id: int, details: EventUpdateRequest) -> Event:
    event = get_event_to_change(db, event_id)
    for field, value in details.model_dump(exclude={"code"}).items():
        setattr(event, field, value)
    event.code = normalize_code(details.code)
    events.save_changes(db)
    db.commit()
    return event


def delete_event(db: Session, event_id: int) -> None:
    event = get_event_to_change(db, event_id)
    # Checked after the lock, which every booking takes too, so none can be added meanwhile.
    # The RESTRICT foreign key would also refuse, but as a database error, not a 409.
    if bookings.event_has_bookings(db, event.id):
        raise EventHasBookings
    events.delete_event(db, event)
    db.commit()


def add_seats(db: Session, event_id: int, request: AddSeatsRequest) -> Event:
    event = get_event_to_change(db, event_id)
    # The limit is on capacity: seats left plus confirmed tickets, which a cancel gives back.
    # Added up after the lock, so no booking or cancel can change them meanwhile.
    booked = bookings.confirmed_tickets(db, event.id)
    if event.seats_available + booked + request.seats > SEATS_MAX:
        raise SeatsLimitExceeded(SEATS_MAX)
    event.seats_available += request.seats
    db.commit()
    return event


def search_upcoming_events(db: Session, filters: EventSearchQuery) -> EventPage:
    """Upcoming events that match every filter given, one page at a time."""
    search = events.SearchFilters(
        name=filters.name,
        venue=filters.venue,
        category=filters.category,
        date_from=filters.date_from,
        date_to=filters.date_to,
        price_min=filters.price_min,
        price_max=filters.price_max,
    )
    return upcoming_page(db, search, filters)


def upcoming_page(db: Session, search: events.SearchFilters, page: EventPageQuery) -> EventPage:
    """One page of upcoming events that match the filters, and how many match in all."""
    now = datetime.now(UTC)
    total = events.count_search_upcoming_events(db, now, search)
    sort = events.SortOrder(
        column=page.sort.removeprefix("-"), descending=page.sort.startswith("-")
    )
    # A page past the end is empty. Not asking the database for it also keeps an offset
    # too large for PostgreSQL's bigint away from it.
    items = []
    if page.offset < total:
        items = events.search_upcoming_events(db, now, page.limit, page.offset, search, sort)
    return EventPage(items=items, total=total, limit=page.limit, offset=page.offset)
