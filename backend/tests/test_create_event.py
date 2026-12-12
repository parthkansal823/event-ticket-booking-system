from datetime import UTC, datetime, timedelta, timezone
from decimal import Decimal

import pytest
from sqlalchemy.exc import IntegrityError

from app.database import SessionLocal
from app.repositories import events
from tests.helpers import (
    EVENTS_URL,
    auth_header,
    event_count,
    event_details,
    login,
    root_token,
    token_for_role,
)


def test_admin_creates_event(client):
    token = token_for_role(client, "admin")
    details = event_details()

    response = client.post(EVENTS_URL, json=details, headers=auth_header(token))

    assert response.status_code == 201
    body = response.json()
    assert isinstance(body.pop("id"), int)
    assert body == details


def test_create_event_returns_utc_when_database_time_zone_differs(client, database_in_kolkata):
    token = token_for_role(client, "admin")
    details = event_details()

    response = client.post(EVENTS_URL, json=details, headers=auth_header(token))

    assert response.status_code == 201
    assert response.json()["starts_at"] == details["starts_at"]


@pytest.mark.parametrize("role", ["user", "root"])
def test_create_event_rejects_other_roles(client, role):
    token = token_for_role(client, role)

    response = client.post(EVENTS_URL, json=event_details(), headers=auth_header(token))

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"
    assert event_count() == 0


def test_create_event_rejects_missing_token(client):
    response = client.post(EVENTS_URL, json=event_details())

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"
    assert event_count() == 0


def test_create_event_without_token_and_with_bad_body_gives_401(client):
    response = client.post(EVENTS_URL, json={})

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"


def test_create_event_as_user_with_bad_body_gives_403(client):
    token = token_for_role(client, "user")

    response = client.post(EVENTS_URL, json={}, headers=auth_header(token))

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"


def test_demoted_admin_cannot_create_event_with_same_token(client):
    root = root_token(client)
    admin = token_for_role(client, "admin")
    # The token works before the change, so a 403 later can only come from the new role.
    before = client.post(EVENTS_URL, json=event_details(), headers=auth_header(admin))
    assert before.status_code == 201
    admin_id = login(client).json()["user"]["id"]
    demoted = client.patch(
        f"/api/root/users/{admin_id}/role", json={"role": "user"}, headers=auth_header(root)
    )
    assert demoted.status_code == 200

    response = client.post(
        EVENTS_URL, json=event_details(code="ROCK-02"), headers=auth_header(admin)
    )

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "FORBIDDEN"
    assert event_count() == 1


