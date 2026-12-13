from sqlalchemy.orm import Session

from app.errors import AlreadyCancelled, NotEnoughSeats, NotFound
from app.models import Booking, User
from app.repositories import bookings, events
from app.schemas import BookingPage, BookingRequest, PageQuery
from app.services.events import ensure_not_started, get_event_to_change
from app.vocab import BookingStatus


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


def cancel_booking(db: Session, user: User, booking_id: int) -> Booking:
    """Cancel the user's own booking."""
    booking = bookings.find_user_booking(db, booking_id, user.id)
    if booking is None:
        raise NotFound
    # Every change to an event's seats or bookings locks the event first. Its bookings'
    # foreign key is RESTRICT, so the event of an existing booking is always there.
    event = events.get_event_for_update(db, booking.event_id)
    booking = bookings.reread_booking(db, booking.id)
    # Checked on the re-read booking, so a cancel that just finished is seen; and before the
    # start, as api.md orders the errors.
    if booking.status == BookingStatus.CANCELLED:
        raise AlreadyCancelled
    ensure_not_started(event)
    booking.status = BookingStatus.CANCELLED
    event.seats_available += booking.tickets
    db.commit()
    return booking
