from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_admin, require_member
from app.models import Event
from app.schemas import (
    AddSeatsRequest,
    EventCreateRequest,
    EventPage,
    EventPageQuery,
    EventResponse,
    EventSearchQuery,
    EventUpdateRequest,
)
from app.services import events

router = APIRouter(prefix="/events")


# Each route sets its own access: users and admins list events, only admins change them.
@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=EventResponse,
    dependencies=[Depends(require_admin)],
)
def create_event(body: EventCreateRequest, db: Annotated[Session, Depends(get_db)]) -> Event:
    return events.create_event(db, body)


@router.get("", response_model=EventPage, dependencies=[Depends(require_member)])
def list_events(
    page: Annotated[EventPageQuery, Query()], db: Annotated[Session, Depends(get_db)]
) -> EventPage:
    return events.list_upcoming_events(db, page)


@router.get("/search", response_model=EventPage, dependencies=[Depends(require_member)])
def search_events(
    filters: Annotated[EventSearchQuery, Query()], db: Annotated[Session, Depends(get_db)]
) -> EventPage:
    return events.search_upcoming_events(db, filters)


@router.put("/{event_id}", response_model=EventResponse, dependencies=[Depends(require_admin)])
def update_event(
    event_id: int, body: EventUpdateRequest, db: Annotated[Session, Depends(get_db)]
) -> Event:
    return events.update_event(db, event_id, body)


@router.delete(
    "/{event_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    dependencies=[Depends(require_admin)],
)
def delete_event(event_id: int, db: Annotated[Session, Depends(get_db)]) -> None:
    events.delete_event(db, event_id)


@router.post(
    "/{event_id}/add-seats", response_model=EventResponse, dependencies=[Depends(require_admin)]
)
def add_seats(
    event_id: int, body: AddSeatsRequest, db: Annotated[Session, Depends(get_db)]
) -> Event:
    return events.add_seats(db, event_id, body)
