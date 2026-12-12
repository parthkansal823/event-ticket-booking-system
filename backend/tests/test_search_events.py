from datetime import UTC, datetime, timedelta

import pytest

from tests.helpers import EVENTS_URL, auth_header, login, save_event, token_for_role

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


@pytest.mark.parametrize(
    ("text", "expected"),
    [("%", ["SALE-01"]), ("_", ["MIC-01"]), ("\\", ["ACDC-01"])],
    ids=["percent", "underscore", "backslash"],
)
def test_search_treats_wildcards_as_text(client, text, expected):
    save_event(code="ROCK-01", name="Rock Night")
    save_event(code="SALE-01", name="50% Off Gala")
    save_event(code="MIC-01", name="Open_Mic Night")
    save_event(code="ACDC-01", name="AC\\DC Tribute")

    page = search(client, name=text)

    assert codes(page) == expected


@pytest.mark.parametrize("field", ["name", "venue"])
@pytest.mark.parametrize("text", ["", "   "], ids=["empty", "spaces"])
def test_search_treats_blank_text_as_no_filter(client, field, text):
    save_event(code="ROCK-01", starts_at=datetime.now(UTC) + timedelta(days=1))
    save_event(code="JAZZ-01", starts_at=datetime.now(UTC) + timedelta(days=2))

    page = search(client, **{field: text})

    assert codes(page) == ["ROCK-01", "JAZZ-01"]


def test_search_by_category(client):
    save_event(code="ROCK-01", category="concert")
    save_event(code="TALK-01", category="conference")

    page = search(client, category="conference")

    assert codes(page) == ["TALK-01"]


@pytest.mark.parametrize("category", ["festival", "Concert"])
def test_search_rejects_unknown_category(client, category):
    token = token_for_role(client, "user")

    response = client.get(SEARCH_URL, params={"category": category}, headers=auth_header(token))

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def utc_text(moment: datetime) -> str:
    return moment.isoformat().replace("+00:00", "Z")


def test_search_by_date_range_includes_both_ends(client):
    start = (datetime.now(UTC) + timedelta(days=10)).replace(microsecond=0)
    end = start + timedelta(days=1)
    save_event(code="EARLY-01", starts_at=start - timedelta(seconds=1))
    save_event(code="FROM-01", starts_at=start)
    save_event(code="TO-01", starts_at=end)
    save_event(code="LATE-01", starts_at=end + timedelta(seconds=1))

    page = search(client, date_from=utc_text(start), date_to=utc_text(end))

    assert codes(page) == ["FROM-01", "TO-01"]


@pytest.mark.parametrize("field", ["date_from", "date_to"])
def test_search_rejects_date_without_time_zone(client, field):
    token = token_for_role(client, "user")
    no_time_zone = (datetime.now(UTC) + timedelta(days=10)).replace(tzinfo=None).isoformat()

    response = client.get(SEARCH_URL, params={field: no_time_zone}, headers=auth_header(token))

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_search_accepts_date_to_with_milliseconds(client):
    day = (datetime.now(UTC) + timedelta(days=10)).date()
    last_second = datetime(day.year, day.month, day.day, 23, 59, 59, tzinfo=UTC)
    save_event(code="LAST-01", starts_at=last_second)
    save_event(code="NEXT-01", starts_at=last_second + timedelta(seconds=1))

    page = search(client, date_to=f"{day.isoformat()}T23:59:59.999Z")

    assert codes(page) == ["LAST-01"]


def test_search_by_price_range_includes_both_ends(client):
    soon = datetime.now(UTC) + timedelta(days=1)
    save_event(code="CHEAP-01", price="999.99", starts_at=soon)
    save_event(code="MIN-01", price="1000.00", starts_at=soon + timedelta(hours=1))
    save_event(code="MAX-01", price="2000.00", starts_at=soon + timedelta(hours=2))
    save_event(code="DEAR-01", price="2000.01", starts_at=soon + timedelta(hours=3))

    page = search(client, price_min="1000.00", price_max="2000.00")

    assert codes(page) == ["MIN-01", "MAX-01"]


