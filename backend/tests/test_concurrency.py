import threading
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.database import SessionLocal
from app.models import Booking, Event
from app.repositories import bookings, events
from tests.helpers import EVENTS_URL, auth_header, save_event, saved_event, token_for_role


def test_lock_reads_fresh_seats_when_event_already_loaded(clean_database):
    event_id = save_event(seats_available=10)
    with SessionLocal() as db:
        # Kept in a variable: the session holds objects weakly, and would forget an unused one.
        loaded = db.get(Event, event_id)
        assert loaded.seats_available == 10
        with SessionLocal() as other:
            other.get(Event, event_id).seats_available = 3
            other.commit()

        event = events.get_event_for_update(db, event_id)

        assert event.seats_available == 3


def slow_down_saving_bookings(monkeypatch) -> None:
    """Make each booking wait after its seat check, before it is saved. Without the lock, every
    request would then check the seats before any of them saves, so a race always shows."""
    real_add_booking = bookings.add_booking

    def slow_add_booking(*args):
        time.sleep(0.2)
        return real_add_booking(*args)

    monkeypatch.setattr(bookings, "add_booking", slow_add_booking)


def run_together(api, requests: list) -> list:
    """Send every request at the same moment, each from its own thread and test client."""
    start = threading.Barrier(len(requests))

    def send(request):
        client = TestClient(api)
        start.wait()
        return request(client)

    with ThreadPoolExecutor(len(requests)) as pool:
        # A deadlock fails the test after 30 s instead of hanging it.
        return list(pool.map(send, requests, timeout=30))


def booking_for(event_id: int, token: str):
    def book(client):
        url = f"{EVENTS_URL}/{event_id}/book"
        return client.post(url, json={"tickets": 1}, headers=auth_header(token))

    return book


def stored_tickets(event_id: int) -> tuple[int, int]:
    """How many bookings the event has, and how many tickets they hold in all."""
    with SessionLocal() as db:
        query = select(func.count(), func.coalesce(func.sum(Booking.tickets), 0))
        return tuple(db.execute(query.where(Booking.event_id == event_id)).one())


def test_simultaneous_bookings_do_not_oversell(api, clean_database, monkeypatch):
    event_id = save_event(seats_available=5)
    setup = TestClient(api)
    tokens = [token_for_role(setup, "user", email=f"fan{n}@example.com") for n in range(10)]
    slow_down_saving_bookings(monkeypatch)

    responses = run_together(api, [booking_for(event_id, token) for token in tokens])

    assert Counter(response.status_code for response in responses) == {201: 5, 409: 5}
    refused = {
        response.json()["error"]["code"] for response in responses if response.status_code == 409
    }
    assert refused == {"NOT_ENOUGH_SEATS"}
    assert saved_event(event_id).seats_available == 0
    assert stored_tickets(event_id) == (5, 5)


def test_simultaneous_booking_and_add_seats_keep_both(api, clean_database, monkeypatch):
    event_id = save_event(seats_available=5)
    setup = TestClient(api)
    tokens = [token_for_role(setup, "user", email=f"fan{n}@example.com") for n in range(5)]
    admin = token_for_role(setup, "admin", email="admin@example.com")
    slow_down_saving_bookings(monkeypatch)

    def add_ten_seats(client):
        # Sent while the first booking holds the row and waits, so the add always meets a
        # booking in progress. Without its lock it would read an old seat count.
        time.sleep(0.1)
        url = f"{EVENTS_URL}/{event_id}/add-seats"
        return client.post(url, json={"seats": 10}, headers=auth_header(admin))

    responses = run_together(
        api, [booking_for(event_id, token) for token in tokens] + [add_ten_seats]
    )

    assert [response.status_code for response in responses] == [201] * 5 + [200]
    assert saved_event(event_id).seats_available == 10
    assert stored_tickets(event_id) == (5, 5)


def test_simultaneous_booking_and_add_seats_keep_the_limit(api, clean_database, monkeypatch):
    # 99990 seats and no bookings. After a booking of 10: 99980 seats + 10 tickets = 99990,
    # so 11 more would make 100001.
    event_id = save_event(seats_available=99990)
    setup = TestClient(api)
    user = token_for_role(setup, "user")
    admin = token_for_role(setup, "admin", email="admin@example.com")
    slow_down_saving_bookings(monkeypatch)

    def book_ten(client):
        url = f"{EVENTS_URL}/{event_id}/book"
        return client.post(url, json={"tickets": 10}, headers=auth_header(user))

    def add_eleven_seats(client):
        # Sent while the booking holds the row and waits, so the booked tickets are only
        # visible to a count made after the lock.
        time.sleep(0.1)
        url = f"{EVENTS_URL}/{event_id}/add-seats"
        return client.post(url, json={"seats": 11}, headers=auth_header(admin))

    booked, added = run_together(api, [book_ten, add_eleven_seats])

    assert booked.status_code == 201, booked.json()
    assert added.status_code == 409, added.json()
    assert added.json()["error"]["code"] == "SEATS_LIMIT_EXCEEDED"
    assert saved_event(event_id).seats_available == 99980


def test_simultaneous_cancels_return_seats_once(api, clean_database, monkeypatch):
    event_id = save_event(seats_available=10)
    setup = TestClient(api)
    token = token_for_role(setup, "user")
    booked = setup.post(
        f"{EVENTS_URL}/{event_id}/book", json={"tickets": 2}, headers=auth_header(token)
    )
    assert booked.status_code == 201, booked.json()
    assert saved_event(event_id).seats_available == 8

    # Each cancel waits after finding the booking, before locking the event, so both find it
    # confirmed. Only the re-read after the lock shows the second one that the first is done.
    real_find = bookings.find_user_booking

    def slow_find(*args):
        booking = real_find(*args)
        time.sleep(0.2)
        return booking

    monkeypatch.setattr(bookings, "find_user_booking", slow_find)

    def cancel(client):
        url = f"/api/bookings/{booked.json()['id']}/cancel"
        return client.post(url, headers=auth_header(token))

    responses = run_together(api, [cancel, cancel])

    assert sorted(response.status_code for response in responses) == [200, 409]
    refused = [
        response.json()["error"]["code"] for response in responses if response.status_code == 409
    ]
    assert refused == ["ALREADY_CANCELLED"]
    assert saved_event(event_id).seats_available == 10
