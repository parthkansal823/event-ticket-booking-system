import time

from sqlalchemy import text
from sqlalchemy.pool import NullPool

from app.database import make_engine
from tests.helpers import register


def wait_until_gone(connection, pid):
    for _ in range(50):
        query = text("SELECT count(*) FROM pg_stat_activity WHERE pid = :pid")
        if connection.scalar(query, {"pid": pid}) == 0:
            return True
        time.sleep(0.1)
    return False


def test_request_survives_a_closed_pooled_connection(client, database_engine):
    # Leave exactly one connection in the pool, the one the next request will take.
    database_engine.dispose()
    with database_engine.connect() as connection:
        pid = connection.scalar(text("SELECT pg_backend_pid()"))

    # Close only that connection on the server, as Neon does when it suspends.
    url = database_engine.url.render_as_string(hide_password=False)
    outside_the_pool = make_engine(url, poolclass=NullPool)
    with outside_the_pool.connect() as connection:
        assert connection.scalar(text("SELECT pg_terminate_backend(:pid)"), {"pid": pid})
        assert wait_until_gone(connection, pid), "the pooled connection was not closed"

    response = register(client)

    assert response.status_code == 201, response.json()
