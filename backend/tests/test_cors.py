import os

from tests.helpers import EVENTS_URL

FRONTEND_ORIGIN = os.environ["FRONTEND_ORIGIN"]


def test_cors_allows_frontend_address(client):
    response = client.get(EVENTS_URL, headers={"Origin": FRONTEND_ORIGIN})

    assert response.headers.get("access-control-allow-origin") == FRONTEND_ORIGIN
