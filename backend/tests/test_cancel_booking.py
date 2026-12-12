from datetime import UTC, datetime, timedelta

import pytest

from tests.helpers import (
    EVENTS_URL,
    auth_header,
    root_token,
    save_booking,
    save_event,
    saved_event,
    token_for_role,
)


def book(client, token: str, event_id: int, tickets: int = 2) -> int:
    """Book through the API, so the seats go down as they really do. Returns the booking ID."""
    response = client.post(
        f"{EVENTS_URL}/{event_id}/book", json={"tickets": tickets}, headers=auth_header(token)
    )
    assert response.status_code == 201, response.json()
    return response.json()["id"]


def cancel_url(booking_id: int) -> str:
    return f"/api/bookings/{booking_id}/cancel"


def test_owner_cancels_booking(client):
    token = token_for_role(client, "user")
    booking_id = book(client, token, save_event())

    response = client.post(cancel_url(booking_id), headers=auth_header(token))

    assert response.status_code == 200, response.json()
    assert (response.json()["id"], response.json()["status"]) == (booking_id, "cancelled")


def test_cancel_returns_seats(client):
    event_id = save_event(seats_available=10)
    token = token_for_role(client, "user")
    booking_id = book(client, token, event_id, tickets=3)
    assert saved_event(event_id).seats_available == 7

    response = client.post(cancel_url(booking_id), headers=auth_header(token))

    assert response.status_code == 200, response.json()
    assert saved_event(event_id).seats_available == 10


@pytest.mark.parametrize("role", ["user", "admin"])
def test_cancel_booking_of_someone_else_is_not_found(client, role):
    event_id = save_event(seats_available=10)
    booking_id = book(client, token_for_role(client, "user"), event_id)
    other = token_for_role(client, role, email="someone.else@example.com")

    response = client.post(cancel_url(booking_id), headers=auth_header(other))

    assert response.status_code == 404, response.json()
    assert response.json()["error"]["code"] == "NOT_FOUND"
    assert saved_event(event_id).seats_available == 8


def test_cancel_rejects_root(client):
    event_id = save_event(seats_available=10)
    booking_id = book(client, token_for_role(client, "user"), event_id)

    response = client.post(cancel_url(booking_id), headers=auth_header(root_token(client)))

    assert response.status_code == 403, response.json()
    assert response.json()["error"]["code"] == "FORBIDDEN"
    assert saved_event(event_id).seats_available == 8


def test_cancel_rejects_missing_token(client):
    event_id = save_event(seats_available=10)
    booking_id = book(client, token_for_role(client, "user"), event_id)

    response = client.post(cancel_url(booking_id))

    assert response.status_code == 401, response.json()
    assert response.json()["error"]["code"] == "INVALID_TOKEN"
    assert saved_event(event_id).seats_available == 8


def started_event_with_booking(client, status: str = "confirmed") -> tuple[int, int, str]:
    """An event that started an hour ago, with a booking of 2 tickets saved before it started.

    The booking is saved straight to the database, because the API cannot book a started event.
    Returns the event ID, the booking ID and the owner's token.
    """
    event_id = save_event(starts_at=datetime.now(UTC) - timedelta(hours=1), seats_available=8)
    token = token_for_role(client, "user")
    return event_id, save_booking(event_id, tickets=2, status=status), token


def test_cancel_rejects_started_event(client):
    event_id, booking_id, token = started_event_with_booking(client)

    response = client.post(cancel_url(booking_id), headers=auth_header(token))

    assert response.status_code == 409, response.json()
    assert response.json()["error"]["code"] == "EVENT_STARTED"
    assert saved_event(event_id).seats_available == 8


def test_cancel_twice_is_rejected(client):
    token = token_for_role(client, "user")
    booking_id = book(client, token, save_event())
    first = client.post(cancel_url(booking_id), headers=auth_header(token))
    assert first.status_code == 200, first.json()

    response = client.post(cancel_url(booking_id), headers=auth_header(token))

    assert response.status_code == 409, response.json()
    assert response.json()["error"]["code"] == "ALREADY_CANCELLED"


def test_cancel_twice_returns_seats_once(client):
    event_id = save_event(seats_available=10)
    token = token_for_role(client, "user")
    booking_id = book(client, token, event_id)
    for _ in range(2):
        client.post(cancel_url(booking_id), headers=auth_header(token))

    assert saved_event(event_id).seats_available == 10


def test_cancel_someone_elses_cancelled_booking_gives_404(client):
    token_for_role(client, "user")
    booking_id = save_booking(save_event(), status="cancelled")
    other = token_for_role(client, "user", email="someone.else@example.com")

    response = client.post(cancel_url(booking_id), headers=auth_header(other))

    assert response.status_code == 404, response.json()
    assert response.json()["error"]["code"] == "NOT_FOUND"


def test_cancel_cancelled_booking_of_started_event_gives_already_cancelled(client):
    _, booking_id, token = started_event_with_booking(client, status="cancelled")

    response = client.post(cancel_url(booking_id), headers=auth_header(token))

    assert response.status_code == 409, response.json()
    assert response.json()["error"]["code"] == "ALREADY_CANCELLED"


def test_cancel_unknown_booking(client):
    token = token_for_role(client, "user")

    response = client.post(cancel_url(999999), headers=auth_header(token))

    assert response.status_code == 404, response.json()
    assert response.json()["error"]["code"] == "NOT_FOUND"
