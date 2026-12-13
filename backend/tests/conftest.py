import os
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from dotenv import load_dotenv
from fastapi.testclient import TestClient
from sqlalchemy import inspect, make_url, text
from sqlalchemy.orm import sessionmaker

BACKEND = Path(__file__).parents[1]

load_dotenv(BACKEND / ".env")

TEST_DATABASE_URL = os.environ["TEST_DATABASE_URL"]
if make_url(TEST_DATABASE_URL).database != "tickets_test":
    pytest.exit("TEST_DATABASE_URL must point to tickets_test, because tests empty every table.", 1)

# Must run before any test imports the app, so that the app never connects to the dev database.
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
# A fixed secret, so tests never depend on or reveal the real one in .env.
os.environ["JWT_SECRET"] = "test-only-secret-that-is-at-least-32-characters-long"
# A fixed frontend address, so the CORS tests never depend on .env.
os.environ["FRONTEND_ORIGIN"] = "http://localhost:5173"
# The test client talks HTTP, and httpx never sends a Secure cookie back over HTTP.
os.environ["COOKIE_SECURE"] = "false"

# Cost 4 instead of 12 makes each hash about 2 ms instead of 250 ms. Set before any test
# imports the app, so the dummy hash for unknown emails gets the same cost. The app's own
# cost is checked in a fresh process by test_app_hashes_passwords_with_12_rounds.
import app.limits

app.limits.BCRYPT_ROUNDS = 4

from app.database import make_engine

test_engine = make_engine(TEST_DATABASE_URL)
TestSessionLocal = sessionmaker(test_engine)


def get_test_db():
    with TestSessionLocal() as session:
        yield session


@pytest.fixture
def database_engine():
    """The engine behind every request's session in the tests."""
    return test_engine


@pytest.fixture(scope="session")
def api():
    from app.database import get_db
    from app.main import app

    app.dependency_overrides[get_db] = get_test_db
    yield app
    app.dependency_overrides.clear()


@pytest.fixture(scope="session")
def migrated_database():
    command.upgrade(Config(BACKEND / "alembic.ini"), "head")


@pytest.fixture
def clean_database(migrated_database):
    tables = [name for name in inspect(test_engine).get_table_names() if name != "alembic_version"]
    with test_engine.begin() as connection:
        connection.execute(text(f"TRUNCATE {', '.join(tables)} RESTART IDENTITY CASCADE"))


@pytest.fixture
def client(api, clean_database):
    return TestClient(api)


@pytest.fixture
def database_in_kolkata(api, monkeypatch):
    """The API's database sessions use Asia/Kolkata instead of the server's UTC."""
    from app.database import get_db

    engine = make_engine(TEST_DATABASE_URL, connect_args={"options": "-c timezone=Asia/Kolkata"})
    with engine.connect() as connection:
        assert connection.scalar(text("SHOW TimeZone")) == "Asia/Kolkata"
    kolkata_session = sessionmaker(engine)

    def get_db_in_kolkata():
        with kolkata_session() as session:
            yield session

    monkeypatch.setitem(api.dependency_overrides, get_db, get_db_in_kolkata)
    yield
    engine.dispose()


@pytest.fixture(params=["/api/events", "/api/events/search"], ids=["list", "search"])
def url(request) -> str:
    """For rules that hold for the event list and for search: the test runs once for each."""
    return request.param
