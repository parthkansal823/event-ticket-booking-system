from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import require_member
from app.models import Booking, User
from app.schemas import BookingPage, BookingRequest, BookingResponse, PageQuery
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


@router.get("/bookings/me", response_model=BookingPage)
def my_bookings(
    page: Annotated[PageQuery, Query()],
    user: Annotated[User, Depends(require_member)],
    db: Annotated[Session, Depends(get_db)],
) -> BookingPage:
    return bookings.my_bookings(db, user, page)


@router.post("/bookings/{booking_id}/cancel", response_model=BookingResponse)
def cancel_booking(
    booking_id: int,
    user: Annotated[User, Depends(require_member)],
    db: Annotated[Session, Depends(get_db)],
) -> Booking:
    return bookings.cancel_booking(db, user, booking_id)
