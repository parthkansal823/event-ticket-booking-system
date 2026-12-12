from sqlalchemy.orm import Session

from app.errors import NotEnoughSeats
from app.models import Booking, User
from app.repositories import bookings
from app.schemas import BookingPage, BookingRequest, PageQuery
from app.services.events import get_event_to_change


def book_event(db: Session, user: User, event_id: int, request: BookingRequest) -> Booking:
    """Book tickets for an event that has not started.

    get_event_to_change locks the event's row, then checks it exists and has not started,
    so the start is checked before the seats, as api.md orders the errors.
    """
    event = get_event_to_change(db, event_id)
    # Checked after the lock, so no other booking can take the seats while this runs.
    if request.tickets > event.seats_available:
        raise NotEnoughSeats(event.seats_available)
    event.seats_available -= request.tickets
    booking = bookings.add_booking(
        db, user.id, event, request.tickets, event.price * request.tickets
    )
    db.commit()
    return booking


def my_bookings(db: Session, user: User, page: PageQuery) -> BookingPage:
    """The user's own bookings, confirmed and cancelled, one page at a time."""
    total = bookings.count_user_bookings(db, user.id)
    # A page past the end is empty. Not asking the database for it also keeps an offset
    # too large for PostgreSQL's bigint away from it.
    items = []
    if page.offset < total:
        items = bookings.list_user_bookings(db, user.id, page.limit, page.offset)
    return BookingPage(items=items, total=total, limit=page.limit, offset=page.offset)
