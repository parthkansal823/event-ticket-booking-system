from datetime import UTC, datetime, timedelta

import pytest

from tests.helpers import EVENTS_URL, auth_header, save_event, token_for_role

SEARCH_URL = f"{EVENTS_URL}/search"


@pytest.fixture(params=[EVENTS_URL, SEARCH_URL], ids=["list", "search"])
def url(request) -> str:
    """Every page rule holds for the list and for search."""
    return request.param


def get_page(client, url, **params) -> dict:
    """Get a page as a user. Checks the request worked."""
    token = token_for_role(client, "user")
    response = client.get(url, params=params, headers=auth_header(token))
    assert response.status_code == 200, response.json()
    return response.json()


def save_events(count: int) -> list[str]:
    """Save upcoming events one hour apart, and return their codes, soonest first."""
    start = datetime.now(UTC) + timedelta(days=1)
    codes = [f"EV-{number:02}" for number in range(1, count + 1)]
    for hours, code in enumerate(codes):
        save_event(code=code, starts_at=start + timedelta(hours=hours))
    return codes


def codes(page: dict) -> list[str]:
    return [event["code"] for event in page["items"]]


def test_page_has_exactly_the_agreed_keys(client, url):
    save_events(1)

    page = get_page(client, url)

    assert set(page) == {"items", "total", "limit", "offset"}


def test_page_uses_defaults_without_parameters(client, url):
    page = get_page(client, url)

    assert (page["limit"], page["offset"]) == (20, 0)


def test_default_page_is_first_20_events(client, url):
    saved = save_events(25)

    page = get_page(client, url)

    assert codes(page) == saved[:20]
    assert page["total"] == 25


def test_last_page_returns_remaining_events(client, url):
    saved = save_events(25)

    page = get_page(client, url, limit=20, offset=20)

    assert codes(page) == saved[20:]
    assert (page["total"], page["limit"], page["offset"]) == (25, 20, 20)


def test_limit_of_1_returns_one_event(client, url):
    saved = save_events(2)

    page = get_page(client, url, limit=1)

    assert codes(page) == saved[:1]
    assert (page["total"], page["limit"]) == (2, 1)


def test_limit_of_100_is_accepted(client, url):
    page = get_page(client, url, limit=100)

    assert page["limit"] == 100


@pytest.mark.parametrize("limit", ["0", "-1", "101", "2.5", "abc", ""])
def test_page_rejects_invalid_limit(client, url, limit):
    token = token_for_role(client, "user")

    response = client.get(url, params={"limit": limit}, headers=auth_header(token))

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


@pytest.mark.parametrize("offset", ["-1", "2.5", "abc", ""])
def test_page_rejects_invalid_offset(client, url, offset):
    token = token_for_role(client, "user")

    response = client.get(url, params={"offset": offset}, headers=auth_header(token))

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_offset_equal_to_total_is_empty(client, url):
    save_events(3)

    page = get_page(client, url, offset=3)

    assert (page["items"], page["total"], page["offset"]) == ([], 3, 3)


# The second offset is too large for PostgreSQL's bigint, which ends at 2**63 - 1.
@pytest.mark.parametrize("offset", [4, 2**63], ids=["past_total", "too_large_for_database"])
def test_offset_past_total_is_empty(client, url, offset):
    save_events(3)

    page = get_page(client, url, offset=offset)

    assert (page["items"], page["total"], page["offset"]) == ([], 3, offset)
