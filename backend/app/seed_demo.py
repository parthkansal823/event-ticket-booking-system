"""Fill a database with demo data: upcoming events, a demo user and a demo admin.

Separate from the root seed (app/seed.py). Run from backend/ with:
uv run --env-file .env python -m app.seed_demo
"""

from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from typing import NamedTuple

from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.config import read_setting
from app.database import SessionLocal
from app.errors import EmailAlreadyRegistered, EventCodeTaken
from app.models import Event, User
from app.schemas import BookingRequest, EventCreateRequest, RegisterRequest
from app.services import auth, bookings, events, users
from app.vocab import Role

# India has no daylight saving, so a fixed offset is exact and needs no time-zone database.
INDIA = timezone(timedelta(hours=5, minutes=30))
STARTS_AT = time(19, 0)


class DemoEvent(NamedTuple):
    code: str
    name: str
    venue: str
    category: str
    days_ahead: int  # Counted from the day of the run, so the events are upcoming.
    price: str
    seats: int


# Made-up names and places. 7 to 90 days ahead keeps the dashboard full for weeks.
# Two have 0 seats, so the sold-out look can be seen.
EVENTS = [
    DemoEvent("DEMO-CONCERT-01", "Monsoon Melodies Night", "Riverside Arena, Pune", "concert", 12, "1499.00", 800),
    DemoEvent("DEMO-CONCERT-02", "Indie Rock Evening", "Blue Door Club, Bengaluru", "concert", 19, "899.00", 250),
    DemoEvent("DEMO-CONCERT-03", "Classical Sitar Recital", "Heritage Hall, Varanasi", "concert", 26, "699.00", 300),
    DemoEvent("DEMO-CONCERT-04", "Jazz by the Bay", "Seaside Amphitheatre, Mumbai", "concert", 33, "1999.00", 0),
    DemoEvent("DEMO-CONCERT-05", "Sufi Night", "Old Fort Lawns, Delhi", "concert", 45, "1199.00", 1000),
    DemoEvent("DEMO-CONCERT-06", "Retro Film Songs Live", "City Grounds, Jaipur", "concert", 60, "999.00", 1500),
    DemoEvent("DEMO-CONCERT-07", "Electronic Beats Festival", "Lakeside Grounds, Hyderabad", "concert", 84, "2499.00", 3000),
    DemoEvent("DEMO-CONFERENCE-01", "Cloud Native Summit", "Convention Centre, Bengaluru", "conference", 9, "4999.00", 500),
    DemoEvent("DEMO-CONFERENCE-02", "Fintech Forum", "Business Hub, Mumbai", "conference", 17, "3499.00", 400),
    DemoEvent("DEMO-CONFERENCE-03", "Data Science Day", "Tech Park Auditorium, Hyderabad", "conference", 24, "2999.00", 350),
    DemoEvent("DEMO-CONFERENCE-04", "Startup Founders Meetup", "Innovation Centre, Pune", "conference", 31, "999.00", 200),
    DemoEvent("DEMO-CONFERENCE-05", "Healthcare AI Symposium", "Medical College Hall, Chennai", "conference", 47, "3999.00", 300),
    DemoEvent("DEMO-CONFERENCE-06", "Design Systems Conference", "Creative Campus, Gurugram", "conference", 66, "2499.00", 250),
    DemoEvent("DEMO-CONFERENCE-07", "Open Source Day", "University Hall, Kochi", "conference", 88, "499.00", 600),
    DemoEvent("DEMO-SPORTS-01", "City Marathon", "Sea Face Road, Mumbai", "sports", 8, "799.00", 5000),
    DemoEvent("DEMO-SPORTS-02", "T20 Club Final", "Northside Cricket Ground, Kanpur", "sports", 15, "599.00", 8000),
    DemoEvent("DEMO-SPORTS-03", "Kabaddi League Night", "Indoor Stadium, Patna", "sports", 22, "399.00", 2000),
    DemoEvent("DEMO-SPORTS-04", "Football Derby", "Eastern Football Ground, Kolkata", "sports", 36, "499.00", 10000),
    DemoEvent("DEMO-SPORTS-05", "Badminton Open Finals", "Sports Complex, Lucknow", "sports", 50, "699.00", 1200),
    DemoEvent("DEMO-SPORTS-06", "Chess Rapid Championship", "Community Hall, Chennai", "sports", 71, "199.00", 150),
    DemoEvent("DEMO-SPORTS-07", "Cycling Hill Climb", "Ridge Road, Shimla", "sports", 90, "299.00", 400),
    DemoEvent("DEMO-THEATRE-01", "The Comedy of Errors", "Little Stage Theatre, Mumbai", "theatre", 10, "599.00", 180),
    DemoEvent("DEMO-THEATRE-02", "Letters from Lucknow", "Rang Bhavan, Lucknow", "theatre", 18, "450.00", 250),
    DemoEvent("DEMO-THEATRE-03", "The Last Train to the Hills", "Hill Town Theatre, Shimla", "theatre", 27, "499.00", 220),
    DemoEvent("DEMO-THEATRE-04", "Hamlet in Hindi", "National Stage, Delhi", "theatre", 38, "699.00", 350),
    DemoEvent("DEMO-THEATRE-05", "Open Air Shakespeare", "Open Air Theatre, Bengaluru", "theatre", 52, "399.00", 400),
    DemoEvent("DEMO-THEATRE-06", "Stand-up Comedy Night", "Laugh Lounge, Gurugram", "theatre", 63, "799.00", 200),
    DemoEvent("DEMO-THEATRE-07", "Kathakali Evening", "Cultural Centre, Thiruvananthapuram", "theatre", 80, "450.00", 300),
    DemoEvent("DEMO-OTHER-01", "Food Truck Festival", "Riverfront, Ahmedabad", "other", 11, "199.00", 3000),
    DemoEvent("DEMO-OTHER-02", "Heritage Photo Walk", "Old City, Hyderabad", "other", 20, "299.00", 40),
    DemoEvent("DEMO-OTHER-03", "Pottery Workshop", "Craft Studio, Goa", "other", 29, "1299.00", 0),
    DemoEvent("DEMO-OTHER-04", "Book Fair", "Exhibition Grounds, Kolkata", "other", 40, "99.00", 5000),
    DemoEvent("DEMO-OTHER-05", "Kite Festival", "Riverside Grounds, Ahmedabad", "other", 55, "149.00", 2000),
    DemoEvent("DEMO-OTHER-06", "Yoga Retreat Day", "Riverside Ashram, Rishikesh", "other", 74, "999.00", 100),
    DemoEvent("DEMO-OTHER-07", "Star Gazing Night", "Desert Camp, Jaisalmer", "other", 86, "1499.00", 60),
]  # fmt: skip


