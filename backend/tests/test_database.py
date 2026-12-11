from sqlalchemy import text

from app.database import Base, SessionLocal, get_db


def test_session_runs_queries_on_test_database():
    with SessionLocal() as session:
        db_name = session.execute(text("SELECT current_database()")).scalar_one()

    assert db_name == "tickets_test"


def test_get_db_closes_the_session():
    gen = get_db()
    session = next(gen)
    session.execute(text("SELECT 1"))

    gen.close()

    assert not session.in_transaction()


def test_base_uses_constraint_naming_convention():
    assert Base.metadata.naming_convention["uq"] == "uq_%(table_name)s_%(column_0_name)s"