def test_create_event_rejects_duplicate_code(client):
    token = token_for_role(client, "admin")
    first = client.post(EVENTS_URL, json=event_details(), headers=auth_header(token))
    assert first.status_code == 201

    response = client.post(
        EVENTS_URL, json=event_details(name="Jazz Evening"), headers=auth_header(token)
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_CODE_TAKEN"
    assert event_count() == 1


def test_add_event_passes_on_other_database_errors(client):
    # Only a duplicate code becomes EVENT_CODE_TAKEN. A lowercase code breaks another rule.
    with (
        SessionLocal() as db,
        pytest.raises(IntegrityError, match="ck_events_code_uppercase"),
    ):
        events.add_event(
            db,
            code="rock-01",
            name="Rock Night",
            venue="City Arena",
            category="concert",
            starts_at=datetime.now(UTC) + timedelta(days=30),
            price=Decimal("4500.00"),
            seats_available=120,
        )


def test_create_event_rejects_duplicate_code_in_different_case(client):
    token = token_for_role(client, "admin")
    first = client.post(EVENTS_URL, json=event_details(), headers=auth_header(token))
    assert first.status_code == 201

    response = client.post(
        EVENTS_URL, json=event_details(code="rock-01"), headers=auth_header(token)
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EVENT_CODE_TAKEN"
    assert event_count() == 1


def test_create_event_saves_code_in_uppercase(client):
    token = token_for_role(client, "admin")

    response = client.post(
        EVENTS_URL, json=event_details(code="rock-01"), headers=auth_header(token)
    )

    assert response.status_code == 201
    assert response.json()["code"] == "ROCK-01"


@pytest.mark.parametrize("field", ["code", "name", "venue"])
@pytest.mark.parametrize("value", ["", "   "], ids=["empty", "spaces"])
def test_create_event_rejects_blank_text(client, field, value):
    token = token_for_role(client, "admin")

    response = client.post(
        EVENTS_URL, json=event_details(**{field: value}), headers=auth_header(token)
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert event_count() == 0


@pytest.mark.parametrize("field", ["code", "name", "venue"])
def test_create_event_trims_text(client, field):
    token = token_for_role(client, "admin")
    value = event_details()[field]

    response = client.post(
        EVENTS_URL, json=event_details(**{field: f"  {value}  "}), headers=auth_header(token)
    )

    assert response.status_code == 201
    assert response.json()[field] == value


@pytest.mark.parametrize("category", ["festival", "Concert", ""])
def test_create_event_rejects_unknown_category(client, category):
    token = token_for_role(client, "admin")

    response = client.post(
        EVENTS_URL, json=event_details(category=category), headers=auth_header(token)
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert event_count() == 0


def test_create_event_rejects_unknown_field(client):
    token = token_for_role(client, "admin")

    response = client.post(
        EVENTS_URL, json=event_details(organiser="Asha"), headers=auth_header(token)
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert event_count() == 0


@pytest.mark.parametrize("category", ["concert", "conference", "sports", "theatre", "other"])
def test_create_event_accepts_each_category(client, category):
    token = token_for_role(client, "admin")

    response = client.post(
        EVENTS_URL, json=event_details(category=category), headers=auth_header(token)
    )

    assert response.status_code == 201
    assert response.json()["category"] == category


def test_create_event_rejects_negative_price(client):
    token = token_for_role(client, "admin")

    response = client.post(
        EVENTS_URL, json=event_details(price="-0.01"), headers=auth_header(token)
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert event_count() == 0


def test_create_event_accepts_free_event(client):
    token = token_for_role(client, "admin")

    response = client.post(EVENTS_URL, json=event_details(price="0"), headers=auth_header(token))

    assert response.status_code == 201
    assert response.json()["price"] == "0.00"


def test_create_event_rejects_price_with_three_decimals(client):
    token = token_for_role(client, "admin")

    response = client.post(
        EVENTS_URL, json=event_details(price="4500.001"), headers=auth_header(token)
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert event_count() == 0


@pytest.mark.parametrize(("field", "length"), [("code", 51), ("name", 201), ("venue", 201)])
def test_create_event_rejects_text_over_limit(client, field, length):
    token = token_for_role(client, "admin")

    response = client.post(
        EVENTS_URL, json=event_details(**{field: "A" * length}), headers=auth_header(token)
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert event_count() == 0


def test_create_event_rejects_price_over_maximum(client):
    token = token_for_role(client, "admin")

    response = client.post(
        EVENTS_URL, json=event_details(price="100000000.00"), headers=auth_header(token)
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert event_count() == 0


def test_create_event_rejects_seats_over_100000(client):
    token = token_for_role(client, "admin")

    response = client.post(
        EVENTS_URL, json=event_details(seats_available=100001), headers=auth_header(token)
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert event_count() == 0


def test_create_event_accepts_values_at_the_limits(client):
    token = token_for_role(client, "admin")
    details = event_details(
        code="C" * 50,
        name="N" * 200,
        venue="V" * 200,
        price="99999999.99",
        seats_available=100000,
    )

    response = client.post(EVENTS_URL, json=details, headers=auth_header(token))

    assert response.status_code == 201
    body = response.json()
    body.pop("id")
    assert body == details


def test_create_event_rejects_negative_seats(client):
    token = token_for_role(client, "admin")

    response = client.post(
        EVENTS_URL, json=event_details(seats_available=-1), headers=auth_header(token)
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert event_count() == 0


def test_create_event_rejects_past_start(client):
    token = token_for_role(client, "admin")
    a_minute_ago = (datetime.now(UTC) - timedelta(minutes=1)).isoformat()

    response = client.post(
        EVENTS_URL, json=event_details(starts_at=a_minute_ago), headers=auth_header(token)
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert event_count() == 0


def test_create_event_rejects_start_without_time_zone(client):
    token = token_for_role(client, "admin")
    no_time_zone = (datetime.now(UTC) + timedelta(days=30)).replace(tzinfo=None).isoformat()

    response = client.post(
        EVENTS_URL, json=event_details(starts_at=no_time_zone), headers=auth_header(token)
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"
    assert event_count() == 0


def test_create_event_returns_start_in_utc(client):
    token = token_for_role(client, "admin")
    starts_at = (datetime.now(UTC) + timedelta(days=30)).replace(microsecond=0)
    in_india = starts_at.astimezone(timezone(timedelta(hours=5, minutes=30))).isoformat()

    response = client.post(
        EVENTS_URL, json=event_details(starts_at=in_india), headers=auth_header(token)
    )

    assert response.status_code == 201
    assert response.json()["starts_at"] == starts_at.isoformat().replace("+00:00", "Z")
