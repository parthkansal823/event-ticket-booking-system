from datetime import UTC, datetime, timedelta

import pytest

from tests.helpers import (
    SEARCH_URL,
    auth_header,
    codes,
    get_page,
    get_pages,
    save_event,
    store_even_ids_last,
    token_for_role,
)


def save_three_events() -> None:
    """Soonest first: SOON costs 300.00, MID 100.00 and LATE 200.00."""
    start = datetime.now(UTC) + timedelta(days=1)
    save_event(code="SOON", starts_at=start, price="300.00")
    save_event(code="MID", starts_at=start + timedelta(days=1), price="100.00")
    save_event(code="LATE", starts_at=start + timedelta(days=2), price="200.00")


@pytest.mark.parametrize(
    ("sort", "expected"),
    [
        ("starts_at", ["SOON", "MID", "LATE"]),
        ("-starts_at", ["LATE", "MID", "SOON"]),
        ("price", ["MID", "LATE", "SOON"]),
        ("-price", ["SOON", "LATE", "MID"]),
    ],
)
def test_sort_orders_events(client, url, sort, expected):
    save_three_events()

    page = get_page(client, url, sort=sort)

    assert codes(page) == expected


@pytest.mark.parametrize("sort", ["starts_at", "-starts_at", "price", "-price"])
def test_sort_orders_ties_by_id(client, url, sort):
    starts_at = datetime.now(UTC) + timedelta(days=1)
    saved = [f"EV-{number:02}" for number in range(1, 11)]
    for code in saved:
        save_event(code=code, starts_at=starts_at, price="100.00")
    store_even_ids_last()

    page = get_page(client, url, sort=sort)

    assert codes(page) == saved


def test_sort_continues_on_next_page(client, url):
    start = datetime.now(UTC) + timedelta(days=1)
    for number in range(1, 7):
        # The later the event, the cheaper it is, so price order is the reverse of start order.
        price = f"{700 - number * 100}.00"
        save_event(code=f"EV-{number:02}", starts_at=start + timedelta(hours=number), price=price)

    pages = get_pages(
        client, url, *({"sort": "price", "limit": 3, "offset": offset} for offset in (0, 3))
    )

    assert [codes(page) for page in pages] == [
        ["EV-06", "EV-05", "EV-04"],
        ["EV-03", "EV-02", "EV-01"],
    ]


@pytest.mark.parametrize("sort", ["seats", ""], ids=["seats", "empty"])
def test_sort_rejects_unknown_value(client, url, sort):
    token = token_for_role(client, "user")

    response = client.get(url, params={"sort": sort}, headers=auth_header(token))

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_search_sorts_only_matching_events(client):
    start = datetime.now(UTC) + timedelta(days=1)
    for hours, (code, name, price) in enumerate(
        [
            ("ROCK-01", "Rock Night", "100.00"),
            ("JAZZ-01", "Jazz Evening", "900.00"),
            ("ROCK-02", "Rock Night", "300.00"),
            ("JAZZ-02", "Jazz Evening", "200.00"),
            ("ROCK-03", "Rock Night", "200.00"),
        ]
    ):
        save_event(code=code, name=name, price=price, starts_at=start + timedelta(hours=hours))

    page = get_page(client, SEARCH_URL, name="rock", sort="-price")

    assert codes(page) == ["ROCK-02", "ROCK-03", "ROCK-01"]
