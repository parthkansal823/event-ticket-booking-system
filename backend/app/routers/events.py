from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Event
from app.schemas import EventCreateRequest, EventResponse
from app.services import events

router = APIRouter(prefix="/events")


@router.post("", status_code=status.HTTP_201_CREATED, response_model=EventResponse)
def create_event(body: EventCreateRequest, db: Annotated[Session, Depends(get_db)]) -> Event:
    return events.create_event(db, body)
