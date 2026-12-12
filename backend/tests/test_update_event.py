from datetime import UTC, datetime, timedelta

import pytest

from tests.helpers import (
    EVENTS_URL,
    auth_header,
    event_details,
    save_event,
    saved_event,
    token_for_role,
)


def update_details(**changes) -> dict:
    """A valid update request: the create request without seats. Pass a field to change it."""
    details = event_details(name="Rock Night Live")
    del details["seats_available"]
    return details | changes


def test_admin_updates_event(client):
    token = token_for_role(client, "admin")
    created = client.post(EVENTS_URL, json=event_details(), headers=auth_header(token))
    assert created.status_code == 201
    event_id = created.json()["id"]
    starts_at = (datetime.now(UTC) + timedelta(days=60)).replace(microsecond=0)
    changes = {
        "code": "JAZZ-01",
        "name": "Jazz Evening",
        "venue": "Town Hall",
        "category": "theatre",
        "starts_at": starts_at.isoformat().replace("+00:00", "Z"),
        "price": "1200.50",
    }

    response = client.put(f"{EVENTS_URL}/{event_id}", json=changes, headers=auth_header(token))

    assert response.status_code == 200
    assert response.json() == changes | {"id": event_id, "seats_available": 120}
    listed = client.get(EVENTS_URL, headers=auth_header(token)).json()["items"]
    assert listed == [response.json()]


@pytest.mark.parametrize("role", ["user", "root"])
def test_update_event_rejects_other_roles(client, role):
    event_id = save_event()
    token = token_for_role(client, role)

    response = client.put(
        f"{EVENTS_URL}/{event_id}", json=update_details(), headers=auth_header(token)
    )

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"
    assert saved_event(event_id).name == "Rock Night"


def test_update_event_rejects_missing_token(client):
    event_id = save_event()

    response = client.put(f"{EVENTS_URL}/{event_id}", json=update_details())

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"
    assert saved_event(event_id).name == "Rock Night"


def test_update_event_rejects_code_of_another_event(client):
    save_event(code="ROCK-01")
    event_id = save_event(code="JAZZ-01")
    token = token_for_role(client, "admin")

    response = client.put(
        f"{EVENTS_URL}/{event_id}", json=update_details(code="ROCK-01"), headers=auth_header(token)
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_CODE_TAKEN"
    assert saved_event(event_id).code == "JAZZ-01"


@pytest.mark.parametrize("code", ["ROCK-01", "rock-01"], ids=["same_case", "lower_case"])
def test_update_event_can_keep_its_own_code(client, code):
    event_id = save_event(code="ROCK-01")
    token = token_for_role(client, "admin")

    response = client.put(
        f"{EVENTS_URL}/{event_id}", json=update_details(code=code), headers=auth_header(token)
    )

    assert response.status_code == 200
    assert response.json()["code"] == "ROCK-01"
    assert saved_event(event_id).name == "Rock Night Live"


def test_update_event_rejects_seats(client):
    event_id = save_event()
    token = token_for_role(client, "admin")

    response = client.put(
        f"{EVENTS_URL}/{event_id}",
        json=update_details(seats_available=5),
        headers=auth_header(token),
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    event = saved_event(event_id)
    assert (event.seats_available, event.name) == (120, "Rock Night")


def test_update_event_rejects_past_start(client):
    event_id = save_event()
    token = token_for_role(client, "admin")
    a_minute_ago = (datetime.now(UTC) - timedelta(minutes=1)).isoformat()

    response = client.put(
        f"{EVENTS_URL}/{event_id}",
        json=update_details(starts_at=a_minute_ago),
        headers=auth_header(token),
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert saved_event(event_id).name == "Rock Night"


def test_update_event_rejects_started_event(client):
    event_id = save_event(starts_at=datetime.now(UTC) - timedelta(hours=1))
    token = token_for_role(client, "admin")

    response = client.put(
        f"{EVENTS_URL}/{event_id}", json=update_details(), headers=auth_header(token)
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_STARTED"
    assert saved_event(event_id).name == "Rock Night"


def test_update_started_event_checks_start_before_code(client):
    save_event(code="ROCK-01")
    event_id = save_event(code="JAZZ-01", starts_at=datetime.now(UTC) - timedelta(hours=1))
    token = token_for_role(client, "admin")

    response = client.put(
        f"{EVENTS_URL}/{event_id}", json=update_details(code="ROCK-01"), headers=auth_header(token)
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_STARTED"


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("code", "A" * 51),
        ("name", "A" * 201),
        ("venue", "A" * 201),
        ("price", "100000000.00"),
        ("price", "10.001"),
    ],
    ids=["code_51", "name_201", "venue_201", "price_over_maximum", "price_three_decimals"],
)
def test_update_event_rejects_values_over_limits(client, field, value):
    event_id = save_event()
    token = token_for_role(client, "admin")

    response = client.put(
        f"{EVENTS_URL}/{event_id}",
        json=update_details(**{field: value}),
        headers=auth_header(token),
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert saved_event(event_id).name == "Rock Night"


def test_update_unknown_event(client):
    token = token_for_role(client, "admin")

    response = client.put(f"{EVENTS_URL}/999", json=update_details(), headers=auth_header(token))

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "NOT_FOUND"
