from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.database import SessionLocal
from app.models import Booking, User
from app.repositories import bookings
from tests.helpers import (
    EVENTS_URL,
    auth_header,
    event_details,
    root_token,
    save_event,
    saved_event,
    token_for_role,
)


def book_url(event_id: int) -> str:
    return f"{EVENTS_URL}/{event_id}/book"


def test_booking_returns_created_booking(client):
    details = event_details()
    event_id = save_event(starts_at=datetime.fromisoformat(details["starts_at"]))
    token = token_for_role(client, "user")

    response = client.post(book_url(event_id), json={"tickets": 2}, headers=auth_header(token))

    assert response.status_code == 201, response.json()
    booking = response.json()
    assert isinstance(booking.pop("id"), int)
    booked_at = booking.pop("booked_at")
    assert booked_at.endswith("Z")
    assert abs(datetime.fromisoformat(booked_at) - datetime.now(UTC)) < timedelta(minutes=1)
    assert booking == {
        "event": {
            "id": event_id,
            "code": details["code"],
            "name": details["name"],
            "venue": details["venue"],
            "starts_at": details["starts_at"],
        },
        "tickets": 2,
        "total_price": "9000.00",
        "status": "confirmed",
    }


def test_booking_is_stored_for_logged_in_user(client):
    save_event(code="JAZZ-01")
    event_id = save_event(code="ROCK-01")
    # Someone else registers first, so the person booking is not the first user.
    token_for_role(client, "user", email="someone.else@example.com")
    token = token_for_role(client, "user")

    response = client.post(book_url(event_id), json={"tickets": 2}, headers=auth_header(token))

    assert response.status_code == 201, response.json()
    with SessionLocal() as db:
        booking = db.get(Booking, response.json()["id"])
        booker = db.scalar(select(User).where(User.id == booking.user_id))
        assert (booker.email, booking.event_id) == ("ananya@example.com", event_id)


def test_booking_reduces_seats(client):
    event_id = save_event(seats_available=10)
    token = token_for_role(client, "user")

    response = client.post(book_url(event_id), json={"tickets": 3}, headers=auth_header(token))

    assert response.status_code == 201, response.json()
    assert saved_event(event_id).seats_available == 7


def test_admin_can_book(client):
    event_id = save_event()
    token = token_for_role(client, "admin")

    response = client.post(book_url(event_id), json={"tickets": 2}, headers=auth_header(token))

    assert response.status_code == 201, response.json()


def test_booking_rejects_root(client):
    event_id = save_event()

    response = client.post(
        book_url(event_id), json={"tickets": 2}, headers=auth_header(root_token(client))
    )

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"


def test_booking_rejects_missing_token(client):
    event_id = save_event()
    # A registered user exists, but the request carries no token.
    token_for_role(client, "user")

    response = client.post(book_url(event_id), json={"tickets": 2})

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"


@pytest.mark.parametrize(
    "body",
    [{"tickets": 0}, {"tickets": -1}, {"tickets": 2.5}, {"tickets": "2"}, {"tickets": 100001}, {}],
    ids=["zero", "negative", "fraction", "text", "over_maximum", "missing"],
)
def test_booking_rejects_invalid_ticket_number(client, body):
    event_id = save_event(seats_available=100000)
    token = token_for_role(client, "user")

    response = client.post(book_url(event_id), json=body, headers=auth_header(token))

    assert response.status_code == 422, response.json()
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_invalid_ticket_number_does_not_change_seats(client):
    event_id = save_event(seats_available=10)
    token = token_for_role(client, "user")

    # Taking -1 tickets off the seats would add a seat.
    response = client.post(book_url(event_id), json={"tickets": -1}, headers=auth_header(token))

    assert response.status_code == 422
    assert saved_event(event_id).seats_available == 10


def test_booking_rejects_more_tickets_than_seats(client):
    event_id = save_event(seats_available=5)
    token = token_for_role(client, "user")

    response = client.post(book_url(event_id), json={"tickets": 6}, headers=auth_header(token))

    assert response.status_code == 409
    assert response.json() == {
        "error": {"code": "NOT_ENOUGH_SEATS", "message": "Only 5 seats are available."}
    }


