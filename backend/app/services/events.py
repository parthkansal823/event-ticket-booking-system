from sqlalchemy.orm import Session

from app.models import Event
from app.repositories import events
from app.schemas import EventCreateRequest


def create_event(db: Session, details: EventCreateRequest) -> Event:
    event = events.add_event(db, **details.model_dump())
    db.commit()
    return event
