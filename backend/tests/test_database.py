from sqlalchemy import text

from app.database import engine


def test_app_connects_to_postgresql():
    with engine.connect() as connection:
        version = connection.execute(text("SELECT version()")).scalar_one()

    assert version.startswith("PostgreSQL")
