from tests.helpers import login, register


def test_me_returns_logged_in_user(client):
    assert register(client).status_code == 201
    logged_in = login(client).json()

    response = client.get(
        "/api/auth/me", headers={"Authorization": f"Bearer {logged_in['access_token']}"}
    )

    assert response.status_code == 200
    assert response.json() == logged_in["user"]


def test_me_rejects_missing_token(client):
    response = client.get("/api/auth/me")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"
    assert response.headers["WWW-Authenticate"] == "Bearer"
