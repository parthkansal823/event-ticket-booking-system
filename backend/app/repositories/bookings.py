from decimal import Decimal

from sqlalchemy.orm import Session

from app.models import Booking, Event


def add_booking(
    db: Session, user_id: int, event: Event, tickets: int, total_price: Decimal
) -> Booking:
    booking = Booking(user_id=user_id, event=event, tickets=tickets, total_price=total_price)
    db.add(booking)
    db.flush()
    return booking
