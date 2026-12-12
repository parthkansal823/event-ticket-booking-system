from tests.helpers import MY_BOOKINGS_URL, auth_header, save_booking, save_event, token_for_role

OTHER = "someone.else@example.com"


def test_my_bookings_returns_only_own_bookings(client):
    event_id = save_event()
    token = token_for_role(client, "user")
    token_for_role(client, "user", email=OTHER)
    mine = save_booking(event_id)
    save_booking(event_id, email=OTHER)

    response = client.get(MY_BOOKINGS_URL, headers=auth_header(token))

    assert response.status_code == 200, response.json()
    assert [booking["id"] for booking in response.json()["items"]] == [mine]


def test_my_bookings_includes_cancelled_bookings(client):
    event_id = save_event()
    token = token_for_role(client, "user")
    save_booking(event_id, status="confirmed")
    save_booking(event_id, status="cancelled")

    response = client.get(MY_BOOKINGS_URL, headers=auth_header(token))

    assert response.status_code == 200, response.json()
    statuses = sorted(booking["status"] for booking in response.json()["items"])
    assert statuses == ["cancelled", "confirmed"]
