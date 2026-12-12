from sqlalchemy.orm import Session

from app.models import Booking, User
from app.repositories import bookings, events
from app.schemas import BookingRequest


def book_event(db: Session, user: User, event_id: int, request: BookingRequest) -> Booking:
    """Book tickets for an event. The event's row is locked first, as for every change to it."""
    event = events.get_event_for_update(db, event_id)
    event.seats_available -= request.tickets
    booking = bookings.add_booking(
        db, user.id, event, request.tickets, event.price * request.tickets
    )
    db.commit()
    return booking