def test_booking_too_many_tickets_does_not_change_seats(client):
    event_id = save_event(seats_available=5)
    token = token_for_role(client, "user")

    response = client.post(book_url(event_id), json={"tickets": 6}, headers=auth_header(token))

    assert response.status_code == 409
    assert saved_event(event_id).seats_available == 5


def test_booking_all_remaining_seats(client):
    event_id = save_event(seats_available=5)
    token = token_for_role(client, "user")

    response = client.post(book_url(event_id), json={"tickets": 5}, headers=auth_header(token))

    assert response.status_code == 201, response.json()
    assert saved_event(event_id).seats_available == 0


@pytest.mark.parametrize(
    ("seats", "message"),
    [
        (5, "Only 5 seats are available."),
        (1, "Only 1 seat is available."),
        (0, "No seats are left."),
    ],
)
def test_not_enough_seats_message_gives_seats_left(client, seats, message):
    event_id = save_event(seats_available=seats)
    token = token_for_role(client, "user")

    response = client.post(
        book_url(event_id), json={"tickets": seats + 1}, headers=auth_header(token)
    )

    assert response.status_code == 409
    assert response.json()["error"]["message"] == message


def test_booking_rejects_started_event(client):
    event_id = save_event(starts_at=datetime.now(UTC) - timedelta(minutes=1))
    token = token_for_role(client, "user")

    response = client.post(book_url(event_id), json={"tickets": 2}, headers=auth_header(token))

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_STARTED"


def test_booking_started_event_checks_start_before_seats(client):
    event_id = save_event(starts_at=datetime.now(UTC) - timedelta(minutes=1), seats_available=1)
    token = token_for_role(client, "user")

    response = client.post(book_url(event_id), json={"tickets": 2}, headers=auth_header(token))

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_STARTED"


def test_booking_unknown_event(client):
    token = token_for_role(client, "user")

    response = client.post(book_url(999), json={"tickets": 2}, headers=auth_header(token))

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "NOT_FOUND"


def test_total_price_is_price_times_tickets(client):
    event_id = save_event(price="99.99")
    token = token_for_role(client, "user")

    response = client.post(book_url(event_id), json={"tickets": 3}, headers=auth_header(token))

    assert response.status_code == 201, response.json()
    assert response.json()["total_price"] == "299.97"


def test_price_change_does_not_affect_existing_booking(client):
    details = event_details(price="4500.00")
    event_id = save_event(starts_at=datetime.fromisoformat(details["starts_at"]))
    token = token_for_role(client, "user")
    booked = client.post(book_url(event_id), json={"tickets": 2}, headers=auth_header(token))
    assert booked.status_code == 201, booked.json()
    admin = token_for_role(client, "admin", email="admin@example.com")
    new_details = {key: value for key, value in details.items() if key != "seats_available"}
    changed = client.put(
        f"{EVENTS_URL}/{event_id}",
        json=new_details | {"price": "5000.00"},
        headers=auth_header(admin),
    )
    assert changed.status_code == 200, changed.json()

    with SessionLocal() as db:
        assert db.get(Booking, booked.json()["id"]).total_price == Decimal("9000.00")


def test_user_can_book_same_event_twice(client):
    event_id = save_event(seats_available=10)
    token = token_for_role(client, "user")

    first = client.post(book_url(event_id), json={"tickets": 2}, headers=auth_header(token))
    second = client.post(book_url(event_id), json={"tickets": 3}, headers=auth_header(token))

    assert (first.status_code, second.status_code) == (201, 201), (first.json(), second.json())
    assert first.json()["id"] != second.json()["id"]
    assert (first.json()["tickets"], second.json()["tickets"]) == (2, 3)
    assert saved_event(event_id).seats_available == 5


def test_failed_booking_rolls_back_seats(api, clean_database, monkeypatch):
    def fail(*args):
        raise RuntimeError("saving the booking failed")

    monkeypatch.setattr(bookings, "add_booking", fail)
    # By default the test client raises the server's exception instead of returning the 500.
    client = TestClient(api, raise_server_exceptions=False)
    event_id = save_event(seats_available=10)
    token = token_for_role(client, "user")

    response = client.post(book_url(event_id), json={"tickets": 2}, headers=auth_header(token))

    assert response.status_code == 500
    assert saved_event(event_id).seats_available == 10
