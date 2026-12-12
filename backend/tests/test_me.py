from datetime import UTC, datetime, timedelta

import jwt
import pytest

from app.config import settings
from app.security import create_access_token
from tests.helpers import login, register

OTHER_SECRET = "another-secret-that-is-at-least-32-characters"


def sign(claims: dict) -> str:
    return jwt.encode(claims, settings.jwt_secret, algorithm="HS256")


def without(claims: dict, name: str) -> dict:
    return {key: value for key, value in claims.items() if key != name}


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


def test_me_rejects_token_with_wrong_signature(client):
    assert register(client).status_code == 201
    user_id = login(client).json()["user"]["id"]
    now = datetime.now(UTC)
    forged = jwt.encode(
        {"sub": str(user_id), "iat": now, "exp": now + timedelta(minutes=15)},
        "another-secret-that-is-at-least-32-characters",
        algorithm="HS256",
    )

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {forged}"})

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"


def test_me_rejects_expired_token(client):
    assert register(client).status_code == 201
    user_id = login(client).json()["user"]["id"]
    token = create_access_token(user_id, now=datetime.now(UTC) - timedelta(minutes=16))

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"


def test_me_rejects_malformed_token(client):
    response = client.get("/api/auth/me", headers={"Authorization": "Bearer abc"})

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"


def test_me_rejects_token_of_unknown_user(client):
    token = create_access_token(999)

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"


@pytest.mark.parametrize(
    "make_token",
    [
        pytest.param(
            lambda claims: jwt.encode(claims, OTHER_SECRET, algorithm="HS256"), id="wrong_secret"
        ),
        pytest.param(lambda claims: "abc", id="malformed"),
        pytest.param(lambda claims: jwt.encode(claims, None, algorithm="none"), id="alg_none"),
        pytest.param(lambda claims: sign(without(claims, "sub")), id="missing_sub"),
        pytest.param(lambda claims: sign(claims | {"sub": "abc"}), id="non_numeric_sub"),
        pytest.param(lambda claims: sign(without(claims, "exp")), id="missing_exp"),
        pytest.param(lambda claims: sign(without(claims, "iat")), id="missing_iat"),
    ],
)
def test_me_rejects_invalid_token(client, make_token):
    assert register(client).status_code == 201
    user_id = login(client).json()["user"]["id"]
    now = datetime.now(UTC)
    claims = {"sub": str(user_id), "iat": now, "exp": now + timedelta(minutes=15)}
    # The untouched claims work, so each case fails only because of its one change.
    valid = client.get("/api/auth/me", headers={"Authorization": f"Bearer {sign(claims)}"})
    assert valid.status_code == 200

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {make_token(claims)}"})

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"
