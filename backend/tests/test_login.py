from tests.helpers import register


def test_login_returns_access_token_and_user(client):
    assert register(client).status_code == 201

    response = client.post(
        "/api/auth/login", json={"email": "ananya@example.com", "password": "secret123"}
    )

    assert response.status_code == 200
    body = response.json()
    assert isinstance(body.pop("access_token"), str)
    assert isinstance(body["user"].pop("id"), int)
    assert body == {"user": {"name": "Ananya", "email": "ananya@example.com", "role": "user"}}


def test_login_rejects_wrong_password(client):
    assert register(client).status_code == 201

    response = client.post(
        "/api/auth/login", json={"email": "ananya@example.com", "password": "wrong-password"}
    )

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_CREDENTIALS"
