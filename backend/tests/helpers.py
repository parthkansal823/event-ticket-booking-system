from datetime import UTC, datetime, timedelta
from decimal import Decimal
from http.cookies import Morsel, SimpleCookie

from sqlalchemy import func, select, update

from app.database import SessionLocal
from app.models import Booking, Event, User
from app.services import auth

REGISTER_URL = "/api/auth/register"
LOGIN_URL = "/api/auth/login"
REFRESH_URL = "/api/auth/refresh"
LOGOUT_URL = "/api/auth/logout"
EVENTS_URL = "/api/events"
MY_BOOKINGS_URL = "/api/bookings/me"
SEARCH_URL = f"{EVENTS_URL}/search"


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


def refresh_cookie(response) -> Morsel:
    """The refresh cookie the response sets, with its attributes."""
    header = response.headers.get("set-cookie")
    assert header is not None, dict(response.headers)
    cookies = SimpleCookie()
    cookies.load(header)
    assert "refresh_token" in cookies, header
    return cookies["refresh_token"]


def auth_header(token: str) -> dict[str, str]:
    """The header that sends an access token."""
    return {"Authorization": f"Bearer {token}"}


def root_token(client) -> str:
    """Create root and return its access token from a real login."""
    with SessionLocal() as db:
        auth.create_root(db, name="Root", email="root@example.com", password="root-secret-123")
    response = login(client, email="root@example.com", password="root-secret-123")
    assert response.status_code == 200
    return response.json()["access_token"]


def token_for_role(client, role: str, email: str | None = None) -> str:
    """Register account() with the given role and return its access token. Pass an email
    to make a second person, such as someone whose booking another user tries to cancel.

    The role is set in the database, because tests use this before or apart from the
    endpoint that changes roles.
    """
    changes = {"email": email} if email else {}
    registered = register(client, **changes)
    assert registered.status_code == 201, registered.json()
    if role != "user":
        with SessionLocal() as db:
            person = User.email == account(**changes)["email"]
            db.execute(update(User).where(person).values(role=role))
            db.commit()
    response = login(client, **changes)
    assert response.status_code == 200, response.json()
    assert response.json()["user"]["role"] == role
    return response.json()["access_token"]


def event_details(**changes) -> dict:
    """A valid create event request, starting in 30 days. Pass a field to change or add it."""
    starts_at = (datetime.now(UTC) + timedelta(days=30)).replace(microsecond=0)
    return {
        "code": "ROCK-01",
        "name": "Rock Night",
        "venue": "City Arena",
        "category": "concert",
        "starts_at": starts_at.isoformat().replace("+00:00", "Z"),
        "price": "4500.00",
        "seats_available": 120,
    } | changes


def event_count() -> int:
    """How many events are saved, read from the database."""
    with SessionLocal() as db:
        return db.scalar(select(func.count()).select_from(Event))


def save_event(code: str = "ROCK-01", starts_at: datetime | None = None, **changes) -> int:
    """Save an event straight to the database and return its id. It starts in 30 days unless
    starts_at is given. Pass other fields, such as name or price, to change them.

    The API refuses a start in the past, so this is how a test gets an event that has started.
    It also lets a test that has no admin token have an event.
    """
    details = event_details(code=code, **changes)
    details["price"] = Decimal(details["price"])
    details["starts_at"] = starts_at or datetime.fromisoformat(details["starts_at"])
    event = Event(**details)
    with SessionLocal() as db:
        db.add(event)
        db.commit()
        return event.id


def saved_event(event_id: int) -> Event:
    """Read an event from the database, to check what a request saved or left alone."""
    with SessionLocal() as db:
        return db.get(Event, event_id)


def save_booking(
    event_id: int,
    email: str = "ananya@example.com",
    tickets: int = 1,
    status: str = "confirmed",
    booked_at: datetime | None = None,
) -> int:
    """Save a booking straight to the database for a registered person, and return its id.

    Lets a test choose the booking time and status, which the API sets by itself. Seats are not
    changed, because tests of the booking endpoint check those.
    """
    with SessionLocal() as db:
        user_id = db.scalar(select(User.id).where(User.email == email))
        assert user_id is not None, f"register {email} first"
        event = db.get(Event, event_id)
        booking = Booking(
            user_id=user_id,
            event=event,
            tickets=tickets,
            total_price=event.price * tickets,
            status=status,
        )
        if booked_at is not None:
            booking.booked_at = booked_at
        db.add(booking)
        db.commit()
        return booking.id


def get_pages(client, url, *params: dict) -> list[dict]:
    """Get one page for each set of params, as one user. Checks each request worked."""
    token = token_for_role(client, "user")
    pages = []
    for page_params in params:
        response = client.get(url, params=page_params, headers=auth_header(token))
        assert response.status_code == 200, response.json()
        pages.append(response.json())
    return pages


def get_page(client, url, **params) -> dict:
    return get_pages(client, url, params)[0]


def codes(page: dict) -> list[str]:
    return [event["code"] for event in page["items"]]


def store_even_ids_last() -> None:
    """PostgreSQL writes an updated row as a new row at the end of the table. Rewriting the
    even IDs stores them after the odd ones, so a test of ID order cannot pass by storage order.
    """
    with SessionLocal() as db:
        db.execute(update(Event).where(Event.id % 2 == 0).values(name=Event.name))
        db.commit()
