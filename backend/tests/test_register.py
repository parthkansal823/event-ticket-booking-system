import subprocess
import sys
from pathlib import Path

import bcrypt
import pytest
from sqlalchemy import text

from app.database import SessionLocal
from tests.helpers import REGISTER_URL, account, register

BACKEND = Path(__file__).parents[1]


def test_register_returns_created_user(client):
    response = register(client)

    assert response.status_code == 201
    body = response.json()
    assert isinstance(body.pop("id"), int)
    assert body == {"name": "Ananya", "email": "ananya@example.com", "role": "user"}


def test_register_rejects_role_in_body(client):
    response = register(client, role="admin")

    assert response.status_code == 422


def test_register_stores_password_as_bcrypt_hash(client):
    response = register(client, password="secret123")
    assert response.status_code == 201

    with SessionLocal() as session:
        stored = session.execute(text("SELECT password_hash FROM users")).scalar_one()

    assert stored != "secret123"
    assert bcrypt.checkpw(b"secret123", stored.encode())


def test_app_hashes_passwords_with_12_rounds():
    # The tests hash with 4 rounds to run fast (conftest.py). A fresh process does not run
    # conftest.py, so it shows the cost the app really uses.
    code = (
        "from app.security import DUMMY_PASSWORD_HASH, hash_password;"
        "print(hash_password('secret123')[:7], DUMMY_PASSWORD_HASH[:7])"
    )
    result = subprocess.run(
        [sys.executable, "-c", code], cwd=BACKEND, capture_output=True, text=True, check=True
    )

    assert result.stdout.split() == ["$2b$12$", "$2b$12$"]


def test_register_rejects_duplicate_email(client):
    register(client)

    response = register(client, name="Ravi")

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EMAIL_ALREADY_REGISTERED"


def test_register_rejects_duplicate_email_in_different_case(client):
    register(client, email="ananya@example.com")

    response = register(client, email="ANANYA@Example.com")

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EMAIL_ALREADY_REGISTERED"


@pytest.mark.parametrize("field", ["name", "email", "password"])
def test_register_rejects_missing_field(client, field):
    body = account()
    del body[field]

    response = client.post(REGISTER_URL, json=body)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


@pytest.mark.parametrize("name", ["", "   "])
def test_register_rejects_blank_name(client, name):
    response = register(client, name=name)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_register_trims_name(client):
    response = register(client, name="  Ananya  ")

    assert response.status_code == 201
    assert response.json()["name"] == "Ananya"


def test_register_rejects_name_over_100_characters(client):
    response = register(client, name="a" * 101)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


@pytest.mark.parametrize("email", ["", "ananya", "ananya@", "@example.com"])
def test_register_rejects_invalid_email(client, email):
    response = register(client, email=email)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_register_rejects_password_of_7_characters(client):
    response = register(client, password="secret1")

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_register_accepts_password_of_8_characters(client):
    response = register(client, password="secret12")

    assert response.status_code == 201


@pytest.mark.parametrize(
    "password", ["a" * 73, "क" * 25], ids=["73_ascii_characters", "25_hindi_characters"]
)
def test_register_rejects_password_over_72_bytes(client, password):
    response = register(client, password=password)

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_validation_error_uses_standard_error_format(client):
    response = client.post(REGISTER_URL, json={})

    assert response.status_code == 422
    body = response.json()
    assert body["error"].pop("message")
    assert body == {"error": {"code": "VALIDATION_ERROR"}}


def test_validation_error_message_has_no_value_error_prefix(client):
    response = register(client, password="a" * 73)

    assert response.status_code == 422
    assert response.json()["error"]["message"] == "password: must be at most 72 bytes"
