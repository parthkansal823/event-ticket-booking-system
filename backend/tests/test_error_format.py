from fastapi.testclient import TestClient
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


def test_wrong_method_on_health_lists_head(client):
    response = client.post("/api/health")

    assert response.status_code == 405
    assert set(response.headers["allow"].split(", ")) == {"GET", "HEAD"}


def test_other_http_error_uses_standard_error_format(client, monkeypatch):
    def refuse(*args):
        raise HTTPException(status_code=400)

    monkeypatch.setattr(events, "list_upcoming_events", refuse)
    token = token_for_role(client, "user")

    response = client.get(EVENTS_URL, headers=auth_header(token))

    assert response.status_code == 400
    body = response.json()
    assert "error" in body, body
    assert body["error"].pop("message")
    assert body == {"error": {"code": "HTTP_ERROR"}}


def test_unexpected_error_gives_internal_error_without_details(api, clean_database, monkeypatch):
    def crash(*args):
        raise RuntimeError("database password is hunter2")

    monkeypatch.setattr(events, "list_upcoming_events", crash)
    # By default the test client raises the server's exception instead of returning the 500.
    client = TestClient(api, raise_server_exceptions=False)
    token = token_for_role(client, "user")

    response = client.get(EVENTS_URL, headers=auth_header(token))

    assert response.status_code == 500
    assert response.headers["content-type"] == "application/json", response.text
    assert response.json() == {
        "error": {"code": "INTERNAL_ERROR", "message": "Something went wrong on the server."}
    }
