from collections import Counter

import pytest
from sqlalchemy import event
from sqlalchemy.engine import Engine

HEALTH_URL = "/api/health"


def test_health_returns_ok_without_token(client):
    response = client.get(HEALTH_URL)

    assert response.status_code == 200, response.json()
    assert response.json() == {"status": "ok"}


def test_health_answers_head_without_body(client):
    response = client.head(HEALTH_URL)

    assert response.status_code == 200, response.text
    assert response.content == b""


@pytest.mark.parametrize("method", ["GET", "HEAD"])
def test_health_sends_no_database_query(client, method):
    statements = []

    def count(conn, cursor, statement, *args):
        statements.append(statement)

    # On the Engine class, so a statement from any engine counts.
    event.listen(Engine, "before_cursor_execute", count)
    try:
        response = client.request(method, HEALTH_URL)
    finally:
        event.remove(Engine, "before_cursor_execute", count)

    assert response.status_code == 200, response.text
    assert statements == []


def test_every_operation_has_its_own_id(client):
    paths = client.get("/openapi.json").json()["paths"]

    ids = Counter(
        operation["operationId"] for path in paths.values() for operation in path.values()
    )
    assert [name for name, count in ids.items() if count > 1] == []
