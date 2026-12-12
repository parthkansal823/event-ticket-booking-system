from datetime import datetime
from decimal import Decimal

from sqlalchemy.orm import Session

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
    db.flush()
    return event
