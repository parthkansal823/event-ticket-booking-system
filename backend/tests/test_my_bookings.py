from datetime import UTC, datetime, timedelta

import pytest

from tests.helpers import (
    MY_BOOKINGS_URL,
    auth_header,
    event_details,
    root_token,
    save_booking,
    save_event,
    token_for_role,
)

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


def test_my_bookings_includes_event_details(client):
    details = event_details()
    event_id = save_event(starts_at=datetime.fromisoformat(details["starts_at"]))
    token = token_for_role(client, "user")
    save_booking(event_id)

    response = client.get(MY_BOOKINGS_URL, headers=auth_header(token))

    assert response.status_code == 200, response.json()
    assert response.json()["items"][0]["event"] == {
        "id": event_id,
        "code": details["code"],
        "name": details["name"],
        "venue": details["venue"],
        "starts_at": details["starts_at"],
    }


def test_my_bookings_is_newest_first(client):
    event_id = save_event()
    token = token_for_role(client, "user")
    now = datetime.now(UTC)
    middle = save_booking(event_id, booked_at=now - timedelta(hours=2))
    newest = save_booking(event_id, booked_at=now - timedelta(hours=1))
    oldest = save_booking(event_id, booked_at=now - timedelta(hours=3))

    response = client.get(MY_BOOKINGS_URL, headers=auth_header(token))

    assert response.status_code == 200, response.json()
    assert [booking["id"] for booking in response.json()["items"]] == [newest, middle, oldest]


def get_my_pages(client, token: str, *params: dict) -> list[dict]:
    """Get one page of My Bookings for each set of params. Checks each request worked."""
    pages = []
    for page_params in params:
        response = client.get(MY_BOOKINGS_URL, params=page_params, headers=auth_header(token))
        assert response.status_code == 200, response.json()
        pages.append(response.json())
    return pages


def ids(page: dict) -> list[int]:
    return [booking["id"] for booking in page["items"]]


def test_my_bookings_stay_newest_first_across_pages(client):
    event_id = save_event()
    token = token_for_role(client, "user")
    # Bookings made in one transaction share their booking time, so ties are real.
    same_time = datetime.now(UTC) - timedelta(hours=1)
    saved = [save_booking(event_id, booked_at=same_time) for _ in range(6)]

    pages = get_my_pages(client, token, *({"limit": 2, "offset": offset} for offset in (0, 2, 4)))

    assert [booking_id for page in pages for booking_id in ids(page)] == saved[::-1]


def test_my_bookings_second_page_has_only_own_bookings(client):
    event_id = save_event()
    token = token_for_role(client, "user")
    token_for_role(client, "user", email=OTHER)
    mine = []
    for _ in range(3):
        mine.append(save_booking(event_id))
        save_booking(event_id, email=OTHER)

    (second_page,) = get_my_pages(client, token, {"limit": 2, "offset": 2})

    assert ids(second_page) == mine[:1]


def test_my_bookings_total_counts_only_own_bookings(client):
    event_id = save_event()
    token = token_for_role(client, "user")
    token_for_role(client, "user", email=OTHER)
    for _ in range(2):
        save_booking(event_id)
    for _ in range(3):
        save_booking(event_id, email=OTHER)

    (page,) = get_my_pages(client, token, {})

    assert page["total"] == 2


def test_my_bookings_page_has_exactly_the_agreed_keys(client):
    token = token_for_role(client, "user")

    (page,) = get_my_pages(client, token, {})

    assert set(page) == {"items", "total", "limit", "offset"}


def test_my_bookings_uses_defaults_without_parameters(client):
    token = token_for_role(client, "user")

    (page,) = get_my_pages(client, token, {})

    assert (page["limit"], page["offset"]) == (20, 0)


def test_my_bookings_limit_sets_number_of_bookings(client):
    event_id = save_event()
    token = token_for_role(client, "user")
    for _ in range(3):
        save_booking(event_id)

    (page,) = get_my_pages(client, token, {"limit": 1})

    assert (len(page["items"]), page["limit"], page["total"]) == (1, 1, 3)


@pytest.mark.parametrize(
    "params",
    [
        *({"limit": limit} for limit in ["0", "-1", "101", "2.5", "abc", ""]),
        *({"offset": offset} for offset in ["-1", "2.5", "abc", ""]),
    ],
    ids=repr,
)
def test_my_bookings_rejects_invalid_limit_or_offset(client, params):
    token = token_for_role(client, "user")

    response = client.get(MY_BOOKINGS_URL, params=params, headers=auth_header(token))

    assert response.status_code == 422, response.json()
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_my_bookings_offset_equal_to_total_is_empty(client):
    event_id = save_event()
    token = token_for_role(client, "user")
    for _ in range(3):
        save_booking(event_id)

    (page,) = get_my_pages(client, token, {"offset": 3})

    assert (page["items"], page["total"], page["offset"]) == ([], 3, 3)


# The second offset is too large for PostgreSQL's bigint, which ends at 2**63 - 1.
@pytest.mark.parametrize("offset", [4, 2**63], ids=["past_total", "too_large_for_database"])
def test_my_bookings_offset_past_total_is_empty(client, offset):
    event_id = save_event()
    token = token_for_role(client, "user")
    for _ in range(3):
        save_booking(event_id)

    (page,) = get_my_pages(client, token, {"offset": offset})

    assert (page["items"], page["total"], page["offset"]) == ([], 3, offset)


def test_my_bookings_rejects_root(client):
    response = client.get(MY_BOOKINGS_URL, headers=auth_header(root_token(client)))

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"


def test_my_bookings_rejects_missing_token(client):
    # A user with a booking exists, but the request carries no token.
    token_for_role(client, "user")
    save_booking(save_event())

    response = client.get(MY_BOOKINGS_URL)

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"
