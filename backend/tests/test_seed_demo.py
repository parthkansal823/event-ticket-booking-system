from collections import Counter
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.database import SessionLocal
from app.models import Event
from app.seed_demo import main
from tests.helpers import login

USER_PASSWORD = "demo-user-secret-1"
ADMIN_PASSWORD = "demo-admin-secret-1"


def demo_events() -> list[Event]:
    with SessionLocal() as db:
        return list(db.scalars(select(Event).where(Event.code.startswith("DEMO-"))))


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


def test_seed_demo_creates_upcoming_events_in_every_category(client, demo_settings):
    main()

    events = demo_events()
    counts = Counter(event.category for event in events)
    assert set(counts) == {"concert", "conference", "sports", "theatre", "other"}, counts
    assert all(6 <= count <= 8 for count in counts.values()), counts
    now = datetime.now(UTC)
    outside = [
        event.code
        for event in events
        if not now + timedelta(days=6) < event.starts_at < now + timedelta(days=91)
    ]
    assert outside == []


def test_seed_demo_includes_sold_out_events(client, demo_settings):
    main()

    sold_out = [event.code for event in demo_events() if event.seats_available == 0]
    assert len(sold_out) == 2, sold_out
