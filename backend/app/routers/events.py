from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_admin, require_member
from app.models import Event
from app.schemas import EventCreateRequest, EventPage, EventResponse
from app.services import events

router = APIRouter(prefix="/events")


# Only this route needs admin: the event list is for users too.
@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=EventResponse,
    dependencies=[Depends(require_admin)],
)
def create_event(body: EventCreateRequest, db: Annotated[Session, Depends(get_db)]) -> Event:
    return events.create_event(db, body)


@router.get("", response_model=EventPage, dependencies=[Depends(require_member)])
def list_events(db: Annotated[Session, Depends(get_db)]) -> EventPage:
    return events.list_upcoming_events(db)
