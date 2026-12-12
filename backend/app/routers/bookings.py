from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_member
from app.models import Booking, User
from app.schemas import BookingRequest, BookingResponse
from app.services import bookings

# Users and admins book; root never does (FR-ROLE-06).
router = APIRouter()


@router.post(
    "/events/{event_id}/book", status_code=status.HTTP_201_CREATED, response_model=BookingResponse
)
def book_event(
    event_id: int,
    body: BookingRequest,
    user: Annotated[User, Depends(require_member)],
    db: Annotated[Session, Depends(get_db)],
) -> Booking:
    return bookings.book_event(db, user, event_id, body)
