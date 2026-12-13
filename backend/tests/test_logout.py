from tests.helpers import LOGOUT_URL, REFRESH_URL, login, refresh_cookie, register


def test_logout_clears_cookie(client):
    assert register(client).status_code == 201
    assert login(client).status_code == 200

    response = client.post(LOGOUT_URL)

    assert response.status_code == 204, response.text
    cookie = refresh_cookie(response)
    assert cookie.value == ""
    assert cookie["max-age"] == "0"
    # The same path as at login, or the browser would keep the real cookie.
    assert cookie["path"] == "/api/auth"


def test_refresh_after_logout_is_rejected(client):
    assert register(client).status_code == 201
    old = refresh_cookie(login(client)).value
    assert client.post(LOGOUT_URL).status_code == 204
    client.cookies.set("refresh_token", old)

    response = client.post(REFRESH_URL)

    assert response.status_code == 401, response.json()
    assert response.json()["error"]["code"] == "INVALID_REFRESH_TOKEN"


def test_logout_without_cookie_succeeds(client):
    response = client.post(LOGOUT_URL)

    assert response.status_code == 204, response.text
