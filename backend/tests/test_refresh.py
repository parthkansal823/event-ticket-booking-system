from http.cookies import Morsel, SimpleCookie

from app import config
from tests.helpers import login, register


def refresh_cookie(response) -> Morsel:
    """The refresh cookie the response sets, with its attributes."""
    header = response.headers.get("set-cookie")
    assert header is not None, dict(response.headers)
    cookies = SimpleCookie()
    cookies.load(header)
    assert "refresh_token" in cookies, header
    return cookies["refresh_token"]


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
