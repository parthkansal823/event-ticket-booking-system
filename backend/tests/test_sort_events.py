from datetime import UTC, datetime, timedelta

import pytest

from tests.helpers import codes, get_page, save_event, store_even_ids_last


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
