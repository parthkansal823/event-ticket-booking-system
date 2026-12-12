from app.database import SessionLocal
from app.models import Event
from app.repositories import events
from tests.helpers import save_event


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
