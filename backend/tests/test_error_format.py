from starlette.exceptions import HTTPException

from app.services import events
from tests.helpers import EVENTS_URL, auth_header, token_for_role


def test_unknown_path_uses_standard_error_format(client):
    response = client.get("/api/no-such-path")

    assert response.status_code == 404
    body = response.json()
    assert "error" in body, body
    assert body["error"].pop("message")
    assert body == {"error": {"code": "NOT_FOUND"}}


def test_wrong_method_uses_standard_error_format(client):
    response = client.delete("/api/events")

    assert response.status_code == 405
    body = response.json()
    assert "error" in body, body
    assert body["error"].pop("message")
    assert body == {"error": {"code": "METHOD_NOT_ALLOWED"}}


def test_wrong_method_lists_allowed_methods(client):
    response = client.delete("/api/events")

    assert response.status_code == 405
    assert set(response.headers["allow"].split(", ")) == {"GET", "POST"}


def test_other_http_error_uses_standard_error_format(client, monkeypatch):
    def refuse(db):
        raise HTTPException(status_code=400)

    monkeypatch.setattr(events, "list_upcoming_events", refuse)
    token = token_for_role(client, "user")

    response = client.get(EVENTS_URL, headers=auth_header(token))

    assert response.status_code == 400
    body = response.json()
    assert "error" in body, body
    assert body["error"].pop("message")
    assert body == {"error": {"code": "HTTP_ERROR"}}
