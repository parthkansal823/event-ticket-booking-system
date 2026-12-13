from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models import Booking, Event
from app.vocab import BookingStatus


def add_booking(
    db: Session, user_id: int, event: Event, tickets: int, total_price: Decimal
) -> Booking:
    booking = Booking(user_id=user_id, event=event, tickets=tickets, total_price=total_price)
    db.add(booking)
    db.flush()
    return booking


def list_user_bookings(db: Session, user_id: int, limit: int, offset: int) -> list[Booking]:
    query = (
        select(Booking)
        .where(Booking.user_id == user_id)
        # The page's events in one more query, not one query per booking.
        .options(selectinload(Booking.event))
        # Bookings made in one transaction share booked_at; the ID keeps their order fixed.
        .order_by(Booking.booked_at.desc(), Booking.id.desc())
        .limit(limit)
        .offset(offset)
    )
    return list(db.scalars(query))


def count_user_bookings(db: Session, user_id: int) -> int:
    return db.scalar(select(func.count()).select_from(Booking).where(Booking.user_id == user_id))


def confirmed_tickets(db: Session, event_id: int) -> int:
    """All tickets of the event's confirmed bookings. Cancelled tickets are back in the seats."""
    query = select(func.coalesce(func.sum(Booking.tickets), 0)).where(
        Booking.event_id == event_id, Booking.status == BookingStatus.CONFIRMED
    )
    return db.scalar(query)


def find_user_booking(db: Session, booking_id: int, user_id: int) -> Booking | None:
    """The booking if it is this user's. Someone else's is not found, like an unknown one."""
    query = select(Booking).where(Booking.id == booking_id, Booking.user_id == user_id)
    return db.scalar(query)


def reread_booking(db: Session, booking_id: int) -> Booking:
    """Read the booking again, replacing the values the session already holds.

    Called after the event is locked, so a cancel that finished meanwhile is seen.
    """
    return db.get(Booking, booking_id, populate_existing=True)


def event_has_bookings(db: Session, event_id: int) -> bool:
    """Whether the event has any booking, confirmed or cancelled."""
    return db.scalar(select(select(Booking.id).where(Booking.event_id == event_id).exists()))
