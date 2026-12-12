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


def test_login_unknown_email_gives_same_error_as_wrong_password(client):
    assert register(client).status_code == 201

    wrong_password = client.post(
        "/api/auth/login", json={"email": "ananya@example.com", "password": "wrong-password"}
    )
    unknown_email = client.post(
        "/api/auth/login", json={"email": "nobody@example.com", "password": "secret123"}
    )

    assert unknown_email.status_code == wrong_password.status_code == 401
    assert unknown_email.json() == wrong_password.json()


def test_login_rejects_password_over_72_bytes(client):
    assert register(client).status_code == 201

    response = client.post(
        "/api/auth/login", json={"email": "ananya@example.com", "password": "a" * 73}
    )

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_CREDENTIALS"


def test_login_ignores_email_case(client):
    assert register(client, email="ananya@example.com").status_code == 201

    response = client.post(
        "/api/auth/login", json={"email": "ANANYA@Example.com", "password": "secret123"}
    )

    assert response.status_code == 200
