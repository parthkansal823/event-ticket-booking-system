from decimal import Decimal

import pytest
from sqlalchemy.exc import IntegrityError

from app.database import SessionLocal
from app.models import Booking, Event, User
from tests.helpers import save_event


def broken_constraint(error: pytest.ExceptionInfo[IntegrityError]) -> str:
    """The name of the constraint the database refused with, so another refusal cannot pass."""
    return error.value.orig.diag.constraint_name


def refusal(error: pytest.ExceptionInfo[IntegrityError]) -> tuple[str, str]:
    """The kind of refusal and what it names: the constraint, or the column for NOT NULL."""
    diag = error.value.orig.diag
    return type(error.value.orig).__name__, diag.constraint_name or diag.column_name


def save_user() -> int:
    with SessionLocal() as db:
        user = User(name="Ananya", email="ananya@example.com", password_hash="x", role="user")
        db.add(user)
        db.commit()
        return user.id


def save_raw_booking(event_id: int, user_id: int, **changes) -> int:
    """Save a booking with exactly the given values, as a buggy app might."""
    values = {
        "event_id": event_id,
        "user_id": user_id,
        "tickets": 1,
        "total_price": Decimal("4500.00"),
        "status": "confirmed",
    } | changes
    with SessionLocal() as db:
        booking = Booking(**values)
        db.add(booking)
        db.commit()
        return booking.id


def test_database_rejects_duplicate_event_code(clean_database):
    save_event(code="ROCK-01")

    with pytest.raises(IntegrityError) as error:
        save_event(code="ROCK-01")

    assert broken_constraint(error) == "uq_events_code"


def test_database_rejects_negative_seats(clean_database):
    with pytest.raises(IntegrityError) as error:
        save_event(seats_available=-1)

    assert broken_constraint(error) == "ck_events_seats_available_not_negative"


@pytest.mark.parametrize(
    ("tickets", "expected"),
    [
        (None, ("NotNullViolation", "tickets")),
        (0, ("CheckViolation", "ck_bookings_tickets_positive")),
    ],
    ids=["null", "zero"],
)
def test_database_rejects_booking_without_tickets(clean_database, tickets, expected):
    event_id = save_event()
    user_id = save_user()

    with pytest.raises(IntegrityError) as error:
        save_raw_booking(event_id, user_id, tickets=tickets)

    assert refusal(error) == expected


def test_database_rejects_deleting_event_with_booking(clean_database):
    event_id = save_event()
    save_raw_booking(event_id, save_user())

    with pytest.raises(IntegrityError) as error, SessionLocal() as db:
        db.delete(db.get(Event, event_id))
        db.commit()

    assert broken_constraint(error) == "fk_bookings_event_id_events"


def test_database_rejects_unknown_booking_status(clean_database):
    event_id = save_event()

    with pytest.raises(IntegrityError) as error:
        save_raw_booking(event_id, save_user(), status="canceled")

    assert broken_constraint(error) == "ck_bookings_status_valid"
