from tests.helpers import EVENTS_URL, auth_header, save_event, saved_event, token_for_role


def test_admin_deletes_event_without_bookings(client):
    event_id = save_event()
    token = token_for_role(client, "admin")

    response = client.delete(f"{EVENTS_URL}/{event_id}", headers=auth_header(token))

    assert response.status_code == 204
    assert response.content == b""
    assert saved_event(event_id) is None
