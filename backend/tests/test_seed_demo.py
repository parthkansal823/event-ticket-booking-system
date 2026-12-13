from collections import Counter
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import func, select

from app.database import SessionLocal
from app.models import Booking, Event, User
from app.seed_demo import EVENTS, main
from tests.helpers import login, register

USER_PASSWORD = "demo-user-secret-1"
ADMIN_PASSWORD = "demo-admin-secret-1"


def demo_events() -> list[Event]:
    with SessionLocal() as db:
        return list(db.scalars(select(Event).where(Event.code.startswith("DEMO-"))))


def everything() -> tuple[list, list, list]:
    """Every user, event and booking, to compare before and after a run."""
    with SessionLocal() as db:
        users = sorted((u.email, u.role, u.password_hash) for u in db.scalars(select(User)))
        events = sorted((e.code, e.starts_at, e.seats_available) for e in db.scalars(select(Event)))
        bookings = sorted(
            (b.user_id, b.event_id, b.tickets, b.status) for b in db.scalars(select(Booking))
        )
    return users, events, bookings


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


def test_seed_demo_books_for_the_demo_user(client, demo_settings):
    main()

    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == "demo.user@example.com"))
        bookings = list(db.scalars(select(Booking).where(Booking.user_id == user.id)))
        assert sorted(booking.status for booking in bookings) == [
            "cancelled",
            "confirmed",
            "confirmed",
        ]
        seats_in_seed = {event.code: event.seats for event in EVENTS}
        for booking in bookings:
            event = db.get(Event, booking.event_id)
            confirmed = db.scalar(
                select(func.coalesce(func.sum(Booking.tickets), 0)).where(
                    Booking.event_id == event.id, Booking.status == "confirmed"
                )
            )
            assert event.seats_available + confirmed == seats_in_seed[event.code], event.code


def test_seed_demo_twice_changes_nothing(client, demo_settings, monkeypatch):
    main()
    before = everything()
    assert all(before), "the first run should have saved users, events and bookings"

    monkeypatch.setenv("DEMO_USER_PASSWORD", "another-user-secret-2")
    monkeypatch.setenv("DEMO_ADMIN_PASSWORD", "another-admin-secret-2")
    main()

    assert everything() == before


def test_seed_demo_leaves_an_existing_account_alone(client, demo_settings):
    email = "demo.admin@example.com"
    assert register(client, email=email, password="own-password-123").status_code == 201

    main()

    response = login(client, email=email, password="own-password-123")
    assert response.status_code == 200, response.json()
    assert response.json()["user"]["role"] == "user"
    assert login(client, email=email, password=ADMIN_PASSWORD).status_code == 401


@pytest.mark.parametrize(
    ("setting", "value"),
    [
        pytest.param("DEMO_USER_PASSWORD", None, id="user_missing"),
        pytest.param("DEMO_ADMIN_PASSWORD", None, id="admin_missing"),
        pytest.param("DEMO_USER_PASSWORD", "", id="user_empty"),
        pytest.param("DEMO_ADMIN_PASSWORD", "short7!", id="admin_too_short"),
    ],
)
def test_seed_demo_rejects_missing_or_weak_password(
    client, demo_settings, monkeypatch, setting, value
):
    if value is None:
        monkeypatch.delenv(setting)
    else:
        monkeypatch.setenv(setting, value)

    with pytest.raises(SystemExit) as stopped:
        main()

    message = str(stopped.value)
    assert setting in message
    if value:
        assert value not in message
    assert everything() == ([], [], [])
