import pytest

from tests.helpers import EVENTS_URL, auth_header, event_count, event_details, token_for_role


def test_admin_creates_event(client):
    token = token_for_role(client, "admin")
    details = event_details()

    response = client.post(EVENTS_URL, json=details, headers=auth_header(token))

    assert response.status_code == 201
    body = response.json()
    assert isinstance(body.pop("id"), int)
    assert body == details


def test_create_event_returns_utc_when_database_time_zone_differs(client, database_in_kolkata):
    token = token_for_role(client, "admin")
    details = event_details()

    response = client.post(EVENTS_URL, json=details, headers=auth_header(token))

    assert response.status_code == 201
    assert response.json()["starts_at"] == details["starts_at"]


@pytest.mark.parametrize("role", ["user", "root"])
def test_create_event_rejects_other_roles(client, role):
    token = token_for_role(client, role)

    response = client.post(EVENTS_URL, json=event_details(), headers=auth_header(token))

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"
    assert event_count() == 0


def test_create_event_rejects_missing_token(client):
    response = client.post(EVENTS_URL, json=event_details())

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"
    assert event_count() == 0


def test_create_event_without_token_and_with_bad_body_gives_401(client):
    response = client.post(EVENTS_URL, json={})

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"


def test_create_event_as_user_with_bad_body_gives_403(client):
    token = token_for_role(client, "user")

    response = client.post(EVENTS_URL, json={}, headers=auth_header(token))

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"
