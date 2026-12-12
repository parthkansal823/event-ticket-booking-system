from app.database import SessionLocal
from app.services import auth

REGISTER_URL = "/api/auth/register"
LOGIN_URL = "/api/auth/login"


def account(**changes: str) -> dict[str, str]:
    """A valid register request. Pass a field to change or add it."""
    return {"name": "Ananya", "email": "ananya@example.com", "password": "secret123"} | changes


def register(client, **changes: str):
    return client.post(REGISTER_URL, json=account(**changes))


def login(client, **changes: str):
    """Log in with the email and password of account(). Pass a field to change it."""
    details = account()
    body = {"email": details["email"], "password": details["password"]} | changes
    return client.post(LOGIN_URL, json=body)


def root_token(client) -> str:
    """Create root and return its access token from a real login."""
    with SessionLocal() as db:
        auth.create_root(db, name="Root", email="root@example.com", password="root-secret-123")
    response = login(client, email="root@example.com", password="root-secret-123")
    assert response.status_code == 200
    return response.json()["access_token"]
