from datetime import UTC, datetime, timedelta

import pytest

from tests.helpers import (
    EVENTS_URL,
    auth_header,
    save_booking,
    save_event,
    saved_event,
    token_for_role,
)


def test_admin_deletes_event_without_bookings(client):
    event_id = save_event()
    token = token_for_role(client, "admin")

    response = client.delete(f"{EVENTS_URL}/{event_id}", headers=auth_header(token))

    assert response.status_code == 204
    assert response.content == b""
    assert saved_event(event_id) is None


def test_delete_event_rejects_started_event(client):
    event_id = save_event(starts_at=datetime.now(UTC) - timedelta(hours=1))
    token = token_for_role(client, "admin")

    response = client.delete(f"{EVENTS_URL}/{event_id}", headers=auth_header(token))

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_STARTED"
    assert saved_event(event_id) is not None


def test_delete_unknown_event(client):
    token = token_for_role(client, "admin")

    response = client.delete(f"{EVENTS_URL}/999", headers=auth_header(token))

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "NOT_FOUND"


@pytest.mark.parametrize("role", ["user", "root"])
def test_delete_event_rejects_other_roles(client, role):
    event_id = save_event()
    token = token_for_role(client, role)

    response = client.delete(f"{EVENTS_URL}/{event_id}", headers=auth_header(token))

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"
    assert saved_event(event_id) is not None


def test_delete_event_rejects_missing_token(client):
    event_id = save_event()

    response = client.delete(f"{EVENTS_URL}/{event_id}")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"
    assert saved_event(event_id) is not None


def test_delete_event_with_confirmed_booking_is_rejected(client):
    event_id = save_event()
    token_for_role(client, "user")
    save_booking(event_id)
    token = token_for_role(client, "admin", email="admin@example.com")

    response = client.delete(f"{EVENTS_URL}/{event_id}", headers=auth_header(token))

    assert response.status_code == 409, response.json()
    assert response.json()["error"]["code"] == "EVENT_HAS_BOOKINGS"
    assert saved_event(event_id) is not None


def test_delete_event_with_only_cancelled_booking_is_rejected(client):
    event_id = save_event()
    token_for_role(client, "user")
    save_booking(event_id, status="cancelled")
    token = token_for_role(client, "admin", email="admin@example.com")

    response = client.delete(f"{EVENTS_URL}/{event_id}", headers=auth_header(token))

    assert response.status_code == 409, response.json()
    assert response.json()["error"]["code"] == "EVENT_HAS_BOOKINGS"
    assert saved_event(event_id) is not None


def test_delete_started_event_with_bookings_checks_start_first(client):
    event_id = save_event(starts_at=datetime.now(UTC) - timedelta(hours=1))
    token_for_role(client, "user")
    save_booking(event_id)
    token = token_for_role(client, "admin", email="admin@example.com")

    response = client.delete(f"{EVENTS_URL}/{event_id}", headers=auth_header(token))

    assert response.status_code == 409, response.json()
    assert response.json()["error"]["code"] == "EVENT_STARTED"