@pytest.mark.parametrize(
    ("field", "value", "expected"),
    [
        ("date_from", "later", ["LATER-01"]),
        ("date_to", "sooner", ["SOONER-01"]),
        ("price_min", "5000.00", ["LATER-01"]),
        ("price_max", "100.00", ["SOONER-01"]),
    ],
)
def test_search_accepts_one_end_of_a_range(client, field, value, expected):
    sooner = (datetime.now(UTC) + timedelta(days=1)).replace(microsecond=0)
    later = sooner + timedelta(days=1)
    save_event(code="SOONER-01", starts_at=sooner, price="100.00")
    save_event(code="LATER-01", starts_at=later, price="5000.00")
    moments = {"sooner": utc_text(sooner), "later": utc_text(later)}

    page = search(client, **{field: moments.get(value, value)})

    assert codes(page) == expected


@pytest.mark.parametrize(
    ("low", "high", "values"),
    [
        ("date_from", "date_to", ("2027-01-02T00:00:00Z", "2027-01-01T00:00:00Z")),
        ("price_min", "price_max", ("2000.00", "1000.00")),
    ],
    ids=["dates", "prices"],
)
def test_search_rejects_reversed_range(client, low, high, values):
    token = token_for_role(client, "user")

    response = client.get(
        SEARCH_URL, params={low: values[0], high: values[1]}, headers=auth_header(token)
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_search_combines_filters(client):
    save_event(code="ROCK-01", name="Rock Night", category="concert")
    save_event(code="ROCK-02", name="Rock History", category="conference")
    save_event(code="JAZZ-01", name="Jazz Evening", category="concert")

    page = search(client, name="rock", category="concert")

    assert codes(page) == ["ROCK-01"]


def test_search_leaves_out_past_events(client):
    save_event(code="PAST-01", name="Rock Night", starts_at=datetime.now(UTC) - timedelta(days=1))
    save_event(code="SOON-01", name="Rock Night", starts_at=datetime.now(UTC) + timedelta(days=1))

    page = search(client, name="rock")

    assert codes(page) == ["SOON-01"]
    assert page["total"] == 1


def test_search_without_filters_returns_all_upcoming_events(client):
    save_event(code="PAST-01", starts_at=datetime.now(UTC) - timedelta(days=1))
    save_event(code="SOON-01", starts_at=datetime.now(UTC) + timedelta(days=1))
    save_event(code="LATE-01", starts_at=datetime.now(UTC) + timedelta(days=2))

    page = search(client)

    assert codes(page) == ["SOON-01", "LATE-01"]
    token = login(client).json()["access_token"]
    assert page == client.get(EVENTS_URL, headers=auth_header(token)).json()


def test_search_without_matches_returns_empty_list(client):
    save_event(code="ROCK-01", name="Rock Night")

    page = search(client, name="opera")

    assert page == {"items": [], "total": 0, "limit": 20, "offset": 0}


def test_search_rejects_root(client):
    token = token_for_role(client, "root")

    response = client.get(SEARCH_URL, headers=auth_header(token))

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"


def test_search_rejects_missing_token(client):
    response = client.get(SEARCH_URL)

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"


def test_reversed_range_message_names_the_query(client):
    token = token_for_role(client, "user")

    response = client.get(
        SEARCH_URL,
        params={"price_min": "2000.00", "price_max": "1000.00"},
        headers=auth_header(token),
    )

    assert response.status_code == 422
    assert response.json()["error"]["message"] == "query: price_min must not be after price_max"


@pytest.mark.parametrize("field", ["price_min", "price_max"])
@pytest.mark.parametrize(
    "price", ["-0.01", "100000000.00", "10.001"], ids=["negative", "over_maximum", "three_decimals"]
)
def test_search_rejects_price_filter_over_limits(client, field, price):
    token = token_for_role(client, "user")

    response = client.get(SEARCH_URL, params={field: price}, headers=auth_header(token))

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


@pytest.mark.parametrize("field", ["name", "venue"])
def test_search_rejects_text_over_limit(client, field):
    token = token_for_role(client, "user")

    response = client.get(SEARCH_URL, params={field: "a" * 201}, headers=auth_header(token))

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
