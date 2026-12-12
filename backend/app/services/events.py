from sqlalchemy.orm import Session

from app.models import Event
from app.repositories import events
from app.schemas import EventCreateRequest


def normalize_code(code: str) -> str:
    """Codes are stored in uppercase, so abc1 and ABC1 are the same code."""
    return code.upper()


def create_event(db: Session, details: EventCreateRequest) -> Event:
    event = events.add_event(
        db, **details.model_dump(exclude={"code"}), code=normalize_code(details.code)
    )
    db.commit()
    return event
