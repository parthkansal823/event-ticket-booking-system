import jwt

from tests.helpers import login, register


def test_login_returns_access_token_and_user(client):
    assert register(client).status_code == 201

    response = login(client)

    assert response.status_code == 200
    body = response.json()
    assert isinstance(body.pop("access_token"), str)
    assert isinstance(body["user"].pop("id"), int)
    assert body == {"user": {"name": "Ananya", "email": "ananya@example.com", "role": "user"}}


def test_login_rejects_wrong_password(client):
    assert register(client).status_code == 201

    response = login(client, password="wrong-password")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_CREDENTIALS"


def test_login_unknown_email_gives_same_error_as_wrong_password(client):
    assert register(client).status_code == 201

    wrong_password = login(client, password="wrong-password")
    unknown_email = login(client, email="nobody@example.com")

    assert unknown_email.status_code == wrong_password.status_code == 401
    assert unknown_email.json() == wrong_password.json()


def test_login_rejects_password_over_72_bytes(client):
    assert register(client).status_code == 201

    response = login(client, password="a" * 73)

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_CREDENTIALS"


def test_login_ignores_email_case(client):
    assert register(client, email="ananya@example.com").status_code == 201

    response = login(client, email="ANANYA@Example.com")

    assert response.status_code == 200


def test_access_token_expires_after_15_minutes(client):
    assert register(client).status_code == 201

    token = login(client).json()["access_token"]

    claims = jwt.decode(token, options={"verify_signature": False})
    lifetime = claims["exp"] - claims["iat"]
    assert lifetime == 900
