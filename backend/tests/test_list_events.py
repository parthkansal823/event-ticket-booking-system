from datetime import UTC, datetime, timedelta

from tests.helpers import EVENTS_URL, auth_header, save_event, token_for_role


def test_list_returns_only_upcoming_events(client):
    now = datetime.now(UTC)
    save_event(code="PAST-01", starts_at=now - timedelta(days=1))
    save_event(code="SOON-01", starts_at=now + timedelta(days=1))
    token = token_for_role(client, "user")

    response = client.get(EVENTS_URL, headers=auth_header(token))

    assert response.status_code == 200
    body = response.json()
    assert [event["code"] for event in body.pop("items")] == ["SOON-01"]
    assert body == {"total": 1, "limit": 20, "offset": 0}


def test_list_is_ordered_by_start_time(client):
    now = datetime.now(UTC)
    save_event(code="LATE-01", starts_at=now + timedelta(days=3))
    save_event(code="SOON-01", starts_at=now + timedelta(days=1))
    save_event(code="NEXT-01", starts_at=now + timedelta(days=2))
    token = token_for_role(client, "user")

    response = client.get(EVENTS_URL, headers=auth_header(token))

    assert response.status_code == 200
    codes = [event["code"] for event in response.json()["items"]]
    assert codes == ["SOON-01", "NEXT-01", "LATE-01"]


def test_admin_can_list_events(client):
    save_event(code="SOON-01", starts_at=datetime.now(UTC) + timedelta(days=1))
    token = token_for_role(client, "admin")

    response = client.get(EVENTS_URL, headers=auth_header(token))

    assert response.status_code == 200
    assert [event["code"] for event in response.json()["items"]] == ["SOON-01"]


def test_list_rejects_root(client):
    token = token_for_role(client, "root")

    response = client.get(EVENTS_URL, headers=auth_header(token))

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"


def test_list_rejects_missing_token(client):
    response = client.get(EVENTS_URL)

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"
