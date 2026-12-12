from datetime import datetime
from decimal import Decimal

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
    try:
        db.flush()
    except IntegrityError as error:
        if error.orig.diag.constraint_name == "uq_events_code":
            raise EventCodeTaken from error
        raise
    return event
