import pytest
from sqlalchemy.exc import IntegrityError

from app.database import SessionLocal
from app.repositories import users
from app.seed import main
from tests.helpers import login, register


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
    assert (
        login(client, email="other-root@example.com", password="root-secret-123").status_code == 401
    )


@pytest.mark.parametrize("value", [None, ""], ids=["missing", "empty"])
@pytest.mark.parametrize("name", ["ROOT_NAME", "ROOT_EMAIL", "ROOT_PASSWORD"])
def test_seed_fails_when_a_setting_is_missing(client, root_settings, monkeypatch, name, value):
    if value is None:
        monkeypatch.delenv(name)
    else:
        monkeypatch.setenv(name, value)

    with pytest.raises(SystemExit, match=name):
        main()

    with SessionLocal() as db:
        assert not users.root_exists(db)


@pytest.mark.parametrize(
    ("name", "value"),
    [
        pytest.param("ROOT_NAME", "   ", id="blank_name"),
        pytest.param("ROOT_NAME", "a" * 101, id="name_over_100_characters"),
        pytest.param("ROOT_EMAIL", "not-an-email", id="invalid_email"),
        pytest.param("ROOT_PASSWORD", "short12", id="password_of_7_characters"),
        pytest.param("ROOT_PASSWORD", "a" * 73, id="password_over_72_bytes"),
    ],
)
def test_seed_rejects_invalid_settings(client, root_settings, monkeypatch, name, value):
    monkeypatch.setenv(name, value)

    with pytest.raises(SystemExit, match=name) as error:
        main()

    assert value not in str(error.value)
    with SessionLocal() as db:
        assert not users.root_exists(db)


def test_seed_saves_email_in_lowercase(client, root_settings, monkeypatch):
    monkeypatch.setenv("ROOT_EMAIL", "Root@Example.com")

    main()

    response = login(client, email="root@example.com", password="root-secret-123")
    assert response.status_code == 200
    assert response.json()["user"]["email"] == "root@example.com"


def test_seed_fails_when_email_belongs_to_a_user(client, root_settings):
    assert register(client, email="root@example.com").status_code == 201

    with pytest.raises(SystemExit, match="ROOT_EMAIL"):
        main()

    response = login(client, email="root@example.com")
    assert response.json()["user"]["role"] == "user"
    with SessionLocal() as db:
        assert not users.root_exists(db)


def test_database_rejects_second_root(client):
    with SessionLocal() as db:
        users.add_user(db, name="Root", email="root@example.com", password_hash="x", role="root")
        db.commit()
        assert users.root_exists(db)

        with pytest.raises(IntegrityError, match="uq_users_one_root"):
            users.add_user(
                db, name="Other", email="other@example.com", password_hash="x", role="root"
            )
