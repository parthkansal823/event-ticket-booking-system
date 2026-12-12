import pytest

from app.seed import main
from tests.helpers import login


@pytest.fixture
def root_settings(monkeypatch):
    """Valid ROOT_ settings. A test changes one with monkeypatch.setenv."""
    monkeypatch.setenv("ROOT_NAME", "Root")
    monkeypatch.setenv("ROOT_EMAIL", "root@example.com")
    monkeypatch.setenv("ROOT_PASSWORD", "root-secret-123")


def test_seed_creates_root_from_environment(client, root_settings):
    main()

    response = login(client, email="root@example.com", password="root-secret-123")
    assert response.status_code == 200
    user = response.json()["user"]
    assert isinstance(user.pop("id"), int)
    assert user == {"name": "Root", "email": "root@example.com", "role": "root"}


def test_seed_twice_changes_nothing(client, root_settings, monkeypatch):
    main()

    monkeypatch.setenv("ROOT_PASSWORD", "another-secret-456")
    main()

    assert login(client, email="root@example.com", password="root-secret-123").status_code == 200
    assert login(client, email="root@example.com", password="another-secret-456").status_code == 401


def test_seed_twice_with_another_email_changes_nothing(client, root_settings, monkeypatch):
    main()

    monkeypatch.setenv("ROOT_EMAIL", "other-root@example.com")
    main()

    assert login(client, email="root@example.com", password="root-secret-123").status_code == 200
    assert login(client, email="other-root@example.com", password="root-secret-123").status_code == 401
