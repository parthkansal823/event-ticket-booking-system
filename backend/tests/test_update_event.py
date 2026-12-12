from datetime import UTC, datetime, timedelta

from tests.helpers import EVENTS_URL, auth_header, event_details, token_for_role


def test_admin_updates_event(client):
    token = token_for_role(client, "admin")
    created = client.post(EVENTS_URL, json=event_details(), headers=auth_header(token))
    assert created.status_code == 201
    event_id = created.json()["id"]
    starts_at = (datetime.now(UTC) + timedelta(days=60)).replace(microsecond=0)
    changes = {
        "code": "JAZZ-01",
        "name": "Jazz Evening",
        "venue": "Town Hall",
        "category": "theatre",
        "starts_at": starts_at.isoformat().replace("+00:00", "Z"),
        "price": "1200.50",
    }

    response = client.put(f"{EVENTS_URL}/{event_id}", json=changes, headers=auth_header(token))

    assert response.status_code == 200
    assert response.json() == changes | {"id": event_id, "seats_available": 120}
    listed = client.get(EVENTS_URL, headers=auth_header(token)).json()["items"]
    assert listed == [response.json()]