class DemoAccount(NamedTuple):
    name: str
    email: str
    password_setting: str  # The environment variable that holds the password.
    role: Role


DEMO_USER = DemoAccount("Demo User", "demo.user@example.com", "DEMO_USER_PASSWORD", Role.USER)
DEMO_ADMIN = DemoAccount("Demo Admin", "demo.admin@example.com", "DEMO_ADMIN_PASSWORD", Role.ADMIN)


# Booked for the demo user, so My Bookings has something to show. The last one is cancelled.
DEMO_BOOKINGS = [("DEMO-CONCERT-01", 2), ("DEMO-CONFERENCE-01", 1), ("DEMO-SPORTS-04", 4)]


def read_password(account: DemoAccount) -> str:
    """The account's password from its setting, checked with the register rules. Stops the
    script if it is missing or broken. The message names the setting but never the value."""
    password = read_setting(account.password_setting)
    try:
        RegisterRequest(name=account.name, email=account.email, password=password)
    except ValidationError as error:
        reasons = "; ".join(problem["msg"] for problem in error.errors())
        raise SystemExit(f"{account.password_setting}: {reasons}") from None
    return password


def starts_at(today: date, days_ahead: int) -> datetime:
    return datetime.combine(today + timedelta(days=days_ahead), STARTS_AT, tzinfo=INDIA)


def add_account(db: Session, account: DemoAccount, password: str) -> User | None:
    """Create the account, or return None if the email is taken. An existing account is never
    changed: no new role and no new password, as the root seed does."""
    try:
        user = auth.register(db, name=account.name, email=account.email, password=password)
    except EmailAlreadyRegistered:
        db.rollback()
        print(f"{account.email} already exists. Left unchanged.")
        return None
    if account.role == Role.ADMIN:
        users.change_role(db, user.id, Role.ADMIN)
    return user


def add_events(db: Session) -> dict[str, Event]:
    """Add the events whose code is not taken yet, and return them by code. Existing events,
    which may have bookings, keep their dates."""
    today = datetime.now(INDIA).date()
    created = {}
    for event in EVENTS:
        details = EventCreateRequest(
            code=event.code,
            name=event.name,
            venue=event.venue,
            category=event.category,
            starts_at=starts_at(today, event.days_ahead),
            price=Decimal(event.price),
            seats_available=event.seats,
        )
        try:
            created[event.code] = events.create_event(db, details)
        except EventCodeTaken:
            db.rollback()
    print(f"{len(created)} demo events added, {len(EVENTS) - len(created)} already there.")
    return created


def add_bookings(db: Session, user: User, created: dict[str, Event]) -> None:
    """Book and cancel through the services, so the seats agree with the bookings."""
    made = [
        bookings.book_event(db, user, created[code].id, BookingRequest(tickets=tickets))
        for code, tickets in DEMO_BOOKINGS
    ]
    bookings.cancel_booking(db, user, made[-1].id)


def main() -> None:
    # Both passwords are checked before anything is written.
    user_password = read_password(DEMO_USER)
    admin_password = read_password(DEMO_ADMIN)
    with SessionLocal() as db:
        user = add_account(db, DEMO_USER, user_password)
        add_account(db, DEMO_ADMIN, admin_password)
        created = add_events(db)
        # Only in the run that made the demo user, so its bookings are never doubled and an
        # account someone else registered with that email gets none.
        if user is not None:
            add_bookings(db, user, created)


if __name__ == "__main__":
    main()
