from tests.helpers import EVENTS_URL, auth_header, save_event, token_for_role

SEARCH_URL = f"{EVENTS_URL}/search"


def search(client, **filters) -> dict:
    """Search as a user and return the page. Checks the request worked."""
    token = token_for_role(client, "user")
    response = client.get(SEARCH_URL, params=filters, headers=auth_header(token))
    assert response.status_code == 200, response.json()
    return response.json()


def codes(page: dict) -> list[str]:
    return [event["code"] for event in page["items"]]


def test_search_by_part_of_name(client):
    save_event(code="ROCK-01", name="Rock Night")
    save_event(code="JAZZ-01", name="Jazz Evening")

    page = search(client, name="ck NI")

    assert codes(page) == ["ROCK-01"]
    assert page["total"] == 1


def test_search_by_part_of_venue(client):
    save_event(code="ROCK-01", venue="City Arena")
    save_event(code="JAZZ-01", venue="Town Hall")

    page = search(client, venue="WN h")

    assert codes(page) == ["JAZZ-01"]
    assert page["total"] == 1
