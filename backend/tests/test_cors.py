import os

import pytest

from tests.helpers import EVENTS_URL

FRONTEND_ORIGIN = os.environ["FRONTEND_ORIGIN"]


def test_cors_allows_frontend_address(client):
    response = client.get(EVENTS_URL, headers={"Origin": FRONTEND_ORIGIN})

    assert response.headers.get("access-control-allow-origin") == FRONTEND_ORIGIN


def test_cors_does_not_allow_other_addresses(client):
    response = client.get(EVENTS_URL, headers={"Origin": "http://evil.example"})

    assert "access-control-allow-origin" not in response.headers


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", EVENTS_URL),
        ("POST", EVENTS_URL),
        ("PUT", f"{EVENTS_URL}/1"),
        ("DELETE", f"{EVENTS_URL}/1"),
        ("PATCH", "/api/root/users/2/role"),
    ],
)
def test_cors_allows_preflight_with_authorization(client, method, path):
    response = client.options(
        path,
        headers={
            "Origin": FRONTEND_ORIGIN,
            "Access-Control-Request-Method": method,
            "Access-Control-Request-Headers": "authorization, content-type",
        },
    )

    assert response.status_code == 200, response.text
    assert response.headers["access-control-allow-origin"] == FRONTEND_ORIGIN
    assert method in response.headers["access-control-allow-methods"]
    allowed_headers = response.headers["access-control-allow-headers"].lower()
    assert "authorization" in allowed_headers
    assert "content-type" in allowed_headers
