import pytest

from app.seed_demo import main
from tests.helpers import login

USER_PASSWORD = "demo-user-secret-1"
ADMIN_PASSWORD = "demo-admin-secret-1"


@pytest.fixture
def demo_settings(monkeypatch):
    """Valid DEMO_ settings. A test changes one with monkeypatch."""
    monkeypatch.setenv("DEMO_USER_PASSWORD", USER_PASSWORD)
    monkeypatch.setenv("DEMO_ADMIN_PASSWORD", ADMIN_PASSWORD)


@pytest.mark.parametrize(
    ("email", "password", "role"),
    [
        ("demo.user@example.com", USER_PASSWORD, "user"),
        ("demo.admin@example.com", ADMIN_PASSWORD, "admin"),
    ],
)
def test_seed_demo_creates_demo_accounts(client, demo_settings, email, password, role):
    main()

    response = login(client, email=email, password=password)
    assert response.status_code == 200, response.json()
    assert response.json()["user"]["role"] == role
