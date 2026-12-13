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


def add_seats_url(event_id: int) -> str:
    return f"{EVENTS_URL}/{event_id}/add-seats"


def test_admin_adds_seats(client):
    event_id = save_event()
    token = token_for_role(client, "admin")

    response = client.post(add_seats_url(event_id), json={"seats": 30}, headers=auth_header(token))

    assert response.status_code == 200
    assert response.json()["seats_available"] == 150
    assert saved_event(event_id).seats_available == 150


@pytest.mark.parametrize("role", ["user", "root"])
def test_add_seats_rejects_other_roles(client, role):
    event_id = save_event()
    token = token_for_role(client, role)

    response = client.post(add_seats_url(event_id), json={"seats": 30}, headers=auth_header(token))

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"
    assert saved_event(event_id).seats_available == 120


def test_add_seats_rejects_missing_token(client):
    event_id = save_event()

    response = client.post(add_seats_url(event_id), json={"seats": 30})

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"
    assert saved_event(event_id).seats_available == 120


@pytest.mark.parametrize(
    "body",
    [{"seats": 0}, {"seats": -1}, {"seats": 2.5}, {"seats": "5"}, {"seats": 100001}, {}],
    ids=["zero", "negative", "fraction", "text", "over_100000", "missing"],
)
def test_add_seats_rejects_invalid_number(client, body):
    event_id = save_event()
    token = token_for_role(client, "admin")

    response = client.post(add_seats_url(event_id), json=body, headers=auth_header(token))

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert saved_event(event_id).seats_available == 120


def test_add_seats_rejects_started_event(client):
    event_id = save_event(starts_at=datetime.now(UTC) - timedelta(hours=1))
    token = token_for_role(client, "admin")

    response = client.post(add_seats_url(event_id), json={"seats": 30}, headers=auth_header(token))

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_STARTED"
    assert saved_event(event_id).seats_available == 120


def test_add_seats_rejects_total_over_100000(client):
    event_id = save_event()
    token = token_for_role(client, "admin")

    response = client.post(
        add_seats_url(event_id), json={"seats": 99881}, headers=auth_header(token)
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "SEATS_LIMIT_EXCEEDED"
    assert saved_event(event_id).seats_available == 120


def test_add_seats_limit_message_names_the_limit(client, monkeypatch):
    monkeypatch.setattr("app.services.events.SEATS_MAX", 150)
    event_id = save_event()
    token = token_for_role(client, "admin")

    response = client.post(add_seats_url(event_id), json={"seats": 31}, headers=auth_header(token))

    assert response.status_code == 409, response.json()
    assert response.json()["error"] == {
        "code": "SEATS_LIMIT_EXCEEDED",
        "message": "An event cannot have more than 150 seats.",
    }


def test_add_seats_limit_counts_confirmed_tickets_only(client):
    # Capacity is 99980 seats + 10 confirmed tickets = 99990. The cancelled tickets are
    # already back in the seats, so counting them again would be wrong.
    event_id = save_event(seats_available=99980)
    token_for_role(client, "user")
    save_booking(event_id, tickets=10)
    save_booking(event_id, tickets=10, status="cancelled")
    token = token_for_role(client, "admin", email="admin@example.com")

    over = client.post(add_seats_url(event_id), json={"seats": 11}, headers=auth_header(token))

    assert over.status_code == 409, over.json()
    assert over.json()["error"]["code"] == "SEATS_LIMIT_EXCEEDED"
    assert saved_event(event_id).seats_available == 99980

    at_limit = client.post(add_seats_url(event_id), json={"seats": 10}, headers=auth_header(token))

    assert at_limit.status_code == 200, at_limit.json()
    assert saved_event(event_id).seats_available == 99990


def test_add_seats_to_started_event_checks_start_before_limit(client):
    event_id = save_event(starts_at=datetime.now(UTC) - timedelta(hours=1))
    token = token_for_role(client, "admin")

    response = client.post(
        add_seats_url(event_id), json={"seats": 99881}, headers=auth_header(token)
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_STARTED"


def test_add_seats_accepts_total_of_100000(client):
    event_id = save_event()
    token = token_for_role(client, "admin")

    response = client.post(
        add_seats_url(event_id), json={"seats": 99880}, headers=auth_header(token)
    )

    assert response.status_code == 200
    assert response.json()["seats_available"] == 100000
    assert saved_event(event_id).seats_available == 100000


def test_add_seats_to_unknown_event(client):
    token = token_for_role(client, "admin")

    response = client.post(add_seats_url(999), json={"seats": 30}, headers=auth_header(token))

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "NOT_FOUND"
