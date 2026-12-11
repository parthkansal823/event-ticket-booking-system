import os

from sqlalchemy import make_url, text

from app.database import engine


def test_app_connects_to_test_database():
    with engine.connect() as connection:
        database = connection.execute(text("SELECT current_database()")).scalar_one()

    assert database == make_url(os.environ["TEST_DATABASE_URL"]).database
