from tests.helpers import LOGOUT_URL, login, refresh_cookie, register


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
