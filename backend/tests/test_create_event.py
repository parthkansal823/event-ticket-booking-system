from tests.helpers import EVENTS_URL, auth_header, event_details, token_for_role


def test_admin_creates_event(client):
    token = token_for_role(client, "admin")
    details = event_details()

    response = client.post(EVENTS_URL, json=details, headers=auth_header(token))

    assert response.status_code == 201
    body = response.json()
    assert isinstance(body.pop("id"), int)
    assert body == details
