import bcrypt
import pytest
from sqlalchemy import text

from app.database import SessionLocal


def test_register_returns_created_user(client):
    response = client.post(
        "/api/auth/register",
        json={"name": "Ananya", "email": "ananya@example.com", "password": "secret123"},
    )

    assert response.status_code == 201
    body = response.json()
    assert isinstance(body.pop("id"), int)
    assert body == {"name": "Ananya", "email": "ananya@example.com", "role": "user"}


def test_register_rejects_role_in_body(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Ananya",
            "email": "ananya@example.com",
            "password": "secret123",
            "role": "admin",
        },
    )

    assert response.status_code == 422


def test_register_stores_password_as_bcrypt_hash(client):
    response = client.post(
        "/api/auth/register",
        json={"name": "Ananya", "email": "ananya@example.com", "password": "secret123"},
    )
    assert response.status_code == 201

    with SessionLocal() as session:
        stored = session.execute(text("SELECT password_hash FROM users")).scalar_one()

    assert stored != "secret123"
    assert bcrypt.checkpw(b"secret123", stored.encode())


def test_register_rejects_duplicate_email(client):
    account = {"name": "Ananya", "email": "ananya@example.com", "password": "secret123"}
    client.post("/api/auth/register", json=account)

    response = client.post("/api/auth/register", json=account | {"name": "Ravi"})

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EMAIL_ALREADY_REGISTERED"


def test_register_rejects_duplicate_email_in_different_case(client):
    account = {"name": "Ananya", "email": "ananya@example.com", "password": "secret123"}
    client.post("/api/auth/register", json=account)

    response = client.post("/api/auth/register", json=account | {"email": "ANANYA@Example.com"})

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EMAIL_ALREADY_REGISTERED"


@pytest.mark.parametrize("field", ["name", "email", "password"])
def test_register_rejects_missing_field(client, field):
    account = {"name": "Ananya", "email": "ananya@example.com", "password": "secret123"}
    del account[field]

    response = client.post("/api/auth/register", json=account)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


@pytest.mark.parametrize("name", ["", "   "])
def test_register_rejects_blank_name(client, name):
    response = client.post(
        "/api/auth/register",
        json={"name": name, "email": "ananya@example.com", "password": "secret123"},
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_register_rejects_name_over_100_characters(client):
    response = client.post(
        "/api/auth/register",
        json={"name": "a" * 101, "email": "ananya@example.com", "password": "secret123"},
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


@pytest.mark.parametrize("email", ["", "ananya", "ananya@", "@example.com"])
def test_register_rejects_invalid_email(client, email):
    response = client.post(
        "/api/auth/register",
        json={"name": "Ananya", "email": email, "password": "secret123"},
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_register_rejects_password_of_7_characters(client):
    response = client.post(
        "/api/auth/register",
        json={"name": "Ananya", "email": "ananya@example.com", "password": "secret1"},
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_register_accepts_password_of_8_characters(client):
    response = client.post(
        "/api/auth/register",
        json={"name": "Ananya", "email": "ananya@example.com", "password": "secret12"},
    )

    assert response.status_code == 201


@pytest.mark.parametrize(
    "password", ["a" * 73, "क" * 25], ids=["73_ascii_characters", "25_hindi_characters"]
)
def test_register_rejects_password_over_72_bytes(client, password):
    response = client.post(
        "/api/auth/register",
        json={"name": "Ananya", "email": "ananya@example.com", "password": password},
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_validation_error_uses_standard_error_format(client):
    response = client.post("/api/auth/register", json={})

    assert response.status_code == 422
    body = response.json()
    assert body["error"].pop("message")
    assert body == {"error": {"code": "VALIDATION_ERROR"}}
