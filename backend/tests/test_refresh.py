import hashlib
from datetime import UTC, datetime, timedelta
from http.cookies import Morsel, SimpleCookie

import pytest
from sqlalchemy import text, update

from app import config
from app.database import SessionLocal
from app.models import RefreshToken
from tests.helpers import auth_header, login, register

REFRESH_URL = "/api/auth/refresh"


def refresh_cookie(response) -> Morsel:
    """The refresh cookie the response sets, with its attributes."""
    header = response.headers.get("set-cookie")
    assert header is not None, dict(response.headers)
    cookies = SimpleCookie()
    cookies.load(header)
    assert "refresh_token" in cookies, header
    return cookies["refresh_token"]


def stored_refresh_tokens() -> list[dict]:
    """Every row of refresh_tokens, read with SQL so no model can hide a column."""
    with SessionLocal() as db:
        return [dict(row) for row in db.execute(text("SELECT * FROM refresh_tokens")).mappings()]


def test_login_sets_refresh_cookie(client):
    assert register(client).status_code == 201

    response = login(client)

    assert response.status_code == 200, response.json()
    cookie = refresh_cookie(response)
    assert cookie.value
    assert cookie["httponly"] is True
    assert cookie["samesite"].lower() == "strict"
    assert cookie["path"] == "/api/auth"
    assert cookie["max-age"] == "86400"


def test_refresh_cookie_is_secure_in_production(client, monkeypatch):
    monkeypatch.setenv("COOKIE_SECURE", "true")
    monkeypatch.setattr(config, "settings", config.load_settings())
    assert register(client).status_code == 201

    response = login(client)

    assert response.status_code == 200, response.json()
    assert refresh_cookie(response)["secure"] is True


def test_database_stores_only_hash_of_refresh_token(client):
    assert register(client).status_code == 201

    response = login(client)

    assert response.status_code == 200, response.json()
    token = refresh_cookie(response).value
    rows = stored_refresh_tokens()
    assert len(rows) == 1, rows
    assert rows[0]["token_hash"] == hashlib.sha256(token.encode()).hexdigest()
    assert token not in str(rows)


def test_refresh_returns_working_access_token(client):
    assert register(client).status_code == 201
    assert login(client).status_code == 200

    response = client.post(REFRESH_URL)

    assert response.status_code == 200, response.json()
    assert set(response.json()) == {"access_token"}
    me = client.get("/api/auth/me", headers=auth_header(response.json()["access_token"]))
    assert me.status_code == 200, me.json()
    assert me.json()["email"] == "ananya@example.com"


def test_refresh_rejects_missing_cookie(client):
    response = client.post(REFRESH_URL)

    assert response.status_code == 401, response.json()
    assert response.json()["error"]["code"] == "INVALID_REFRESH_TOKEN"


def test_refresh_rejects_unknown_token(client):
    assert register(client).status_code == 201
    assert login(client).status_code == 200
    client.cookies.clear()
    client.cookies.set("refresh_token", "a-token-the-server-never-gave")

    response = client.post(REFRESH_URL)

    assert response.status_code == 401, response.json()
    assert response.json()["error"]["code"] == "INVALID_REFRESH_TOKEN"


def test_refresh_rejects_expired_token(client):
    assert register(client).status_code == 201
    assert login(client).status_code == 200
    with SessionLocal() as db:
        a_minute_ago = datetime.now(UTC) - timedelta(minutes=1)
        db.execute(update(RefreshToken).values(expires_at=a_minute_ago))
        db.commit()

    response = client.post(REFRESH_URL)

    assert response.status_code == 401, response.json()
    assert response.json()["error"]["code"] == "INVALID_REFRESH_TOKEN"


def test_refresh_does_not_extend_expiry(client):
    assert register(client).status_code == 201
    assert login(client).status_code == 200
    [before] = stored_refresh_tokens()

    response = client.post(REFRESH_URL)

    assert response.status_code == 200, response.json()
    [after] = stored_refresh_tokens()
    assert after["expires_at"] == before["expires_at"]
    # A new cookie would extend the day in the browser.
    assert "set-cookie" not in response.headers


@pytest.mark.parametrize("endpoint", ["login", "refresh"])
def test_token_responses_are_not_cached(client, endpoint):
    assert register(client).status_code == 201
    response = login(client)
    if endpoint == "refresh":
        response = client.post(REFRESH_URL)

    assert response.status_code == 200, response.json()
    # In production these pass through Vercel's CDN, which must never keep a token.
    assert response.headers.get("cache-control") == "no-store"


def test_login_replaces_earlier_refresh_token(client):
    assert register(client).status_code == 201
    earlier = refresh_cookie(login(client)).value
    assert refresh_cookie(login(client)).value != earlier
    client.cookies.clear()
    client.cookies.set("refresh_token", earlier)

    response = client.post(REFRESH_URL)

    assert response.status_code == 401, response.json()
    assert response.json()["error"]["code"] == "INVALID_REFRESH_TOKEN"


def test_login_keeps_refresh_tokens_of_other_users(client):
    assert register(client).status_code == 201
    assert register(client, email="ravi@example.com").status_code == 201
    others = refresh_cookie(login(client, email="ravi@example.com")).value
    assert login(client).status_code == 200
    client.cookies.clear()
    client.cookies.set("refresh_token", others)

    response = client.post(REFRESH_URL)

    assert response.status_code == 200, response.json()
    me = client.get("/api/auth/me", headers=auth_header(response.json()["access_token"]))
    assert me.json()["email"] == "ravi@example.com"
