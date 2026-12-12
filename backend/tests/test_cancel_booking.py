from tests.helpers import EVENTS_URL, auth_header, save_event, saved_event, token_for_role


def book(client, token: str, event_id: int, tickets: int = 2) -> int:
    """Book through the API, so the seats go down as they really do. Returns the booking ID."""
    response = client.post(
        f"{EVENTS_URL}/{event_id}/book", json={"tickets": tickets}, headers=auth_header(token)
    )
    assert response.status_code == 201, response.json()
    return response.json()["id"]


def cancel_url(booking_id: int) -> str:
    return f"/api/bookings/{booking_id}/cancel"


def test_owner_cancels_booking(client):
    token = token_for_role(client, "user")
    booking_id = book(client, token, save_event())

    response = client.post(cancel_url(booking_id), headers=auth_header(token))

    assert response.status_code == 200, response.json()
    assert (response.json()["id"], response.json()["status"]) == (booking_id, "cancelled")


def test_cancel_returns_seats(client):
    event_id = save_event(seats_available=10)
    token = token_for_role(client, "user")
    booking_id = book(client, token, event_id, tickets=3)
    assert saved_event(event_id).seats_available == 7

    response = client.post(cancel_url(booking_id), headers=auth_header(token))

    assert response.status_code == 200, response.json()
    assert saved_event(event_id).seats_available == 10
