from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import update

from app.database import SessionLocal
from app.models import Event
from tests.helpers import EVENTS_URL, auth_header, save_event, token_for_role

SEARCH_URL = f"{EVENTS_URL}/search"


@pytest.fixture(params=[EVENTS_URL, SEARCH_URL], ids=["list", "search"])
def url(request) -> str:
    """Every page rule holds for the list and for search."""
    return request.param


def get_pages(client, url, *params: dict) -> list[dict]:
    """Get one page for each set of params, as one user. Checks each request worked."""
    token = token_for_role(client, "user")
    pages = []
    for page_params in params:
        response = client.get(url, params=page_params, headers=auth_header(token))
        assert response.status_code == 200, response.json()
        pages.append(response.json())
    return pages


def get_page(client, url, **params) -> dict:
    return get_pages(client, url, params)[0]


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


def test_pages_show_each_event_once(client, url):
    starts_at = datetime.now(UTC) + timedelta(days=1)
    saved = [f"EV-{number:02}" for number in range(1, 26)]
    for code in saved:
        save_event(code=code, starts_at=starts_at)
    # PostgreSQL writes an updated row as a new row at the end of the table. So the even IDs
    # are now stored after the odd ones, and the test cannot pass just by storage order.
    with SessionLocal() as db:
        db.execute(update(Event).where(Event.id % 2 == 0).values(name=Event.name))
        db.commit()

    pages = get_pages(client, url, *({"limit": 10, "offset": offset} for offset in (0, 10, 20)))

    assert [code for page in pages for code in codes(page)] == saved


def test_total_leaves_out_past_events(client, url):
    save_event(code="PAST-01", starts_at=datetime.now(UTC) - timedelta(days=1))
    save_events(2)

    page = get_page(client, url)

    assert page["total"] == 2


def test_page_without_events_is_empty(client, url):
    page = get_page(client, url)

    assert page == {"items": [], "total": 0, "limit": 20, "offset": 0}


def test_missing_token_is_rejected_before_parameters_are_checked(client, url):
    response = client.get(url, params={"limit": "abc"})

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"


def save_in_turn(*kinds: dict, count: int) -> list[str]:
    """Save count rounds of events, one hour apart, one event of each kind per round.

    Each kind is the fields of an event, with a code prefix under "code". Returns the codes of
    the first kind, soonest first: the tests make that kind the one that matches.
    """
    start = datetime.now(UTC) + timedelta(days=1)
    first_kind = []
    for number in range(1, count + 1):
        for place, kind in enumerate(kinds):
            fields = dict(kind)
            code = f"{fields.pop('code')}-{number:02}"
            hours = (number - 1) * len(kinds) + place
            save_event(code=code, starts_at=start + timedelta(hours=hours), **fields)
            if place == 0:
                first_kind.append(code)
    return first_kind


ROCK = {"code": "ROCK", "name": "Rock Night"}
JAZZ = {"code": "JAZZ", "name": "Jazz Evening"}


def test_search_total_counts_only_matching_events(client):
    save_in_turn(ROCK, JAZZ, count=3)

    page = get_page(client, SEARCH_URL, name="rock")

    assert page["total"] == 3


def test_search_second_page_keeps_filters(client):
    rock = save_in_turn(ROCK, JAZZ, count=25)

    page = get_page(client, SEARCH_URL, name="rock", offset=20)

    assert codes(page) == rock[20:]
    assert page["total"] == 25


def test_search_pages_work_with_combined_filters(client):
    match = {"code": "ROCK", "name": "Rock Night", "category": "concert", "price": "1000.00"}
    rock = save_in_turn(
        match,
        match | {"code": "JAZZ", "name": "Jazz Evening"},
        match | {"code": "SPORT", "category": "sports"},
        match | {"code": "DEAR", "price": "1000.01"},
        count=12,
    )

    pages = get_pages(
        client,
        SEARCH_URL,
        *(
            {
                "name": "rock",
                "category": "concert",
                "price_max": "1000.00",
                "limit": 5,
                "offset": offset,
            }
            for offset in (0, 5, 10)
        ),
    )

    assert [code for page in pages for code in codes(page)] == rock
    assert all(page["total"] == 12 for page in pages)
